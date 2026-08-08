# ADR-0015: 管理员 TOTP 二次验证，与 identities 的边界

- 状态：提议中（待评审）
- 日期：2026-08-02
- 决策者：产品负责人

## 背景

[管理员认证威胁模型](../design/m1-admin-auth-threat-model.md) 提出：**管理员完成 TOTP 绑定前，
禁止发布版本与启用安装包**。理由是这个账号最值钱的能力就是往下载中心放安装包 ——
仅靠一个密码守着「让用户从备案站点下载到木马」的能力，风险与收益不成比例。

该威胁模型的初稿把 TOTP 密钥存进 `identity.identities.credential_hash`，
并把 `provider` 的 CHECK 从 `('password')` 放宽到 `('password','totp')`。

**这与 ADR-0005 直接冲突**，冲突有两层：

1. ADR-0005 明确规定 `credential_hash` **仅 `password` 有效，其他 provider 必须为 NULL**。
2. 更本质的是语义错位：`identities` 表示「**一种登录方式**」，一条记录就是一条独立的
   登录途径。而 TOTP **不是登录方式**，它是密码登录之上的第二因子 —— 没有人能「用 TOTP 登录」。
   把它塞进 `identities` 会让「这个用户有几种登录方式」这个查询给出错误答案。

此外初稿还漏了恢复码：只说「生成 10 个一次性恢复码」，没有定义存储结构，
而恢复码是账号找回的最后一道路径，漏了它等于设计不完整。

## 决策

### 1. TOTP 不进 `identities`，单独建表

`identity.identities` 的语义与约束**保持 ADR-0005 原样不变**：
`CHECK (provider IN ('password'))` 不放宽，`credential_hash` 仍然仅密码可用。

新增两张表。

#### `identity.mfa_credentials`

一个用户当前只允许一条启用中的 TOTP 记录。

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | uuid | |
| `user_id` | uuid | FK → `users` ON DELETE CASCADE |
| `kind` | smallint | 0=Totp。预留其他因子，当前 CHECK 只允许 0 |
| `secret_ciphertext` | bytea | **加密后的**共享密钥 |
| `secret_nonce` | bytea | AEAD nonce，每条独立 |
| `key_version` | smallint | 加密所用主密钥的版本，见 §3 |
| `algorithm` | varchar(16) | `SHA1`（RFC 6238 默认，多数验证器只支持它） |
| `digits` | smallint | `6` |
| `period_seconds` | smallint | `30` |
| `confirmed_at` | timestamptz NULL | **验证成功前为 NULL** |
| `last_used_at` | timestamptz NULL | |
| `last_used_counter` | bigint NULL | 已消费的时间步，用于防重放 |
| `disabled_at` | timestamptz NULL | |
| `created_at` / `updated_at` | timestamptz | |

```sql
ck_mfa_credentials_kind        CHECK (kind = 0)
ck_mfa_credentials_digits      CHECK (digits BETWEEN 6 AND 8)
ck_mfa_credentials_period      CHECK (period_seconds IN (30, 60))
-- 每个用户最多一条启用中的因子
ux_mfa_credentials_active      UNIQUE (user_id, kind) WHERE disabled_at IS NULL
ix_mfa_credentials_user_id
```

#### `identity.mfa_recovery_codes`

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | uuid | |
| `mfa_credential_id` | uuid | FK → `mfa_credentials` ON DELETE CASCADE |
| `code_hash` | char(64) | **SHA-256 十六进制，不存明文** |
| `used_at` | timestamptz NULL | 非空即已消费，**一次性** |
| `used_ip` | inet NULL | |
| `created_at` | timestamptz | |

```sql
ux_mfa_recovery_codes_hash  UNIQUE (code_hash)
ix_mfa_recovery_codes_credential_unused
  ON (mfa_credential_id) WHERE used_at IS NULL
```

**恢复码只在生成时展示一次**，库里只留哈希。用过即置 `used_at`，不可重复使用 ——
`used_at` 是这张表存在的主要理由，没有它就无法区分「没用过」与「用过又被重放」。

