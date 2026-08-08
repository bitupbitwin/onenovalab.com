# 管理员认证威胁模型（评审稿）

> **状态**：第一轮评审已回复，**本稿为修订版**。
> 修订记录：2026-08-02 更正 PBKDF2 迭代数（**原稿 210,000 是错的**，
> 项目定案为 600,000）、落实 A1–A5 决议、补失败计数原子性与安全重置流程。
> 依据：ADR-0004（只做管理员登录）、ADR-0005（users/identities）、ADR-0007（PBKDF2）、ADR-0009（Forwarded Headers）
> 配套：[m1-data-model.md](./m1-data-model.md) §1

---

## 0. 攻击面有多大

MVP 的认证只服务**一个管理员账号**，但这个账号能改产品、发版本、登记安装包。

> **被攻破的最坏后果不是网站被改花**，而是攻击者能往下载中心登记一个指向他自己 OSS 对象的安装包 —— 用户从一个备案过的正规站点下载到木马。

这决定了下面所有取舍的基调：**宁可牺牲管理员的便利，也不放宽认证。** 只有一个用户，便利性损失可以忽略。

---

## 1. 资产与信任边界

| 资产 | 价值 |
|---|---|
| 管理员密码 | 最高。泄露 = 全站控制权 |
| Refresh token | 高。等价于长期免密登录 |
| Access token | 中。短时效，泄露窗口有限 |
| 安装包登记权 | **最高**（见上） |
| 反馈数据 | 低 |

**信任边界**：

```
公网 ──── nginx ──── portal-web (Next.js)
                └─── api (ASP.NET Core)  ← 认证在这里，且只在这里
                          └─── postgres
```

> 前端 `middleware.ts` 只检查 `on_at` Cookie **是否存在**，是第一道门不是唯一一道。
> 权限判定必须在 API 侧完成 —— Cookie 存在不代表有效，更不代表是管理员。
> **不得把前端 middleware 当作权限依据。**

---

## 2. 威胁清单与对策

### T-1 密码爆破

| | |
|---|---|
| 手法 | 对已知邮箱反复试密码 |
| 对策 | ① 连续失败 5 次锁定 **固定 15 分钟**，写 `users.locked_until`；② 按 IP 限流 10 次/分钟（Forwarded Headers 取真实 IP，ADR-0009）；③ 全部尝试写 `login_records` |
| 验收 | 第 6 次返回锁定错误码；锁定期内即使密码正确也拒绝 |

⚠ **锁定必须落库而不是内存**：单实例部署下内存计数看似够用，但容器重启即清零，
攻击者只要触发一次重启就能重置计数。

**失败计数必须原子递增**（A2 补充）。用「读出来 +1 再写回」会有竞态：
并发登录尝试下多个请求读到同一个旧值，各自写回同一个新值，实际只记了一次。
攻击者用并发请求就能把有效失败次数压到远低于 5。

正确写法是单条原子 UPDATE：

```sql
UPDATE identity.users
SET failed_login_count = failed_login_count + 1,
    locked_until = CASE WHEN failed_login_count + 1 >= 5
                        THEN now() + interval '15 minutes'
                        ELSE locked_until END
WHERE id = @userId
RETURNING failed_login_count, locked_until;
```

登录成功时把 `failed_login_count` 归零、`locked_until` 置 NULL。

**安全重置流程**（管理员把自己锁在外面时）—— 需要一份 runbook，要点：

- 只能由产品负责人在服务器上执行，不经任何网络接口
- 走 API 提供的一次性命令行开关或直接 SQL，**两种都必须写 `audit_logs`**
- 重置的是 `failed_login_count` 与 `locked_until`，**不重置密码**
- runbook 里不得出现真实邮箱之外的任何凭据

> 这份 runbook 在实现阶段随认证代码一起交付（`docs/runbook/admin-account-recovery.md`），
> 本稿只定义要求。

