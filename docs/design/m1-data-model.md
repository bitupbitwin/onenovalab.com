# M1 数据模型设计（评审稿）

> **状态**：第一轮评审已回复，**本稿为修订版**。评审通过前仍不生成 migration。
> 修订记录：2026-08-02 按评审意见修正 latest 索引、跨表约束、种子方式、清理任务、
> 位标志合法性、slug 格式、软删除范围、资产校验流程，并落实 M1–M6 决策。
> 依据：ADR-0004（只做管理员登录）、ADR-0005（users/identities 分表）、ADR-0007（PBKDF2）、ADR-0010（OSS 签名 URL）、[命名词典 §3](../naming-dictionary.md)、[产品注册表](../product-registry.md)
> 约束：服务器可用内存 1.6 GiB、带宽 3 Mbps。本设计不新增任何常驻服务。

---

## 0. 设计前提

| 前提 | 说明 |
|---|---|
| 单库、按 schema 划分模块 | `identity` / `catalog` / `content` / `ops`，跨模块不做实体级 JOIN（技术实施方案 §5.4） |
| 命名 | 表 snake_case 复数、列 snake_case 单数、主键一律 `id`、时间列 `*_at` 存 UTC `timestamptz` |
| 主键 | `uuid`（应用层生成 UUID v7）；高频只增日志表用 `bigserial` |
| 枚举 | 存 `smallint`，语义定义在 C# `enum` 与命名词典 §6，**不使用 PostgreSQL 原生 enum**。每个枚举列都配 `CHECK (col IN (...))` 限定合法取值 —— 不加的话 smallint 能存任何数，应用层一个笔误就写进脏数据 |
| 审计列 | `created_at` / `updated_at` 由 `AppDbContext.ApplyAuditInformation()` 统一维护，实体不手写 |
| 软删除 | **M4：只有 `users` / `products` / `content.pages` 三张表有 `deleted_at`。** 已发布的版本与资产**不软删**，只归档（`status=Archived`）或禁用（`is_enabled=false`）—— 已经发出去的东西被「删掉」会让下载记录、审计追溯断链 |

> ⚠ 现有 `ops.site_settings` 已经存在（主键是 `key` 而非 uuid，是有意的），本设计不改它。

---

## 1. identity schema

按 ADR-0004 第 3 条：**表结构按最终形态建，不做简化**，即便 MVP 只用得上一部分。

### 1.1 `identity.users`

表示「人」，**不承载任何凭据**。

| 列 | 类型 | 约束 |
|---|---|---|
| `id` | uuid | `pk_users` |
| `email` | varchar(320) | NULL 允许（为将来手机号登录留位）；有值时唯一 |
| `email_normalized` | varchar(320) | 小写去空格，唯一索引建在这一列上 |
| `phone` | varchar(32) | NULL |
| `display_name` | varchar(64) | NOT NULL |
| `status` | smallint | 0=Active 1=Disabled 2=Locked |
| `locked_until` | timestamptz | NULL；锁定到期时间 |
| `failed_login_count` | int | 默认 0 |
| `must_change_password` | boolean | 默认 false；**种子管理员为 true** |
| `created_at` / `updated_at` | timestamptz | |
| `deleted_at` | timestamptz | NULL |

```
ux_users_email_normalized  UNIQUE (email_normalized) WHERE deleted_at IS NULL
ix_users_status
```

> `email_normalized` 单独成列而不是在查询里 `lower(email)`：唯一索引必须落在存储的值上，否则大小写不同的同一邮箱能建出两个账号。

### 1.2 `identity.identities`

结构完全按 ADR-0005 给定，不改动。MVP 只允许 `provider = 'password'`，`CHECK` 约束限制。

`credential_hash` 存 PBKDF2 的完整编码串（算法、迭代数、盐、哈希一体，ADR-0007）。**不为 Argon2 预留列** —— 换算法时编码串自带版本信息，可原地迁移。

### 1.3 `identity.roles` / `identity.user_roles`

| `roles` | |
|---|---|
| `id` | uuid |
| `code` | varchar(32) UNIQUE，如 `admin` |
| `name` | varchar(64) |

