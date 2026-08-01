# M1 数据模型设计（评审稿）

> **状态**：待评审。**评审通过前不生成 migration。**
> 依据：ADR-0004（只做管理员登录）、ADR-0005（users/identities 分表）、ADR-0007（PBKDF2）、ADR-0010（OSS 签名 URL）、[命名词典 §3](../naming-dictionary.md)、[产品注册表](../product-registry.md)
> 约束：服务器可用内存 1.6 GiB、带宽 3 Mbps。本设计不新增任何常驻服务。

---

## 0. 设计前提

| 前提 | 说明 |
|---|---|
| 单库、按 schema 划分模块 | `identity` / `catalog` / `content` / `ops`，跨模块不做实体级 JOIN（技术实施方案 §5.4） |
| 命名 | 表 snake_case 复数、列 snake_case 单数、主键一律 `id`、时间列 `*_at` 存 UTC `timestamptz` |
| 主键 | `uuid`（应用层生成 UUID v7）；高频只增日志表用 `bigserial` |
| 枚举 | 存 `smallint`，语义定义在 C# `enum` 与命名词典 §6，**不使用 PostgreSQL 原生 enum** |
| 审计列 | `created_at` / `updated_at` 由 `AppDbContext.ApplyAuditInformation()` 统一维护，实体不手写 |
| 软删除 | 只对**用户可见且可能误删**的实体加 `deleted_at`；日志类不软删 |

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

### 1.5 `identity.login_records`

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
| `platforms` | int | **位标志**：1=Web 2=Windows 4=Android 8=Chrome 16=macOS 32=Linux |
| `status` | smallint | 0=Draft 1=Published 2=Archived |
| `lab_stage` | smallint NULL | 注册表 §3.2 的 6 级 |
| `pricing_model` | smallint | 0=Free 1=Paid 2=Freemium |
| `is_featured` | boolean | |
| `sort_order` | int | |
| `published_at` | timestamptz NULL | |
| `created_at`/`updated_at`/`deleted_at` | | |

```
ux_products_slug   UNIQUE (slug) WHERE deleted_at IS NULL
ux_products_name   UNIQUE (name) WHERE deleted_at IS NULL
ix_products_status_sort_order
ix_products_product_line_id
ck_products_lab_stage_requires_lab_line   -- lab_stage 非空时产品线必须是 labs
```

> **`platforms` 用位标志而不是关联表**：这是 ADR-0013 定案「一个产品一条记录、跨形态用 platforms 表达」的落地。
> `SubtitleStudio` = Web|Windows = 3，`MortgagePlanner` = Web|Android = 5。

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
| `released_at` | timestamptz |
| `release_notes` | text |
| `is_latest` | boolean |
| `requirements` | varchar(200) |

```
ux_product_versions_product_id_version UNIQUE (product_id, version)
ux_product_versions_latest UNIQUE (product_id) WHERE is_latest AND channel = 0
```

> 最后那条部分唯一索引保证**每个产品每个渠道只有一个 latest**，靠数据库而不是应用逻辑。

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
| `is_enabled` | boolean |
| `download_count` | bigint 默认 0 |

```
ck_product_assets_sha256_format  CHECK (sha256 ~ '^[0-9a-f]{64}$')
```

> **这条 CHECK 是产品注册表 §5「SHA-256 不可占位」的数据库级落地。**
> 前端已经在 `publishableReleases()` 过滤了一层，但那是展示层；只有约束在库里，才不可能录进一条没校验值的资产。

### 2.6 `catalog.slug_redirects`

`old_slug`(UNIQUE) / `product_id` / `created_at`。slug 变更后保留 301 至少 12 个月（注册表 §0）。

### 2.7 `catalog.download_logs`

`bigserial` 只增表：`product_asset_id` / `ip` / `user_agent` / `referer` / `created_at`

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

| 种什么 | 来源 | 规则 |
|---|---|---|
| `roles` | 固定 | 只有 `admin` |
| 管理员账号 | 环境变量 | **密码不写进源码/migration/日志**；`must_change_password = true` |
| `product_lines` | 注册表 §7 | 7 条 |
| `products` | 注册表 §1.1 | **只种 `confirmed` 且允许公开的**。`pending-confirmation`、`possible-alias`、`lab-reserved` 一律不进 |
| `content.pages` | 现有法务页 | 措辞待产品负责人确认（D-6） |

> `CodeMatePet`（pending-confirmation）与 `DatingWithMe`（合规评估前不公开）**不进种子**。
> `SubView` 是否公开取决于 D-B2，未定前不种。

### 数据保留

| 表 | 保留期 | 处理 |
|---|---|---|
| `login_records` | 90 天 | 定期清理 |
| `download_logs` | 180 天 | 定期清理 |
| `audit_logs` | 永久 | 不清 |
| `refresh_tokens` | 过期后 30 天 | 清理已撤销/过期的 |

清理用 **PostgreSQL 定时任务或 API 侧后台 HostedService**，不新增容器（1.6 GiB 约束）。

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

## 7. 需要评审确认的点

| # | 问题 | 我的建议 |
|---|---|---|
| **M-1** | `platforms` 位标志 vs 关联表 | 位标志。产品数量少、组合固定，关联表带来的 JOIN 不划算 |
| **M-2** | `products.name` 是否加唯一约束 | 加。注册表要求正式名唯一，约束能防住重复录入 |
| **M-3** | `download_logs` 是否记 `user_id` | MVP 不记（无公众账号）。列先留 NULL，避免将来加列 |
| **M-4** | 软删除范围 | 只 `users` / `products` / `pages`。日志与关联表不软删 |
| **M-5** | 种子里 `SubView` 是否公开 | **等 D-B2**，未定前不种 |
| **M-6** | 是否现在就建 `learn` schema | 不建。Learn 阶段三才需要，提前建会诱导把学习内容塞进 catalog |

---

## 8. 明确不做的

- 公众注册相关表（注册邀请、邮箱验证码、找回密码 token）—— ADR-0004
- 订单、支付、会员、授权、设备绑定 —— 商业化阶段
- 细粒度权限表（permissions / role_permissions）—— 只有一个管理员
- PostgreSQL 原生 enum、物化视图、分区表 —— 数据量远未到