### T-2 用户枚举

| | |
|---|---|
| 手法 | 用「用户不存在」与「密码错误」的差异探测哪些邮箱是管理员 |
| 对策 | 两种情况返回**同一个错误码与同一段文案**；且**账号不存在时也执行一次等价的哈希计算**，抹平时序差异 |
| 验收 | 存在/不存在两种输入的响应体一致，响应时间差在噪声范围内 |

> 时序抹平容易被漏掉：不做假哈希的话，"不存在"会快几十毫秒，足够区分。

### T-3 Refresh token 被盗

| | |
|---|---|
| 手法 | XSS、日志泄露、备份泄露 |
| 对策 | ① **数据库只存 SHA-256，不存明文**；② `HttpOnly` + `Secure` + `SameSite=Strict`；③ **每次刷新都轮转**，旧的立即撤销；④ **复用检测**：用到已撤销的 token 时，撤销**整个 family** 并强制重新登录 |
| 验收 | 拿旧 token 刷新 → 该链路全部失效；数据库里查不到任何明文 token |

复用检测的意义：正常客户端不会用旧 token，一旦出现要么是被盗要么是被重放，两种都该立即断链。

### T-4 CSRF

| | |
|---|---|
| 手法 | 诱导管理员在已登录状态下访问恶意页面，借 Cookie 发起写操作 |
| 对策 | ① Cookie `SameSite=Strict`；② 所有写操作要求自定义请求头 `X-ON-CSRF`（跨站表单发不出自定义头）；③ 不接受 `application/x-www-form-urlencoded` 的写操作 |
| 验收 | 缺 `X-ON-CSRF` 的 POST/PUT/DELETE 一律 403 |

### T-5 越权

| | |
|---|---|
| 手法 | 伪造 Cookie、直接打 Admin API |
| 对策 | 每个 Admin 端点服务端校验 `Policies.Admin`；**不信任任何前端传入的角色信息**；所有写操作写 `audit_logs` |
| 验收 | 伪造 `on_at` Cookie 打 Admin API 返回 401；越权尝试留下审计记录 |

### T-6 密码哈希被离线破解

| | |
|---|---|
| 手法 | 数据库泄露后离线跑字典 |
| 对策 | PBKDF2-HMAC-SHA256（ADR-0007，内存约束下不用 Argon2id）；**迭代数 600,000**；每个密码独立随机盐 16 字节；编码串自带算法与迭代数，便于将来整体升级 |
| 验收 | 生产实例的哈希串必须是 `i=600000`；换参数不需要改表结构 |

> ⚠ **本稿上一版写「至少 210,000」是错的。**
> ADR-0007 与代码实现的定案值都是 **600,000**（`Pbkdf2PasswordHasher.DefaultIterations`）。
> 210,000 是 OWASP 的**下限建议**，把下限当成目标值等于主动削掉近三分之二的强度。

**同时修掉的生产降级风险**：原 `Pbkdf2PasswordHasher(int iterations = 600_000)` 允许传入
任意 ≥100,000 的值。这条通道意味着一次配置失误或一行图省事的代码就能把强度打到定案值的
六分之一，而哈希串是自描述的 —— 事后从数据库里只看到 `i=100000`，看不出「本该是 600000」。

已改为：

- `public Pbkdf2PasswordHasher()` —— 迭代数**不可配置**，恒为 600,000
- DI 只注册无参构造（`services.AddSingleton(new Pbkdf2PasswordHasher())`）
- `internal static CreateForTesting(int)` —— 弱参数仅供单元测试
- 单元测试 `ProductionHasher_AlwaysUsesAdrIterationCount` 锁住 `i=600000`