`user_roles`：复合主键 `(user_id, role_id)`，两个外键均 CASCADE。

MVP 只种一个角色 `admin`。**不做细粒度权限表** —— 只有一个管理员时，权限系统是纯负债。

### 1.4 `identity.refresh_tokens`

这张表是认证安全的核心，字段按威胁模型（见 [m1-admin-auth-threat-model.md](./m1-admin-auth-threat-model.md)）反推。

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | uuid | |
| `user_id` | uuid | FK → users CASCADE |
| `token_hash` | char(64) | **SHA-256 十六进制，不存明文** |
| `family_id` | uuid | 同一条登录链共用；轮转时继承 |
| `parent_id` | uuid NULL | 上一枚 token，用于复用检测 |
| `issued_at` | timestamptz | |
| `expires_at` | timestamptz | |
| `revoked_at` | timestamptz NULL | |
| `revoked_reason` | smallint NULL | 0=Rotated 1=Logout 2=LogoutAll 3=ReuseDetected 4=PasswordChanged |
| `user_agent` | varchar(256) NULL | |
| `ip` | inet NULL | 来自 Forwarded Headers（ADR-0009） |

```
ux_refresh_tokens_token_hash  UNIQUE (token_hash)
ix_refresh_tokens_user_id_expires_at
ix_refresh_tokens_family_id
```

> **不存明文 token。** 数据库泄露时明文 refresh token 等于直接交出所有会话。

### 1.5 `identity.mfa_credentials` / `identity.mfa_recovery_codes`

管理员 TOTP 二次验证的两张表，**结构与理由见 [ADR-0015](../adr/0015-admin-totp-mfa.md)**。

⚠ 关键边界：**TOTP 不进 `identities`**。上一版威胁模型初稿把 TOTP 密钥塞进
`identities.credential_hash` 并放宽 `provider` 的 CHECK，这与 ADR-0005
「`credential_hash` 仅 `password` 有效」直接冲突，且语义错位 ——
`identities` 表示「一种登录方式」，而没有人能「用 TOTP 登录」，它是密码之上的第二因子。

本设计**不修改 `identities` 的任何约束**，MFA 单独建表。

### 1.6 `identity.login_records`

只增日志，用 `bigserial`，不软删。

`id` / `user_id`(NULL，失败时可能查无此人) / `email_attempted` / `succeeded` / `failure_reason` / `ip` / `user_agent` / `created_at`

```
ix_login_records_created_at
ix_login_records_ip_created_at   -- 按 IP 限流与排查
```

**保留期 90 天**，由 Ops 定期清理任务处理（见 §5）。

---

## 2. catalog schema

产品数据的唯一权威来源仍是 [产品注册表](../product-registry.md)；数据库是它的**执行副本**，不是新的真源。

### 2.1 `catalog.product_lines`

`id` / `code`(varchar(16) UNIQUE，对应注册表 §7 的 7 条产品线) / `name` / `name_en` / `sort_order` / `is_visible`

### 2.2 `catalog.products`

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | uuid | |
| `product_line_id` | uuid | FK |
| `name` | varchar(64) | **正式名，逐字符照抄注册表** |
| `slug` | varchar(64) | |
| `display_name` | varchar(64) | 中文展示名 |
| `problem` | varchar(200) | 「它解决什么问题」 |
| `summary` | varchar(500) | |
| `description` | text | |
| `platforms` | int | **位标志**：1=Web 2=Windows 4=Android 8=Chrome 16=macOS 32=Linux。见下方合法性约束 |
| `status` | smallint | 0=Draft 1=Published 2=Archived |
| `lab_stage` | smallint NULL | 注册表 §3.2 的 6 级 |
| `pricing_model` | smallint | 0=Free 1=Paid 2=Freemium |
| `is_featured` | boolean | |
| `sort_order` | int | |
| `published_at` | timestamptz NULL | |
| `created_at`/`updated_at`/`deleted_at` | | |

