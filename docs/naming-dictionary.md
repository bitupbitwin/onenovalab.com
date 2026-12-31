# OneNova Lab Platform 命名词典

> **状态**：生效中。2026-12-31 按 [ADR-0025](adr/0025-documentation-and-routing-baseline.md) 校正路由事实。数据库与通用注册模型的规划字段不代表已部署。
> **权威性**：本文件是命名的**唯一真源**。代码、数据库、文档、部署配置与本文件冲突时，以本文件为准。
> **修改方式**：任何命名规则变更必须先修改本文件并新增一条 ADR，再改代码。
> **上游**：蓝图 §13.3；本文件是其完整展开。

---

## 0. 三条铁律

1. **产品正式名不可擅自修改。** 正式名的唯一真源是 [`product-registry.md`](./product-registry.md)。代码、数据库 `catalog.products.name` 一律原样存储 PascalCase 正式名。
2. **URL slug 与正式名是两个独立字段。** slug 变更不影响正式名，正式名变更也不自动改 slug。
3. **slug 上线后原则上不得修改。** 必须修改时，旧 slug 必须保留 301 重定向（见 §4.3）。

---

## 1. 品牌与平台层

| 对象 | 标准写法 | 使用场景 | 反例 |
|---|---|---|---|
| 品牌名（英文） | `OneNova Lab` | Logo、页面标题、对外介绍、版权声明 | ~~OneNovaLab~~、~~Onenova Lab~~、~~ONENOVA LAB~~、~~OneNovala Lab~~ |
| 品牌名（中文） | `一新实验室` | ICP 备案网站名称、中文语境对外介绍 | ~~一新实验室Lab~~、~~壹新实验室~~ |
| 平台名 | `OneNova Lab Platform` | 技术架构文档、仓库描述、内部沟通 | ~~OneNova Platform~~ |
| 主域名 | `onenovalab.com` | 全小写，任何场景不大写 | ~~OneNovaLab.com~~、~~onenovala.com~~ |
| 正式地址 | `https://onenovalab.com` | 发布核验使用 `https://www.onenovalab.com`，保留同源访问 | ~~http://~~、~~公网 IP~~ |
| 学习产品线 | `OneNova Learn` | 页面标题与对外称呼 | ~~Onenova Learn~~ |
| 实验产品线 | `OneNova Labs` | 注意是复数 `Labs` | ~~OneNova Lab~~（与品牌名冲突） |
| 账号体系 | `OneNova Account` | 用户中心、登录页 | — |
| 服务器根目录 | `/opt/onenovalab` | Linux 全小写无分隔 | ~~/opt/onenova-lab~~ |

> ⚠ `OneNova Lab`（品牌）与 `OneNova Labs`（实验产品线）只差一个 s，文案中务必区分。

---

## 2. 代码标识符

### 2.1 C# / .NET

| 对象 | 规范 | 示例 |
|---|---|---|
| 解决方案 | PascalCase | `OneNovaLab.sln` |
| 项目 / 程序集 | `OneNovaLab.<Layer>` | `OneNovaLab.Api`、`OneNovaLab.Application`、`OneNovaLab.Domain`、`OneNovaLab.Infrastructure` |
| 命名空间 | 跟随目录 | `OneNovaLab.Domain.Modules.Catalog.Entities` |
| 类 / 记录 / 接口 / 枚举 | PascalCase，接口 `I` 前缀 | `ProductVersion`、`IFileStorage`、`PricingModel` |
| 实体 | 单数名词 | `Product`（表是 `products`） |
| DTO | `<名词><用途>Dto` | `ProductListItemDto`、`ProductDetailDto` |
| 请求 / 响应 | `<动作>Request` / `<动作>Response` | `LoginRequest`、`LoginResponse` |
| 服务 | `<名词>Service` | `DownloadService` |
| 端点模块 | `<模块>Endpoints` | `CatalogEndpoints` |
| EF 配置 | `<实体>Configuration` | `ProductConfiguration` |
| 方法 | PascalCase，异步加 `Async` | `GetProductBySlugAsync` |
| 私有字段 | `_camelCase` | `_dbContext` |
| 常量 | PascalCase | `MaxPageSize` |
| 布尔 | `Is/Has/Can/Should` 前缀 | `IsPublished`、`HasLatestVersion` |