> ⚠ **上一版把这条的理由写错了**，说「`internal` 让生产代码够不到」。
> `internal` 是**程序集级**可见性：`OneNovaLab.Infrastructure` 内部的代码
> 仍然可以调用 `CreateForTesting`，`InternalsVisibleTo` 只是额外放行了 UnitTests。
>
> 结论本身成立，但依据不同 —— **不可降级来自这两点**：
> 1. 公开构造函数不接受迭代数参数，调用方无从传入弱值
> 2. DI 容器注册的就是无参构造，Api / Application / Domain 三层拿到的
>    只可能是 600,000 的实例
>
> 换句话说：**跨层的生产运行路径无法降级**；而同一 Infrastructure 程序集内
> 若有人刻意调用 `CreateForTesting` 并注入，是能绕过的。
> 该风险由代码评审承担，不由类型系统承担 —— 这一点应当说清楚而不是含糊过去。
> 若将来要把它也堵死，可行做法是把弱参数实现移到独立的测试专用程序集。

⚠ 选 PBKDF2 本身是内存妥协，**必须用足够高的迭代数补偿**，不能既省内存又省迭代。

### T-7 首次密码未改

| | |
|---|---|
| 手法 | 种子密码泄露（写在文档、日志、聊天记录里） |
| 对策 | ① 种子密码只从环境变量读，**不进源码/migration/日志**；② `must_change_password = true`；③ 该标志为真时，除改密端点外所有 Admin API 一律拒绝 |
| 验收 | 未改密的管理员无法调用任何业务 Admin 端点 |

### T-8 会话不失效

| | |
|---|---|
| 手法 | 改密或登出后旧会话仍能用 |
| 对策 | 改密时撤销该用户全部 refresh token（`revoked_reason = PasswordChanged`）；`logout-all` 同理 |
| 验收 | 改密后旧 refresh token 立即失效 |

### T-9 日志泄露凭据

| | |
|---|---|
| 手法 | 异常堆栈、请求日志里带上密码或 token |
| 对策 | 日志中间件对 `password` / `token` / `authorization` / `credential` 字段脱敏；**下载签名 URL 也不进日志**（它本身是临时凭据） |
| 验收 | 触发登录失败与下载后检查日志，无凭据、无完整签名 URL |

**审计日志的 diff 同样要脱敏**（A5）。`audit_logs.changes` 记录变更前后值，
但敏感字段**永不进入**，包括：`credential_hash`、`token_hash`、任何 `*_secret` /
`*_key` / `access_key`、以及 OSS 签名 URL。这些字段在 diff 里只记「已变更」这一事实，
不记具体值。脱敏在写入前做，不能依赖读取时过滤 —— 一旦写进去就已经泄露了。

### T-10 时钟与过期

| | |
|---|---|
| 手法 | 依赖客户端时间判断过期 |
| 对策 | 一律服务端时间；`IClock` 抽象已存在，测试可注入 |

---

## 3. Token 生命周期

| 项 | 取值 | 理由 |
|---|---|---|
| Access token | **15 分钟** | 泄露窗口足够短；只有一个管理员，频繁刷新无成本 |
| Refresh token | **14 天** | 比常见的 30 天短。管理员不是高频用户，两周足够 |
| 轮转 | **每次刷新都换** | 配合复用检测 |
| 存储 | 均走 `HttpOnly` Cookie | 不放 localStorage —— XSS 一旦发生就直接被读走 |

Cookie 属性：

```
on_at   HttpOnly  Secure  SameSite=Strict  Path=/            Max-Age=900
on_rt   HttpOnly  Secure  SameSite=Strict  Path=/api/v1/auth Max-Age=1209600
```

> `on_rt` 的 `Path` 收窄到 auth 路径：其他请求根本不会带上它，减少暴露面。

---

## 4. 端点清单