```
-- M2：全局唯一，不加 WHERE。软删除的记录也占用名称与 slug，
-- 否则「删了再建同名」会绕过唯一性，且 slug 复用会让旧链接指向新产品
ux_products_slug   UNIQUE (slug)
ux_products_name   UNIQUE (name)

-- M2：slug 只允许小写 kebab-case，防止大小写/下划线变体
ck_products_slug_format    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')

-- M1：位标志合法性。上限 63 = 1|2|4|8|16|32，且至少要有一个平台
ck_products_platforms_valid CHECK (platforms > 0 AND platforms <= 63)

ix_products_status_sort_order
ix_products_product_line_id
```

> **`platforms` 用位标志而不是关联表**：这是 ADR-0013 定案「一个产品一条记录、跨形态用 platforms 表达」的落地。
> `SubtitleStudio` = Web|Windows = 3，`MortgagePlanner` = Web|Android = 5。
> 新增平台位时必须同步调大 `ck_products_platforms_valid` 的上限，否则新位会被约束拒绝。

> ⚠ **`lab_stage` 与产品线的关系不能用普通 CHECK 表达** —— PostgreSQL 的 CHECK 只能引用本行本表的列，
> 而产品线是另一张表。原稿写的 `ck_products_lab_stage_requires_lab_line` 是错的，无法创建。
> 改为**应用层校验 + 集成测试**：
> - 领域层在保存前校验「`lab_stage` 非空 ⟹ 所属产品线 code 为 `labs`」
> - 集成测试覆盖两个方向：labs 线可设阶段；非 labs 线设阶段被拒
> - 若将来确实需要数据库级保证，只能靠触发器或把 `product_line_code` 冗余进本表后再加 CHECK，
>   两者都有代价，当前不做

### 2.3 `catalog.product_features` / `product_screenshots` / `product_faqs`

三张从属表，结构同型：`id` / `product_id`(FK CASCADE) / 内容列 / `sort_order` / 审计列。

- `product_features`：`title` / `body` / `icon`
- `product_screenshots`：`storage_key` / `alt` / `width` / `height`（宽高必填，防 CLS）
- `product_faqs`：`question` / `answer`

### 2.4 `catalog.product_versions`

| 列 | 说明 |
|---|---|
| `id` / `product_id` | |
| `version` | varchar(32)，语义化版本 |
| `channel` | smallint 0=Stable 1=Beta |
| **`status`** | **smallint 0=Draft 1=Published 2=Archived** |
| `released_at` | timestamptz **NULL** —— 只有 Published 才有值 |
| `release_notes` | text |
| `is_latest` | boolean |
| `requirements` | varchar(200) |

> ⚠ 原稿漏了 `status`，但同时又要求「发布端点」与 Published/Archived 语义 ——
> 没有状态列的话，「发布」这个动作无处落地，只能靠 `released_at` 是否为空来隐含表达，
> 而那无法表达 Archived。补上。

```sql
ux_product_versions_product_id_version UNIQUE (product_id, version)

-- 修正：原稿写成 UNIQUE (product_id) WHERE is_latest AND channel = 0，
-- 那样只约束了 Stable 渠道，Beta 渠道可以有任意多个 latest。
-- 正确写法把 channel 放进索引键：
ux_product_versions_latest UNIQUE (product_id, channel) WHERE is_latest

ck_product_versions_status  CHECK (status IN (0, 1, 2))

-- status / released_at / is_latest 的组合约束 ─────────────────
-- ① 只有 Published 才允许有发布时间；Draft 必须为空
ck_product_versions_released_at
  CHECK ((status = 1 AND released_at IS NOT NULL)
      OR (status = 0 AND released_at IS NULL)
      OR (status = 2))

-- ② 只有 Published 能当 latest。Draft 或 Archived 被标 latest
--    会让下载中心指向一个不该对外的版本
ck_product_versions_latest_requires_published
  CHECK (is_latest = false OR status = 1)
```

> 第 ①条对 Archived 放宽：归档的版本保留它当初的 `released_at`，
> 那是历史事实，不该因为归档而抹掉。
>
> 第 ②条与 `ux_product_versions_latest` 配合，才真正保证
> 「每个产品每个渠道最多一个 latest，且它一定是已发布的」。
> 单有唯一索引不够 —— 唯一索引不关心那一条是不是 Draft。