### 2.2 TypeScript / React

| 对象 | 规范 | 示例 |
|---|---|---|
| 组件文件 | PascalCase `.tsx` | `ProductCard.tsx` |
| 非组件文件 | kebab-case `.ts` | `api-client.ts`、`format-bytes.ts` |
| Next.js 约定文件 | 小写（框架强制） | `page.tsx`、`layout.tsx`、`route.ts`、`middleware.ts` |
| 目录 | kebab-case | `src/components/product-detail/` |
| 组件 | PascalCase | `export function ProductCard()` |
| Hook | `use` + camelCase | `useProductFilters` |
| 变量 / 函数 | camelCase | `fetchProductBySlug` |
| 类型 / 接口 | PascalCase，**不加 `I` 前缀** | `ProductDetail`（与 C# 的 `I` 惯例有意区分） |
| 常量 | UPPER_SNAKE_CASE | `MAX_PAGE_SIZE` |
| 枚举替代 | `as const` 对象 + 联合类型 | `export const PLATFORM = { ... } as const` |
| 事件处理 | `handle` + 动作 | `handleSubmit` |
| 布尔 props | `is/has/can` 前缀 | `isLoading`、`hasError` |

### 2.3 CSS / 设计令牌

| 对象 | 规范 | 示例 |
|---|---|---|
| 设计令牌（语义层） | `--on-<类别>-<名称>-<级别>` | `--on-color-brand`、`--on-space-4`、`--on-duration-fast` |
| 设计令牌（Tailwind 层） | `--color-*` / `--font-*` / `--radius-*` / `--ease-*` | `--color-cyan-600`、`--radius-md` |
| 自定义类名 | kebab-case，`on-` 前缀 | `.on-prose`、`.on-orbit-dot`、`.on-numeric` |
| 数据属性 | kebab-case | `data-theme="dark"`、`data-state="open"` |

> 优先使用 Tailwind 工具类；仅当工具类无法表达（如复杂 prose 样式、关键帧动画）时才写自定义类。

**两套令牌命名并存是框架要求，不是命名不一致**（ADR-0012）：

- Tailwind v4 只会为 `@theme` 里符合它命名空间的变量生成工具类。变量必须叫 `--color-cyan-600` 才能生成 `bg-cyan-600`，叫 `--on-color-cyan-600` 则什么都不会生成。
- 因此 `apps/portal-web/src/styles/tokens.css` 的分工是：
  - **`@theme`** —— 原始色阶、字体、圆角。走 Tailwind 命名空间。
  - **`:root`** —— 语义令牌 `--on-*`。深浅主题在这一层覆写。
  - **`@theme inline`** —— 把语义令牌注册成工具类（`--color-surface: var(--on-color-surface)` → `bg-surface`）。**必须带 `inline`**，它保留 `var()` 引用而不是求值，这样 `[data-theme]` 在运行时切换主题才能生效。
- **组件只引用语义名**（`bg-surface`、`text-muted`、`var(--on-color-line)`），不直接引用色阶（`bg-cyan-600`）。色阶只允许出现在 `tokens.css` 内部。

---

## 3. 数据库

| 对象 | 规范 | 示例 |
|---|---|---|
| 数据库名 | snake_case | `onenovalab` |
| Schema | snake_case，单数领域名 | `identity`、`catalog`、`content`、`ops` |
| 表 | snake_case **复数** | `product_versions`、`user_roles` |
| 列 | snake_case 单数 | `released_at`、`file_size_bytes` |
| 主键 | 一律 `id` | `id` |
| 外键 | `<单数表名>_id` | `product_id`、`product_version_id` |
| 时间列 | `<动词过去分词>_at` | `created_at`、`published_at`、`deleted_at` |
| 布尔列 | `is_` / `has_` / `requires_` 前缀 | `is_published`、`requires_auth` |
| 计数列 | `<名词>_count` | `download_count` |
| 金额列 | `<名词>_amount` + 独立 `currency` | `total_amount`、`currency` |
| 枚举列 | 语义名，类型 `smallint` | `status`、`channel`、`pricing_model` |
| 索引 | `ix_<表>_<列...>` | `ix_products_status_sort_order` |
| 唯一索引 | `ux_<表>_<列...>` | `ux_products_slug` |
| 主键约束 | `pk_<表>` | `pk_products` |
| 外键约束 | `fk_<表>_<引用表>` | `fk_product_versions_products` |
| 检查约束 | `ck_<表>_<语义>` | `ck_products_lab_stage_requires_lab_lifecycle` |
| 迁移 | `<时间戳>_<PascalCase 描述>` | `20260801120000_AddCatalogSchema` |