| 端点 | 认证 | 限流 | 说明 |
|---|---|---|---|
| `POST /api/v1/auth/login` | 否 | 10/分钟/IP | 返回两个 Cookie |
| `POST /api/v1/auth/refresh` | refresh cookie | 30/分钟/IP | 轮转 + 复用检测 |
| `POST /api/v1/auth/logout` | access | — | 撤销当前 family |
| `POST /api/v1/auth/logout-all` | access | — | 撤销该用户全部 |
| `GET /api/v1/auth/me` | access | — | 返回身份与 `must_change_password` |
| `POST /api/v1/auth/password/change` | access | 5/分钟 | 需旧密码；成功后撤销全部会话 |

**`/v1/auth/register` 不实现**（ADR-0004）。

错误码稳定，前端按码分支，不解析文案：

```
AUTH_INVALID_CREDENTIALS   凭据错误（不区分账号是否存在）
AUTH_ACCOUNT_LOCKED        账号锁定
AUTH_MUST_CHANGE_PASSWORD  需先改密
AUTH_TOKEN_EXPIRED         token 过期
AUTH_TOKEN_REUSED          检测到复用，全链路已撤销
AUTH_CSRF_REQUIRED         缺 CSRF 头
```

---

## 5. 必须有的测试

| 类型 | 用例 |
|---|---|
| 单元 | PBKDF2 编解码往返；迭代数可升级；盐唯一 |
| 单元 | 锁定计数与解锁时间边界 |
| 集成 | 连续失败 5 次锁定，第 6 次即使密码正确也拒绝 |
| 集成 | 用户存在/不存在的响应体一致 |
| 集成 | refresh 轮转后旧 token 不可用 |
| 集成 | **复用旧 token → 整个 family 撤销** |
| 集成 | 改密后所有旧会话失效 |
| 集成 | 伪造 `on_at` 打 Admin API 返回 401 |
| 集成 | 缺 `X-ON-CSRF` 的写操作 403 |
| 集成 | `must_change_password` 时业务端点被拒 |
| 集成 | 日志不含密码、token、完整签名 URL |
| 单元 | **生产哈希器迭代数恒为 600,000**（已实现并通过） |
| 单元 | 弱参数哈希器只能经 `CreateForTesting` 构造（已实现并通过） |
| 集成 | 并发失败登录下计数**不丢**，第 6 次仍被锁定 |
| 集成 | 未绑定 TOTP 时，发布版本与启用资产被拒 |
| 集成 | 审计 diff 中不含 `credential_hash` / `token_hash` / `*_key` / 签名 URL |

---

## 6. 内存约束下的取舍

| 想做 | 现实 | 决定 |
|---|---|---|
| Argon2id | 内存开销大，1.6 GiB 扛不住并发 | 用 PBKDF2 + 高迭代（ADR-0007） |
| Redis 存限流与黑名单 | 需新增容器 | **限流用进程内 + 锁定落库**；单实例部署够用，加实例前必须重新设计 |
| 独立审计服务 | 同上 | 审计写同库 `ops.audit_logs` |

⚠ **进程内限流的失效条件必须写清楚**：一旦扩到多实例，按 IP 的进程内计数就失真。届时要么上共享存储，要么把限流下沉到 nginx。**现在不做，但要记着。**

---

## 7. 评审决议（已定案）

| # | 议题 | 决议 |
|---|---|---|
| **A-1** | Token 时长 | ✅ Access **15 分钟**，Refresh **14 天绝对过期**（不滑动续期） |
| **A-2** | 锁定策略 | ✅ 固定 15 分钟；**失败计数必须原子落库**；另交付安全重置 runbook |
| **A-3** | 是否需要 2FA | ✅ **管理员 TOTP 是发布/启用安装包的前置条件**，见 §7.1 |
| **A-4** | `logout-all` | ✅ 保留独立端点 |
| **A-5** | 审计 diff | ✅ 记录，但**敏感字段永不进入**，写入前脱敏 |

### 7.1 TOTP 作为安装包操作的硬闸

A-3 不是「以后有空再做」，而是一道**功能闸门**：

> **在管理员完成 TOTP 绑定之前，`发布版本` 与 `启用资产` 两类操作一律拒绝。**

