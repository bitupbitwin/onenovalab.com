# ADR-0005: 用户与登录凭据分表（users / identities）

- 状态：已接受
- 日期：2026-07-26
- 决策者：产品负责人（表名由产品负责人指定）

## 背景

技术实施方案初稿把 `password_hash` 直接放在 `users` 表上。产品负责人在确认 Q-01 时明确要求保留 `users`、`identities`、`roles`、`user_roles` 结构。

蓝图 §10.1 规划"首期支持邮箱/手机号、密码和验证码；第三方登录后置"，即未来一定会有多种登录方式并存。

## 决策

拆为两张表：

- **`identity.users`** —— 表示"**人**"。承载身份属性（邮箱、手机号、显示名、状态、锁定），不承载任何凭据。
- **`identity.identities`** —— 表示"**一种登录方式**"。一个用户可有多条。

`identities` 结构（**只用通用字段，不为尚未支持的登录方式预留任何专属列**）：

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | uuid | 主键 |
| `user_id` | uuid | 外键 → `users` ON DELETE CASCADE |
| `provider` | **varchar(32)** | 登录方式标识。MVP 仅 `password` |
| `provider_subject` | varchar(200) | 该 provider 下的主体标识。`password` 为规范化邮箱；第三方为 openid / sub |
| `credential_hash` | text NULL | **仅 `password` 有效**；第三方必须为 NULL |
| `credential_updated_at` | timestamptz NULL | 密码更新时间 |
| `last_used_at` | timestamptz NULL | 最近一次用该方式登录 |
| `created_at` / `updated_at` | timestamptz | |

约束：

```sql
UNIQUE (provider, provider_subject)                        -- 全局登录标识唯一
UNIQUE (user_id, provider)                                 -- 同一用户同一 provider 只允许一条
CHECK  (provider IN ('password'))                          -- 当前仅允许已支持的方式
CHECK  ((provider =  'password' AND credential_hash IS NOT NULL)
     OR (provider <> 'password' AND credential_hash IS NULL))
```

**本地密码账号的唯一性规则**：

- `provider = 'password'` 时，`provider_subject` = **规范化邮箱**（trim + 转小写）。
- 登录标识的唯一性由 `UNIQUE (provider, provider_subject)` 保证。
- `users.email` 是**展示与联系用邮箱**，`identities.provider_subject` 是**登录标识**，二者在同一事务中保持同步：修改邮箱必须同时更新两处，否则用户会用旧邮箱登录却看到新邮箱。
- 该同步规则由 Identity 模块的 `ChangeEmailAsync` 单点封装，禁止在其他位置直接写 `users.email`。

MVP 只写入 `provider = 'password'` 的记录。

## 理由

- **未来接第三方登录零迁移**。若凭据留在 `users` 上，接入微信登录时要么加一堆可空列，要么就得做数据迁移。
- **`provider` 用 varchar 而非 smallint 枚举**：新增一种登录方式只是多一个字符串取值，配一行 CHECK 约束调整即可，不需要修改枚举定义与映射代码。同时 CHECK 约束保证未支持的取值写不进来 —— 既不预留冗余，也不放任脏数据。
- **账号合并天然可行**。同一个人用邮箱注册后再绑微信，只是给同一 `user_id` 加一条 `identities`，不需要合并用户记录。
- **凭据与身份的生命周期不同**。解绑第三方登录 = 删一条 `identities`；停用账号 = 改 `users.status`。分开后语义清晰。
- **安全边界更清楚**。查询用户资料的代码路径完全接触不到凭据列，降低误泄露风险。

## 放弃的方案

| 方案 | 放弃原因 |
|---|---|
| `password_hash` 留在 `users` | 第三方登录接入时必然要重构 |
| 每种 provider 一张表（`wechat_logins`、`github_logins`…） | 每加一个渠道就要改表和查询逻辑 |
| 直接使用 ASP.NET Core Identity 的 `AspNetUserLogins` | 表命名与蓝图 §13.3 snake_case 规范冲突，且带入大量 MVP 用不到的表 |

## 后果

**正面**：第三方登录、账号绑定/解绑、多因素认证均可增量添加；凭据访问路径收敛到 Identity 模块内部。

**负面**：
- 登录查询需要 `users` ⋈ `identities` 一次连接 —— 在 `(provider, provider_subject)` 唯一索引上，成本可忽略。
- 应用层必须保证"至少保留一种登录方式"，否则用户会把自己锁在门外。该规则在 Identity 模块的解绑逻辑中强制。

## 推翻条件

基本不会推翻。若确定永久只支持密码登录，可考虑合表 —— 但蓝图 §10.1 已明确规划第三方登录，该前提不成立。