**状态流转**：`Draft → Published → Archived`。不允许 `Archived → Published`
（要重新发布就新建版本号），也不允许 `Published → Draft`（已经对外过的东西收不回去）。
流转规则在应用层校验并写审计日志。

### 2.5 `catalog.product_assets`

安装包。ADR-0010 的落地点。

| 列 | 说明 |
|---|---|
| `id` / `product_version_id` | |
| `platform` | smallint |
| `architecture` | varchar(16)，如 `x64` |
| `file_name` | varchar(200) |
| `file_size_bytes` | bigint |
| `sha256` | **char(64) NOT NULL** |
| `storage_kind` | smallint 0=Oss 1=Local |
| `storage_key` | varchar(500)，OSS 对象路径 |
| `is_enabled` | boolean | 默认 **false** |
| `download_count` | bigint 默认 0 |
| `checksum_status` | smallint | 0=Unverified 1=Verified 2=Mismatch |
| `checksum_verified_at` | timestamptz NULL | |
| `checksum_verified_by` | uuid NULL | |
| `storage_version_id` | varchar(128) NULL | OSS 对象 versionId，把「已校验」钉在具体版本上 |
| `storage_etag` | varchar(128) NULL | 对象 ETag，二次判据 |

```
ck_product_assets_sha256_format   CHECK (sha256 ~ '^[0-9a-f]{64}$')
ck_product_assets_size_positive   CHECK (file_size_bytes > 0)
ck_product_assets_enable_requires_verified
  CHECK (is_enabled = false OR checksum_status = 1)

-- 同一版本同一平台同一架构只允许一个启用中的资产
ux_product_assets_enabled_target
  UNIQUE (product_version_id, platform, architecture) WHERE is_enabled
ux_product_assets_storage_key UNIQUE (storage_key)
```

> ⚠ **格式约束只证明「长得像哈希」，不证明「这个哈希确实是那个文件的」。**
> 原稿把 `ck_product_assets_sha256_format` 说成是注册表 §5 的完整落地，这是过度声称 ——
> 一个随手编的 64 位十六进制串同样能通过。

#### 校验状态必须绑定到不可变的对象版本

上一版补了 `checksum_status`，但仍有漏洞：**校验通过之后，OSS 上的对象可以被覆盖。**
`storage_key` 不变、数据库里 `checksum_status = Verified` 不变，但用户下到的已经是另一个文件。
「已校验」因此必须绑定到**某一个具体的、不可变的对象版本**，而不是绑定到路径。

补两列：

| 列 | 说明 |
|---|---|
| `storage_version_id` | varchar(128) NULL —— OSS 对象的 versionId |
| `storage_etag` | varchar(128) NULL —— 对象 ETag，作为二次判据 |

**可信来源的定义**（`sha256` 这个值从哪来才算数）：

1. 安装包上传到 OSS 后，**由服务端从 OSS 读回对象流并重新计算** SHA-256
2. **不接受客户端、后台表单或 runbook 里人工填写的哈希** —— 那只是声明，不是校验
3. 计算结果与该对象的 `versionId` 一并写入；`checksum_status = Verified`
4. 比对不一致 → `Mismatch` 并告警，通常意味着上传损坏或对象被替换

**Bucket 侧的前提**（属于阶段 F 的运维配置，不是代码能保证的）：

- Bucket **开启版本控制**，使 `versionId` 有意义
- 下载签发签名 URL 时**带上 `versionId`**，确保用户下到的就是被校验过的那一版
- 发布目录设为**写后不可覆盖**（同一 `storage_key` 不重复写入，新版本走新 key）

**自动失效规则**：`storage_key`、`sha256`、`file_size_bytes`、`storage_version_id`
四者中任意一项发生变化时：

```
checksum_status      → 0 (Unverified)
checksum_verified_at → NULL
checksum_verified_by → NULL
is_enabled           → false
```

配合已有的 `ck_product_assets_enable_requires_verified`（未校验不得启用），
任何一次改动都会自动把资产从下载中心撤下，直到重新校验通过。

这条规则**在应用层的实体保存钩子中实现并配集成测试**，不写数据库触发器 ——
触发器难以测试、难以在代码评审中看见，而这是安全相关逻辑，应当可读可测。