**约定**：
- 时间一律 `timestamptz`，存 UTC。
- 主键 `uuid`（应用层生成 UUID v7）；高频只增日志表用 `bigserial`。
- 枚举存 `smallint`，语义定义在 C# `enum` 与本词典 §6，**不使用 PostgreSQL 原生 enum**（迁移成本高）。
- EF Core 全局启用 snake_case 命名转换，实体 PascalCase 自动映射到表列 snake_case，不手写 `[Column]`。

---

## 4. URL 与路由

### 4.1 通用规则

| 规则 | 说明 |
|---|---|
| 全小写 | 任何大写字母都不允许 |
| kebab-case | 单词用 `-` 分隔 |
| 不用下划线 | ~~`fresh_parents`~~ |
| 不用 PascalCase | ~~`/products/FreshParents`~~ |
| 数字与单词间加 `-` | `Idea2Video` → `idea-2-video` |
| 无尾斜杠 | `/products` 而非 `/products/` |
| 复数集合 + 单数标识 | `/products/[slug]` |
| 查询参数 camelCase | `?pageSize=20&sortBy=releasedAt` |

### 4.2 主站路由地图（节选）

```
onenovalab.com/                       首页
onenovalab.com/topics                 主题广场
onenovalab.com/topics/<topic>         主题页
onenovalab.com/my                     个人入口与本机手记
onenovalab.com/community              生活分享列表（经历 / 解决办法 / 用后反馈）
onenovalab.com/community/<story>      生活分享详情
onenovalab.com/questions              互助问答列表
onenovalab.com/questions/<question>   问题及其回答
onenovalab.com/people/<persona>       虚拟人物主页（仅演示环境，不索引）
onenovalab.com/life                   站长人生记录
onenovalab.com/tools/<slug>           工具与专用子路径
onenovalab.com/products               产品中心
onenovalab.com/products/<slug>        产品详情
onenovalab.com/downloads              下载中心
onenovalab.com/downloads/<slug>       单产品下载
onenovalab.com/learn                  学习目录，部分课程仅站长可见
onenovalab.com/labs                   OneNova Labs 入口（MVP 为预留页，无产品）
onenovalab.com/about                  关于
onenovalab.com/contact                联系与反馈
onenovalab.com/legal/privacy          隐私政策
onenovalab.com/legal/terms            用户协议
onenovalab.com/account/login          站长登录，无公众注册
onenovalab.com/admin/**               管理后台（仪表盘含占位内容）
onenovalab.com/api/**                 后端 API（Nginx 反代至 api 容器，PathBase=/api）
onenovalab.com/internal/**            前端基础设施端点（Nginx deny，仅容器网络）
```

**保留路径（硬性约束，ADR-0006）**

| 前缀 | 归属 | 约束 |
|---|---|---|
| `/api/**` | ASP.NET Core | **Next.js 禁止创建 `app/api/` 目录**，否则会被 Nginx 抢先路由到后端而静默失效 |
| `/internal/**` | Next.js Route Handlers | 健康与重验证端点，外网禁止访问 |
| `/learn-modules/**` | 学习资源 | 公开资源与受保护的文件路由分开 |
| `/tools/**` | Next.js 页面及集成适配 | 现有 service-status、launch 和转换 process 路由例外见 ADR-0022、0025 |
| 其余 | Next.js 页面及静态资源 | — |

> **Next.js Route Handlers 不得承载任何业务 API。** 业务 API 一律归 ASP.NET Core。
> 不用 `_internal` 作前缀：App Router 中下划线开头的目录是私有目录，不参与路由。

主题 ID、模块 ID 与产品 slug 互相独立。模块 ID 按 `decodeIds` 使用 1–100 位小写字母、数字或短横线。不要复用下架 ID。家庭深链见[家庭规格](prd/family.md)。

### 4.3 域名与保留方案

> **生产环境不使用 `api.onenovalab.com`。** 主站链接使用相对路径，绝对地址读 `NEXT_PUBLIC_SITE_URL`。浏览器的本机数据按来源隔离。