理由回到 §0：这个账号最值钱的能力就是往下载中心放安装包。仅靠一个密码守着
「让用户从备案站点下载到木马」的能力，风险与收益不成比例。而 TOTP 只影响
一个人的一次绑定操作。

落地要求：

| 项 | 要求 |
|---|---|
| 算法 | TOTP（RFC 6238），30 秒步长，允许 ±1 步时间漂移 |
| 密钥存储 | **独立表 `identity.mfa_credentials`**，AES-256-GCM 加密，见 [ADR-0015](../adr/0015-admin-totp-mfa.md) |
| 绑定流程 | 展示二维码 → 用户输入一次验证码确认 → 才算绑定成功。**不接受未验证就落库** |
| 恢复码 | **独立表 `identity.mfa_recovery_codes`**，只存 SHA-256，带 `used_at` 保证一次性 |
| 防重放 | 记录 `last_used_counter`，同一时间步的码不得二次使用 |
| 闸门位置 | **服务端**校验，不是前端隐藏按钮 |
| 闸门范围 | `POST /admin/versions/{id}/publish`、`PATCH /admin/assets/{id}` 中 `is_enabled: true` |
| 审计 | 绑定、解绑、恢复码使用全部写 `audit_logs` |

> ⚠ **上一版这里写错了**，说要把 TOTP 密钥存进 `identities.credential_hash`
> 并把 `provider` 的 CHECK 放宽到 `('password','totp')`。
>
> 这与 **ADR-0005 直接冲突**：该 ADR 明确规定 `credential_hash` 仅 `password` 有效、
> 其他 provider 必须为 NULL。更本质的问题是语义错位 —— `identities` 表示
> 「**一种登录方式**」，而没有人能「用 TOTP 登录」，它是密码之上的第二因子。
> 塞进去会让「这个用户有几种登录方式」这个查询给出错误答案。
>
> 上一版还漏了恢复码的存储结构 —— 只说「生成 10 个」，没定义表、没定义
> 一次性怎么保证。恢复码是账号找回的最后一条路径，漏了它等于设计不完整。
>
> **已改为独立建表，`identities` 的约束一个字不动。**
> 结构、密钥加密与轮换、恢复码哈希与 `used_at` 全部定义在
> [ADR-0015](../adr/0015-admin-totp-mfa.md)，**该 ADR 通过前不实现 TOTP**。

### 7.2 本轮修正的错误

| 项 | 原稿 | 修正 |
|---|---|---|
| PBKDF2 迭代数 | 「至少 210,000」 | **600,000**（ADR-0007 定案值）；210,000 是 OWASP 下限，不是目标 |
| 哈希器构造 | 允许传入 ≥100,000 的任意值 | 生产路径不可配置 |
| `internal` 的作用 | 称「生产代码够不到」 | 不准确：`internal` 是程序集级，Infrastructure 内仍可访问。不可降级来自**公开构造不可配置 + DI 只注册无参构造** |
| TOTP 密钥存储 | 塞进 `identities.credential_hash`，放宽 provider CHECK | 与 ADR-0005 冲突且语义错位。改独立表，`identities` 不动（ADR-0015） |
| 恢复码 | 只说「生成 10 个」 | 补独立表结构、SHA-256 存储、`used_at` 一次性保证（ADR-0015） |
| 失败计数 | 只说「落库」 | 补明必须**原子递增**，否则并发可绕过 |
| 审计 diff | 只说「记录变更前后值」 | 补明敏感字段永不进入，写入前脱敏 |

---

## 8. 明确不做的

- 公众注册、找回密码、邮箱验证 —— ADR-0004
- 第三方登录 —— `identities.provider` 已预留，但 CHECK 当前只允许 `password`
- 细粒度权限 —— 只有一个管理员
- 设备管理、登录设备列表 —— 商业化阶段再说