> 恢复码用 SHA-256 而不是 PBKDF2：它们是**高熵随机串**（≥128 bit），
> 不存在字典攻击面，慢哈希在这里只带来延迟不带来安全性。
> 这与密码必须用慢哈希是两回事，理由不同，不要混为一谈。

### 2. 密钥加密与轮换

TOTP 共享密钥**必须可逆解密**（每次校验都要用原值重算），因此不能哈希，只能加密。

| 项 | 决定 |
|---|---|
| 算法 | AES-256-GCM（AEAD，自带完整性校验） |
| 主密钥来源 | 环境变量 `MFA_ENCRYPTION_KEY`（32 字节，base64）。**不入 Git、不入 migration、不入日志** |
| AAD | 绑定 `user_id`，防止把密文搬到另一个用户名下仍能解开 |
| nonce | 每条记录独立随机，存 `secret_nonce` |
| 轮换 | `key_version` 标记加密所用主密钥版本。轮换时新增 `MFA_ENCRYPTION_KEY_V<N>`，新写入用新版本，旧记录在下次成功校验时就地重加密 |
| 未配置主密钥 | **安全失败**：MFA 绑定与校验一律拒绝，不得降级为明文存储 |

### 3. 绑定与校验流程

1. 发起绑定 → 服务端生成密钥、返回 otpauth URI 与二维码
2. **用户输入一次验证码确认**，成功才写 `confirmed_at`
   —— 未验证就落库会造成「以为绑好了其实验证器没同步」，把自己锁死
3. 同一事务生成 10 个恢复码，只返回一次
4. 校验允许 ±1 个时间步漂移
5. **防重放**：校验成功后记录 `last_used_counter`，同一时间步的码不得二次使用
6. 绑定、解绑、恢复码消费全部写 `ops.audit_logs`

### 4. 闸门范围

`confirmed_at IS NULL` 或无启用中的 MFA 记录时，以下操作**服务端**拒绝：

- `POST /admin/versions/{id}/publish`
- `PATCH /admin/assets/{id}` 中包含 `is_enabled: true`

前端隐藏按钮不算闸门。

## 理由

- **不动 `identities` 的约束**，就不需要修改 ADR-0005，也不会让「登录方式」这个概念被污染。
- 单独建表让 MFA 的生命周期（绑定/确认/停用/轮换）与登录凭据解耦，将来加 WebAuthn 只需扩 `kind`。
- 恢复码单独成表而不是塞进 JSON 列：需要唯一索引防碰撞、需要按未使用筛选、需要逐条记录消费时间。

## 放弃的方案

| 方案 | 放弃原因 |
|---|---|
| TOTP 密钥存 `identities.credential_hash` | 与 ADR-0005 冲突；且 `identities` 的语义是登录方式，TOTP 不是 |
| 密钥明文存库 | 数据库泄露即等同 MFA 失效，等于没做 |
| 用 KMS 托管密钥 | 需引入外部依赖与网络调用；单管理员场景下收益不抵复杂度。`key_version` 已为将来迁移留位 |
| 恢复码用 PBKDF2 | 高熵随机串无字典攻击面，慢哈希只增加延迟 |
| 短信验证码替代 TOTP | 需短信通道与费用，且 SIM 劫持风险高于 TOTP |

## 后果

- 新增两张表与一个环境变量 `MFA_ENCRYPTION_KEY`（**[SECRET]**，由产品负责人填写）。
- 管理员必须先绑定验证器才能发布安装包 —— 这是有意的摩擦。
- **丢失验证器且恢复码用尽**时，只能由产品负责人在服务器上执行恢复流程；
  该流程与账号锁定的安全重置合并到同一份 runbook（`docs/runbook/admin-account-recovery.md`），
  实现阶段随代码交付。
- 数据模型文档需同步补这两张表 —— 本 ADR 通过前不生成任何 migration。

## 推翻条件

- 引入 WebAuthn/Passkey 且成为唯一二次因子 → `mfa_credentials.kind` 扩展，TOTP 记录保留但可停用。
- 若将来开放多管理员且需要集中的密钥托管 → 重新评估 KMS 方案。