| 子域名 | 用途 | 状态 |
|---|---|---|
| `www.onenovalab.com` | 主站 | Release 验收要求首页和 /api/health 直接返回 200 |
| `models.onenovalab.com` | AI 模型世界 | 独立子站入口 |
| `dl.onenovalab.com` | 安装包 | OSS 签名下载域名，实际取决于配置 |
| `mortgage.onenovalab.com` | MortgagePlanner Web | V1 拆分 |
| `learn.onenovalab.com` | OneNova Learn | V1 拆分 |
| `api.onenovalab.com` | 独立 API 域名 | 拆分或开放 API 时 |
| `admin.onenovalab.com` | 独立后台域名 | 需要 IP 白名单隔离时 |
| `labs.onenovalab.com` | OneNova Labs | 有真实实验产品时 |

**slug 变更规程**：确需变更时 →（1）如有重定向表则新增 `catalog.slug_redirects` 记录，否则明确实现兼容路由（`old_slug` → `product_id`）；（2）Next.js 中间件对旧 slug 返回 301；（3）保留至少 12 个月；（4）记录 ADR。

---

## 5. 基础设施与运维

| 对象 | 规范 | 示例 |
|---|---|---|
| Git 仓库 | 小写短横线，`onenovalab-` 前缀 | `onenovalab-platform`、`onenovalab-xcom-plus` |
| 分支 | `main` / `feat/*` / `fix/*` / `chore/*` / `docs/*` | `feat/catalog-admin-crud` |
| 提交信息 | Conventional Commits | `feat(catalog): add product version endpoint` |
| 提交 scope | 模块名小写 | `catalog`、`identity`、`downloads`、`ops`、`deploy` |
| Tag | `v<semver>` | `v1.0.0` |
| Docker 服务名 | 小写短横线，与生产 compose 一致 | `nginx`、`portal-web`、`api`、`postgres` |
| 容器名 | 与服务名同名 | `nginx`、`portal-web`、`api`、`postgres` |
| Docker 网络 | `onenova-net` | — |
| Docker 卷 | `onenova-<用途>` | `onenova-next-cache` |
| 镜像仓库 | 阿里云 ACR，地域 `cn-shanghai`，命名空间 `onenovalab` | Registry Host 取 `ACR_REGISTRY` |
| 镜像仓库名 | `<namespace>/<repository>` | `onenovalab/portal-web`、`onenovalab/api` |
| 镜像标签 | semver + `git-<short-sha>`；`latest` **仅测试环境** | `0.1.0`、`git-a1b2c3d`。**生产必须固定到明确版本或 Git SHA** |
| Compose 项目名 | `onenova-<层>` | `onenova-infra`、`onenova-gateway` |
| Nginx 站点配置 | `<域名>.conf`；片段用 `.inc` | `onenovalab.com.conf`、`proxy-headers.inc` |
| 未启用配置 | 加 `.disabled` 后缀 | `onenovalab.com.conf.disabled` |
| 部署脚本 | kebab-case `.sh` | `deploy.sh`、`health-check.sh` |
| 日志文件 | `<服务>-<日期>.log` | `api-20260801.log` |
| 备份文件 | `onenovalab-<yyyyMMdd-HHmmss>.dump.gz` | `onenovalab-20260801-030000.dump.gz` |

---

## 6. 环境变量

**格式**：`UPPER_SNAKE_CASE`。**分组前缀**：`<域>_<项>`。