### 2.6 `catalog.slug_redirects`

`old_slug`(UNIQUE) / `product_id` / `created_at`。slug 变更后保留 301 至少 12 个月（注册表 §0）。

### 2.7 `catalog.download_logs`

`bigserial` 只增表：`product_asset_id` / **`user_id`** / `ip` / `user_agent` / `referer` / `created_at`

```
fk_download_logs_users  FOREIGN KEY (user_id) REFERENCES identity.users(id) ON DELETE SET NULL
ix_download_logs_created_at
```

> **M3：`user_id` 现在就建，nullable，`ON DELETE SET NULL`。**
> MVP 无公众账号，这一列会一直是 NULL；但等账号体系上线后再加列，就要对着已有的
> 历史行做一次回填/变更，而下载日志是只增大表，那时改的代价远高于现在。
> `SET NULL` 而不是 `CASCADE`：用户注销不应删掉下载统计。

**不记录完整签名 URL** —— 签名 URL 本身就是临时凭据，进日志等于把它留存下来。

---

## 3. content schema

- `content.pages`：`slug`(UNIQUE) / `title` / `body_markdown` / `status` / `published_at`。承接当前硬编码的法务页。
- `content.announcements`：`title` / `body` / `starts_at` / `ends_at` / `is_active` / `severity`

---

## 4. ops schema

- `ops.site_settings`（已存在，不动）
- `ops.feedback`：`id` / `category` / `content` / `contact` / `page_url` / `user_agent` / `ip` / `status`(0=New 1=Triaged 2=Done 3=Spam) / `handled_by` / `handled_at` / `created_at`
- `ops.audit_logs`：`bigserial` / `actor_user_id` / `action` / `entity_type` / `entity_id` / `changes`(jsonb) / `ip` / `created_at`

```
ix_audit_logs_created_at
ix_audit_logs_entity_type_entity_id
```

---

## 5. 迁移顺序与种子

### 迁移顺序

```
M1_01  identity   users, identities, roles, user_roles, refresh_tokens, login_records
M1_02  catalog    product_lines, products, features/screenshots/faqs,
                  versions, assets, slug_redirects, download_logs
M1_03  content    pages, announcements
M1_04  ops        feedback, audit_logs        （site_settings 已存在）
```

分四次而不是一次，是为了任一步失败时回滚面小。

### 种子

分两类，处理方式不同。

**① 静态参考数据 —— 放 migration**

| 种什么 | 来源 | 规则 |
|---|---|---|
| `roles` | 固定 | 只有 `admin` |
| `product_lines` | 注册表 §7 | 7 条 |
| `products` | 注册表 §1.1 | **只种 `confirmed` 且允许公开的** |
| `content.pages` | 现有法务页 | 措辞待产品负责人确认（D-6） |

不进种子的产品：

- `CodeMatePet` —— `pending-confirmation`
- `DatingWithMe` —— 合规评估前不公开
- **`SubView` —— D-B2 定案：不公开、不进种子**

**② 管理员账号 —— 运行期幂等 bootstrap，不进 migration**

> ⚠ 原稿说「管理员账号由环境变量种入」但没说清在哪一步做。**放进 migration 是错的**：
> migration 文件会进 Git、会被 diff、会被复制到日志里；即使只读环境变量，
> 生成的 `INSERT` 也会把哈希写进迁移历史，而且 migration 无法幂等重跑。

正确做法是 **API 启动时的 bootstrap**：

1. 读 `ADMIN_BOOTSTRAP_EMAIL` 与 `ADMIN_BOOTSTRAP_PASSWORD`（只在服务器环境变量里）
2. 两者任一缺失 → **跳过，不报错**（正常运行时本就不该配置它们）
3. 已存在同邮箱的用户 → **跳过**，绝不覆盖已有密码
4. 不存在则创建，`must_change_password = true`，并写一条 `audit_logs`
5. 日志只记「已创建管理员 <邮箱>」，**不记密码、不记哈希**

幂等意味着可以反复重启而不出问题；配置移除后也不会留下悬空逻辑。