| 变量 | 用途 | 示例 / 说明 |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT` | .NET 环境 | `Production` |
| `ASPNETCORE_URLS` | 监听地址 | `http://+:8080` |
| `FAMILY_PRIVATE_ROOT` / `FAMILY_KEY_ROOT` | 家庭私有文件与独立密钥目录 | 只供 API 服务使用，见 ADR-0023 |
| `DEV_API_ORIGIN` | Next 开发代理 | 不带 /api |
| `API_PATH_BASE` | 后端 PathBase | `/api`；迁至独立子域名时置空（ADR-0006） |
| `DATABASE_URL` | PostgreSQL 连接串 | `postgres://user:pass@postgres:5432/onenovalab` |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | 数据库初始化 | — |
| `JWT_SIGNING_KEY` | JWT 签名密钥（≥64 字节随机） | 绝不提交 Git |
| `JWT_ISSUER` / `JWT_AUDIENCE` | JWT 声明 | `onenovalab` |
| `ACCESS_TOKEN_MINUTES` | 访问令牌有效期 | `15` |
| `REFRESH_TOKEN_DAYS` | 刷新令牌有效期 | `30` |
| `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` | 首个管理员种子 | 首次登录强制改密 |
| `STORAGE_KIND` | 文件存储实现 | `local` \| `oss` \| `tos` |
| `STORAGE_LOCAL_ROOT` | 本地存储根 | `/srv/downloads` |
| `EMAIL_SENDER_KIND` | 邮件实现（MVP 为 `null`） | `null` \| `smtp` \| `aliyun` |
| `REVALIDATE_SECRET` | API → Web ISR 失效回调密钥 | — |
| `INTERNAL_API_BASE_URL` | SSR 内网调用（含 PathBase） | `http://api:8080/api` |
| `TRUSTED_PROXY_NETWORKS` | Forwarded Headers 可信网段（CIDR，逗号分隔） | `172.16.0.0/12`（ADR-0009） |
| `NEXT_PUBLIC_API_BASE_URL` | 浏览器调用（同源） | `/api` |
| `NEXT_PUBLIC_SITE_URL` | 站点绝对地址（SEO/OG） | `https://onenovalab.com` |
| `NEXT_PUBLIC_SITE_ENV` | 环境标识 | `production` \| `staging` \| `development` |
| `NEXT_PUBLIC_COMMUNITY_DEMO` | 虚拟社区彩排开关 | 仅 `true` 且站点环境非 `production` 时生效；默认 `false`，见 ADR-0026 |
| `TZ` | 时区 | 后端 `UTC`，前端 `Asia/Shanghai` |
| `ARK_PLAN_API_KEY` | **[SECRET]** 火山方舟 Agent Plan 密钥 | 只放服务端；留空则 AI 功能安全降级 |
| `AI_QUOTA_INTERNAL_TOKEN` | **[SECRET]** 宠物工坊配额内部 API 令牌 | `api.env` 与 `portal-web.env` 同值；至少 32 字符，留空则图像生成关闭 |
| `ARK_PLAN_TEXT_BASE_URL` / `ARK_PLAN_TEXT_MODEL` | 文字生成端点与模型 | 端点**必须含 `/api/plan/`** |
| `ARK_PLAN_IMAGE_ENDPOINT` / `ARK_PLAN_IMAGE_MODEL` | 图片生成端点与模型 | 同上 |
| `ARK_PLAN_VIDEO_ENDPOINT` / `ARK_PLAN_VIDEO_MODEL` | 视频生成 | 当前 BLOCKED，模型留空 |
| `ARK_PLAN_TTS_RESOURCE_ID` / `ARK_PLAN_ASR_RESOURCE_ID` | 语音 Resource-Id | 当前未接入，仅登记 |
| `AI_PAID_FALLBACK_ENABLED` | 付费回退开关 | **必须 `false`**，见 ADR/迁移文档 |

**规则**：
- `NEXT_PUBLIC_` 前缀的变量会被打进浏览器包体，**绝不放任何密钥**。
- 所有变量在 `deployment/env/.env.example` 中登记（含说明与是否敏感），新增变量必须同步更新该文件。
- .NET 侧不直接读 `Section__Key` 形式，统一在 `OneNovaLab.Api/Configuration` 中把上述干净变量名映射到强类型 Options。

---

## 7. 枚举取值对照（数据库 smallint ↔ C# ↔ API 字符串）

API 对外**一律输出字符串**（可读、可演进），数据库存 `smallint`（紧凑、可索引）。

### 7.1 `product_status`
| 值 | C# | API | 含义 |
|---|---|---|---|
| 0 | `Draft` | `draft` | 草稿，不对外 |
| 1 | `Published` | `published` | 已发布 |
| 2 | `Archived` | `archived` | 已归档 |

### 7.2 `product_lifecycle`（蓝图 §20.1）
| 值 | C# | API |
|---|---|---|
| 0 | `Idea` | `idea` |
| 1 | `Prototype` | `prototype` |
| 2 | `Lab` | `lab` |
| 3 | `Product` | `product` |
| 4 | `Maintain` | `maintain` |
| 5 | `Archive` | `archive` |