### 数据保留

| 表 | 保留期 | 处理 |
|---|---|---|
| `login_records` | 90 天 | 定期清理 |
| `download_logs` | 180 天 | 定期清理 |
| `audit_logs` | 永久 | 不清 |
| `refresh_tokens` | 过期后 30 天 | 清理已撤销/过期的 |

> ⚠ 原稿写「PostgreSQL 定时任务或 API 侧 HostedService」是不严谨的：
> **PostgreSQL 本身没有内置调度器**，定时任务要靠 `pg_cron` 扩展或外部 cron，
> 前者需要在数据库容器里装扩展并改配置，后者等于新增一个调度进程。
> 两者都与「不新增常驻服务、不动数据库镜像」冲突。
>
> **定案：用 API 侧的 `IHostedService` 后台任务。**
> - 单实例部署，天然不会重复执行
> - 每日运行一次，每次限量删除（如 10,000 行）避免长事务锁表
> - 删除量与耗时写 `audit_logs`，便于确认它确实在跑
> - 扩到多实例时必须加分布式锁或改由单一实例承担，这一点记在实现说明里

---

## 6. 内存与性能考量

| 项 | 处理 |
|---|---|
| 连接池 | Npgsql `MaxPoolSize` 保守设置；API 容器内存上限已定，连接数不能无节制 |
| 列表查询 | 一律分页，默认 20、上限 100（命名词典 `MaxPageSize`） |
| N+1 | 产品列表不 include 从属表；详情页才展开 |
| 全文搜索 | **MVP 用 `ILIKE` + 索引**，不上 pg_trgm/tsvector。17 个产品的数据量下，加扩展是纯开销 |
| 集成测试 | 用 Testcontainers 或本地 Postgres，**不连生产库**，也不在生产再起测试实例 |

---

## 7. 评审决议（已定案）

| # | 议题 | 决议 |
|---|---|---|
| **M-1** | `platforms` 位标志 vs 关联表 | ✅ 位标志，**并加 `ck_products_platforms_valid` 限定合法位** |
| **M-2** | `name` / `slug` 唯一性 | ✅ **全局唯一**（不带 `WHERE deleted_at IS NULL`），slug 另加小写 kebab-case 格式约束 |
| **M-3** | `download_logs` 是否记 `user_id` | ✅ **现在就加**，nullable + `ON DELETE SET NULL` |
| **M-4** | 软删除范围 | ✅ 仅 `users` / `products` / `pages`；已发布版本与资产只归档或禁用 |
| **M-5** | `SubView` 是否进种子 | ✅ **不公开、不进种子** |
| **M-6** | 是否现在建 `learn` schema | ✅ **暂不建** |

### 本轮修正的设计错误

| 项 | 原稿 | 修正 |
|---|---|---|
| latest 唯一索引 | `UNIQUE (product_id) WHERE is_latest AND channel = 0` —— 只约束 Stable | `UNIQUE (product_id, channel) WHERE is_latest` |
| `lab_stage` 跨表规则 | 写成普通 CHECK —— PostgreSQL 无法引用他表，建不出来 | 改应用层校验 + 集成测试双向覆盖 |
| sha256 CHECK 的作用 | 声称是「不可占位」的完整落地 | 格式约束只证明形状；补 `checksum_status` 与「未校验不得启用」约束 |
| 管理员种子 | 未说清在哪一步 | 明确为**运行期幂等 bootstrap**，不进 migration |
| 清理任务 | 说「PostgreSQL 定时任务或 HostedService」 | PostgreSQL 无内置调度器；定为 API 侧 `IHostedService` |
| 约束覆盖 | 只有 sha256 格式 | 补枚举 CHECK、`file_size_bytes > 0`、资产启用唯一性、storage_key 唯一 |

---

## 8. 明确不做的

- 公众注册相关表（注册邀请、邮箱验证码、找回密码 token）—— ADR-0004
- 订单、支付、会员、授权、设备绑定 —— 商业化阶段
- 细粒度权限表（permissions / role_permissions）—— 只有一个管理员
- PostgreSQL 原生 enum、物化视图、分区表 —— 数据量远未到