### 7.3 `lab_stage`（蓝图 §6.2，**MVP 全部为 NULL**）
| 值 | C# | API |
|---|---|---|
| 0 | `Concept` | `concept` |
| 1 | `Alpha` | `alpha` |
| 2 | `Beta` | `beta` |
| 3 | `Candidate` | `candidate` |
| 4 | `Graduated` | `graduated` |
| 5 | `Archived` | `archived` |

### 7.4 `platform`（位标志，可组合）
| 位 | 值 | C# | API |
|---|---|---|---|
| 0 | 1 | `Windows` | `windows` |
| 1 | 2 | `Android` | `android` |
| 2 | 4 | `IOS` | `ios` |
| 3 | 8 | `Web` | `web` |
| 4 | 16 | `ChromeExtension` | `chrome-extension` |
| 5 | 32 | `MacOS` | `macos` |
| 6 | 64 | `Linux` | `linux` |

### 7.5 `pricing_model`（蓝图 §10.3）
| 值 | C# | API |
|---|---|---|
| 0 | `Free` | `free` |
| 1 | `Freemium` | `freemium` |
| 2 | `OneTime` | `one-time` |
| 3 | `Subscription` | `subscription` |
| 4 | `UsageBased` | `usage-based` |
| 5 | `Custom` | `custom` |

### 7.6 `release_channel`
`0 = Stable / stable`、`1 = Beta / beta`、`2 = Alpha / alpha`

### 7.7 `identities.provider`（**varchar，非枚举**）

与其他枚举不同，`provider` 在数据库中是 `varchar(32)`，取值由 CHECK 约束控制（ADR-0005）。

| 取值 | 状态 | `provider_subject` 内容 | `credential_hash` |
|---|---|---|---|
| `password` | **MVP 唯一支持** | 规范化邮箱（trim + 转小写） | 必填 |

新增登录方式时：（1）扩展 CHECK 约束；（2）在本表登记取值与 `provider_subject` 语义；（3）实现对应的 `IExternalIdentityProvider`。**不预先登记尚未支持的取值，也不为其预留数据库字段。**

### 7.8 `feedback_type` / `feedback_status`
类型：`0 Bug / bug`、`1 Suggestion / suggestion`、`2 Inquiry / inquiry`、`3 Other / other`
状态：`0 Pending / pending`、`1 InProgress / in-progress`、`2 Resolved / resolved`、`3 Closed / closed`

---

## 8. 文案与展示

| 场景 | 规则 |
|---|---|
| 界面语言 | MVP 仅简体中文（英文产品名保留原样） |
| 产品名展示 | 一律使用正式 PascalCase 名，不翻译、不加空格 |
| 正式名 + 中文定位 | `MortgagePlanner —— 房贷、提前还款与购房成本规划`（用全角破折号） |
| 中英混排 | 中文与英文/数字之间加半角空格：`支持 Windows 11 与 Android 10 以上` |
| 标点 | 中文正文用全角标点；代码、URL、版本号内保持半角 |
| 版本号 | 语义化 `主.次.修订`，展示带 `v` 前缀：`v1.2.0`；数据库存不带 `v` 的 `1.2.0` |
| 文件大小 | 二进制单位，一位小数：`24.6 MB` |
| 日期展示 | `2026年7月26日` 或 `2026-07-26`，同一页面内保持一致 |
| 哈希展示 | 全小写十六进制，等宽字体，提供一键复制 |
| 空状态 | 说明原因 + 给出下一步动作，不只写"暂无数据" |

---

## 9. 新增实体检查清单

新增任何产品 / 表 / 端点 / 环境变量前，逐条核对：

- [ ] 产品正式名是否已在 [`product-registry.md`](./product-registry.md) 登记？
- [ ] slug 是否全小写 kebab-case，且与已有 slug 不冲突？
- [ ] 数据库表是否 snake_case 复数，位于正确 schema？
- [ ] 新枚举是否已补充到本文件 §7？
- [ ] 新环境变量是否已补充到本文件 §6 与 `.env.example`？
- [ ] 新 API 路径是否符合 §4.1，参数是否 camelCase？
- [ ] 是否引入了本词典未覆盖的新命名模式？若是，先更新本文件。
