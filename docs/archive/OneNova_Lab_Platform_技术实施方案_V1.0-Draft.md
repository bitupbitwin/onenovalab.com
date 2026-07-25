# OneNova Lab Platform 技术实施方案 V1.0

| 项目 | 内容 |
|---|---|
| 文档名称 | OneNova Lab Platform 技术实施方案 |
| 版本 | V1.0（待确认稿） |
| 日期 | 2026-07-26 |
| 上游文档 | 《OneNova_Lab_Product_Ecosystem_Blueprint_v1.0.docx》（下称"蓝图"） |
| 定位 | 蓝图的技术落地层。蓝图定义"做什么"，本文定义"怎么建、按什么顺序建、用什么命名建" |
| 状态 | **未开始编码**。待确认第 12 章问题后冻结为 V1.0-Final |

---

## 0. 本文档的强制约束（对我自己的约束）

这几条是我在整个项目生命周期内对自己的硬性纪律，写在最前面：

1. **产品正式名称以蓝图附录 A 为唯一真源，不得擅自修改。** 数据库 `products.name` 原样存储 PascalCase 正式名；URL slug 是**独立字段**，不反向影响正式名。任何改名必须走 ADR（架构决策记录）并由你签字。
2. **Labs 模块 V1 只做入口占位。** 数据库支持 Labs 状态机，但 MVP 不写入任何实验产品数据，页面显示"实验室筹备中"。不把任何临时文件夹当产品。
3. **不一次开发全部产品。** MVP 只交付"品牌主站 + 产品中心 + 下载 + 后台 + 账号基础"，一个在线产品都不做。在线化按蓝图 §17.1 顺序逐个进行。
4. **命名一致性由本文第 3 章的命名词典强制约束**，新增任何实体前先查词典。
5. **不在服务器上构建镜像**（原因见 §7.2）。
6. 所有偏离蓝图的决策，本文都显式标注 `⚠ 偏离蓝图` 并给出理由和回退路径。

---

## 1. 需求整理

### 1.1 已确定需求（蓝图明确，可直接实施）

| 编号 | 需求 | 蓝图出处 | 归属阶段 |
|---|---|---|---|
| R-01 | onenovalab.com 品牌主站，非下载站视觉 | §7, §15 | MVP |
| R-02 | 产品中心 + 统一产品详情页模板（10 个板块） | §9 | MVP |
| R-03 | 后台配置驱动产品卡片与详情页，新增产品不改前端代码 | §14.3 | MVP |
| R-04 | 下载中心：Windows / Android / 插件 / 历史版本 | §7, §14.1 | MVP |
| R-05 | 安装包哈希校验、版本记录、更新日志 | §16, §20.2 | MVP |
| R-06 | 语义化版本号 + 发布日期 + 兼容性说明 | §20.2 | MVP |
| R-07 | 统一账号 OneNova Account（邮箱/手机 + 密码 + 验证码） | §10.1 | MVP/V1 |
| R-08 | 用户中心 8 模块（资料/订单/会员/授权/下载/额度/学习/反馈） | §10.2 | 分期 |
| R-09 | 问题反馈入口 | §10.2, §14.1 | MVP |
| R-10 | 管理后台：产品/版本/文件/价格/上线状态 | §14.3 | MVP |
| R-11 | 内容：文章、公告、FAQ、法务页 | §14.1 | MVP（法务+公告）/ V1（文章） |
| R-12 | 域名与子域名规划（12 个域名） | §8 | 分期 |
| R-13 | Nginx + HTTPS + Docker Compose + 模块化部署 | §11, §12 | MVP |
| R-14 | PostgreSQL 统一业务库，按模块分表 | §11, §14 | MVP |
| R-15 | 服务器目录 `/opt/onenovalab` 固定结构 | §12.1 | MVP |
| R-16 | 命名规范 7 类（品牌/产品/slug/仓库/Docker/表/环境变量） | §13.3 | MVP |
| R-17 | 安全基线 9 条（哈希、环境变量、不开放数据库端口、服务端校验等） | §16 | MVP |
| R-18 | 备份与恢复流程并验证 | §16, 附录B-7 | MVP |
| R-19 | 审计日志 audit_logs | §14.1 | MVP |
| R-20 | Labs 入口 + 6 级状态标签 + 准入标准 | §6 | 入口 MVP，内容不做 |
| R-21 | OneNova Learn 互动学习平台（PID / FRA） | §5 | V1 |
| R-22 | MortgagePlanner Web 版（首个在线产品） | §17.1 | V1 |
| R-23 | 订单/支付/会员/授权/额度闭环 | §10.3, §17 | V1.5 |
| R-24 | 响应式 + 可访问性（对比度/键盘/标签/字号） | §15 | MVP |
| R-25 | 运营指标埋点 | §19 | V1 |
| R-26 | 股票类内容必须展示数据源、延迟与非投资建议声明 | §16 | 随 StockPilot 上线 |
| R-27 | 孕期/育儿内容区分科普与医疗建议 | §16 | 随相关产品上线 |

### 1.2 待确认需求（蓝图自身标注或存在内部冲突）

| 编号 | 待确认项 | 冲突/缺口 |
|---|---|---|
| U-01 | RoadListen 最终功能边界 | 蓝图 §3 备注"应在 PRD 中进一步确认" |
| U-02 | SubView 与字幕产品线关系 | 同上；是否并入 GPTSubtitleStudio 产品线 |
| U-03 | XComPlus / XComPlusNative 版本策略 | 建议 Standard / Native / Pro，未定 |
| U-04 | OneNovaSubtitleStudio 是否 = GPTSubtitleStudio | 附录 A 标注"待确认" |
| U-05 | PetForgeWeb 与 CodeMatePet 关系 | 同产品 Web 端 vs 两个独立产品 |
| U-06 | BatchVisionStudio / DailyPulse / DatingWithMe 功能定义 | 蓝图注明"需补 PRD" |
| U-07 | DatingWithMe 是否公开 | 需定位与合规评估 |
| U-08 | **MVP 是否包含公开注册登录** | §17 说 MVP 只做品牌上线，§18.1 首版页面又列了登录/注册/个人中心 —— **蓝图内部冲突，必须裁决** |
| U-09 | 账号入口是主站路径还是 account 子域名 | §7 列在主站栏目，§8 又规划 account.onenovalab.com |
| U-10 | 品牌主色 / Logo / 设计稿是否已有 | §15 只有原则无具体值 |

### 1.3 未来需求（蓝图已规划，本方案只预留扩展点，不实现）

| 编号 | 需求 | 预留方式 |
|---|---|---|
| F-01 | 多语言 | 数据库文本字段预留 `locale` 维度设计说明；MVP 单语言 |
| F-02 | 第三方登录 | `user_external_logins` 表结构已设计，MVP 不建表 |
| F-03 | 对象存储（OSS/TOS） | `product_assets.storage_kind` 枚举已含 `oss`，接口 `IFileStorage` 抽象 |
| F-04 | 开放 API / 开发者文档 | API 已按 `/v1` 版本化 + OpenAPI 输出 |
| F-05 | 独立部署 / 迁移到独立服务器 | 每个 app 独立 compose 文件 + 外部共享网络 |
| F-06 | 任务系统（字幕、Idea2Video 长任务） | 预留 `jobs` 领域与 Redis 队列位，MVP 不部署 Redis |
| F-07 | Kubernetes / 微服务 / 消息队列 / 多区域 | 蓝图 §18.2 明确不做，本方案同样不做 |
| F-08 | Labs 实验产品 | 状态机 + 入口就绪，无数据 |
| F-09 | 桌面客户端在线激活/设备绑定 | `licenses` / `license_devices` 表设计在 V1.5 |

---

## 2. MVP 范围定义（首个可上线版本）

### 2.1 MVP 目标（一句话）

> **让 onenovalab.com 成为一个可公开访问、内容由后台驱动、可下载安装包、可收集反馈、可安全运维的品牌主站；一个在线产品都不做。**

### 2.2 MVP 交付清单（DoD，Definition of Done）

#### 公开站点（onenovalab.com）

| 页面 | 路由 | 数据来源 | 备注 |
|---|---|---|---|
| 首页 | `/` | API + 后台配置 | 品牌价值 / 精选产品 / 产品线入口 / 最新动态 |
| 产品中心 | `/products` | API | 按产品线、平台、定价模式筛选 + 搜索 |
| 产品详情 | `/products/[slug]` | API | 严格实现蓝图 §9 十板块模板 |
| 下载中心 | `/downloads` | API | 按平台分组 + 历史版本 |
| 单产品下载 | `/downloads/[slug]` | API | 版本列表 / SHA256 / 更新日志 |
| 学习入口 | `/learn` | 静态 | **占位页**："PID / FRA 即将上线" |
| 实验室入口 | `/labs` | 静态 | **占位页**：说明 Labs 准入与 6 级状态，无产品 |
| 关于 | `/about` | 内容表 | 品牌故事、开发者介绍 |
| 联系与反馈 | `/contact` | 表单 → API | 写入 `ops.feedback` |
| 隐私政策 | `/legal/privacy` | 内容表 | 后台可编辑 |
| 用户协议 | `/legal/terms` | 内容表 | 后台可编辑 |
| 404 / 500 | — | — | 品牌化错误页 |
| sitemap / robots | `/sitemap.xml` `/robots.txt` | 动态生成 | 按 host 分别生成 |

#### 账号（作用域见 U-08，本方案**建议包含**，理由见 §2.4）

| 功能 | 路由 |
|---|---|
| 注册 / 登录 / 登出 | `/account/register` `/account/login` |
| 忘记密码 / 重置密码 | `/account/password/*` |
| 邮箱验证 | `/account/verify` |
| 个人中心（基础版） | `/account` — 资料编辑、改密、我的下载记录 |

#### 管理后台（admin.onenovalab.com）

| 功能 | 说明 |
|---|---|
| 管理员登录 | 独立入口 + 强制二次确认危险操作 |
| 仪表盘 | 产品数 / 下载数 / 反馈数 / 磁盘占用 |
| 产品管理 | 增删改查、上下架、精选、排序、SEO 字段 |
| 产品内容 | 核心功能条目、截图/GIF、使用场景、FAQ、安全与隐私说明 |
| 版本管理 | 语义化版本、发布日期、更新日志、渠道（stable/beta/alpha） |
| 下载文件管理 | 平台/架构、文件登记、SHA256 自动计算与校验、启用/停用 |
| 内容管理 | 公告、法务页、关于页 |
| 反馈管理 | 列表、状态流转、备注 |
| 审计日志 | 只读，可按操作人/对象筛选 |
| 站点设置 | 首页文案、导航、页脚、备案号、联系方式 |

#### 后端 API（api.onenovalab.com）

- Catalog / Downloads / Content / Feedback / Auth / Me / Admin 七组端点（契约见 §6）
- OpenAPI 3.1 文档输出
- 健康检查 `/health` `/health/ready`
- 结构化日志、全局异常 → RFC 7807 ProblemDetails
- 限流（登录、注册、反馈、下载）

#### 基础设施

- Docker Compose 分层（gateway / infrastructure / apps）
- Nginx：HTTPS、HSTS、gzip、静态缓存、安全响应头、限流、`X-Accel-Redirect` 下载
- PostgreSQL 17 + 每日备份 + **恢复演练脚本并实际跑通一次**
- 2 GB Swap + 内存限额 + 日志轮转 + 镜像清理
- `deploy.sh` / `backup.sh` / `restore.sh` / `health-check.sh`
- 外部 Uptime 监控 + 磁盘/内存告警

### 2.3 MVP 明确不做（在蓝图 §18.2 基础上补充）

蓝图已列：多语言、社区论坛、私信、推荐算法、大量第三方登录、多层会员、Kubernetes、微服务、复杂消息队列、每产品独立后台、自动退款、多区域部署。

**本方案追加不做：**

| 不做项 | 理由 | 何时做 |
|---|---|---|
| 任何在线产品（含 MortgagePlanner Web） | 先验证平台底座 | V1 |
| PID / FRA 实际互动内容 | 需要现有 HTML 源码 | V1 |
| 订单 / 支付 / 会员 / 授权 / 额度 | 需支付资质与主体确认 | V1.5 |
| Redis | MVP 无缓存/队列刚需，省 ~64 MB 内存 | V1（额度限流时） |
| 对象存储 OSS/TOS | 先用本地磁盘，接口已抽象 | 安装包总量 >10 GB 或带宽吃紧时 |
| 后台大文件上传（>50 MB） | 小内存机器风险高，改用 scp + 后台登记 | 升级内存后 |
| 富文本可视化编辑器 | 用 Markdown + 预览，省包体与复杂度 | 按需 |
| 全文检索（PG tsvector / 外部引擎） | 产品量 <50，`ILIKE` 足够 | 文章上量后 |
| Prometheus / Grafana / Loki | 内存不允许 | 服务器升级后 |
| 移动端 App 侧改造 | 本期只做 Web 平台 | 独立排期 |

### 2.4 关于 U-08 的裁决建议

**建议：MVP 包含公开注册登录 + 个人中心基础版。**

理由：
1. 后台必须有登录，identity 模块无论如何都要建，公开注册只是多两个页面 + 邮件验证。
2. 下载记录归属、反馈归属、后续会员/授权全部挂在 `users` 上，晚建会带来数据回填成本。
3. 蓝图 §18.1「首版建议页面」本身就列了登录/注册/个人中心基础版。

**代价**：需要确认邮件服务商（问题 Q-08）。若邮件通道暂时不具备，退化方案是 MVP 只做管理员登录（管理员账号由种子脚本创建），公开注册顺延到 V1 —— 数据库结构不变。

---

## 3. 命名词典（强制）

这是长期一致性的核心，任何新增实体先查此表。

### 3.1 蓝图 §13.3 规范落地

| 对象 | 规范 | 本项目示例 |
|---|---|---|
| 品牌展示 | Title Case | `OneNova Lab` |
| 平台/技术名 | Title Case | `OneNova Lab Platform` |
| 产品正式名 | 保留 PascalCase，**不可改** | `MortgagePlanner`、`AIUsage`、`GPTSubtitleStudio` |
| URL Slug | 小写短横线 | `mortgage-planner`、`xcom-plus` |
| Git 仓库 | 小写短横线 | `onenovalab-platform` |
| Docker 服务 | 小写短横线 | `onenova-api`、`onenova-web` |
| Docker 镜像 | `ghcr.io/<owner>/onenovalab-<app>` | `onenovalab-api:1.0.0` |
| 数据库 schema | snake_case | `identity`、`catalog` |
| 数据库表 | snake_case 复数 | `product_versions` |
| 数据库列 | snake_case | `released_at` |
| 环境变量 | UPPER_SNAKE_CASE | `DATABASE_URL` |
| .NET 命名空间 | PascalCase | `OneNovaLab.Core.Modules.Catalog` |
| .NET 类型 | PascalCase | `ProductVersion` |
| TS 组件 | PascalCase | `ProductCard.tsx` |
| TS 变量/函数 | camelCase | `fetchProductBySlug` |
| TS 类型 | PascalCase | `ProductDetailDto` |
| CSS 设计令牌 | `--on-*` 前缀 kebab | `--on-color-brand-600` |
| Linux 目录 | 全小写 | `/opt/onenovalab` |
| 分支 | `main` / `feat/*` / `fix/*` / `chore/*` | `feat/catalog-admin` |
| 提交 | Conventional Commits | `feat(catalog): add product version endpoint` |

### 3.2 产品名 → Slug 映射表（**待你确认**）

正式名一列**不可改**；slug 列是我的建议，需你逐条确认。

| 产品线 | 正式名（不可改） | 建议 slug | 建议子域名 | 命名状态 |
|---|---|---|---|---|
| Mobile | BumpGuide | `bump-guide` | bump（V2） | 已定 |
| Mobile | FreshParents | `fresh-parents` | parent（V1/V2） | 已定 |
| Mobile | HotPotTimer | `hotpot-timer` | hotpot / PWA（V2） | 已定 |
| Mobile | MortgagePlanner | `mortgage-planner` | mortgage（V1） | 已定 |
| Mobile | RoadListen | `road-listen` | 暂不 | 待补 PRD |
| Mobile | SubView | `subview` ⚠ 或 `sub-view` | 暂不 | 待确认边界 |
| Desktop | AIUsage | `ai-usage` | 暂不 | 已定 |
| Desktop | XComPlus | `xcom-plus` | 暂不 | 已定 |
| Desktop | XComPlusNative | `xcom-plus-native` | 暂不 | 待定版本策略 |
| Extension | ImageHarvester | `image-harvester` | 暂不 | 已定 |
| AI/Desktop | Idea2Video | `idea2video` ⚠ 或 `idea-2-video` | creator（V2） | 已定 |
| AI/Desktop | DeepQuestion | `deep-question` | 暂不 | 已定 |
| Desktop | BatchVisionStudio | `batch-vision-studio` | 暂不 | 待补 PRD |
| AI | AIModelHub | `ai-model-hub` | 暂不 | 已定 |
| Finance | StockPilot | `stock-pilot` | 暂不 | 需合规说明 |
| Pet | PetForgeWeb | `pet-forge-web` | 暂不 | 待确认关系 |
| AI/Desktop | GPTSubtitleStudio | `gpt-subtitle-studio` | subtitle（V2） | 已定 |
| Pet | CodeMatePet | `code-mate-pet` | 暂不 | 待确认关系 |
| Content | DailyPulse | `daily-pulse` | 暂不 | 待补 PRD |
| Social | DatingWithMe | `dating-with-me` | 暂不 | 需合规评估 |
| Learn | PID | `pid`（模块） | learn/pid（V1） | 模块名确定 |
| Learn | FRA | `fra`（模块） | learn/fra（V1） | 模块名确定 |
| 待确认 | OneNovaSubtitleStudio | — | — | **待确认是否合并** |

> ⚠ 两处需要你拍板：`SubView` → `subview` 还是 `sub-view`；`Idea2Video` → `idea2video` 还是 `idea-2-video`。我倾向 `subview` 和 `idea2video`（更贴近品牌读法，且 SEO 上与正式名一致）。

---

## 4. 项目目录设计

### 4.1 代码仓库（Monorepo：`onenovalab-platform`）

⚠ **偏离蓝图 §13.1**：蓝图列出 `portal-web / admin-web / learn-web / mortgage-web / parent-web` 五个独立 Next.js 应用。**1.6 GB 内存无法同时运行 5 个 Node 进程**（每个 Next.js SSR 常驻 150–250 MB）。

**决策**：MVP 合并为**单个 Next.js 应用 `apps/web`**，通过 Host 路由分发到不同路由组；目录结构按未来可拆分的形态组织，拆分成本低。

**拆分触发条件**（任一满足即拆）：服务器内存 ≥ 8 GB；某产品 QPS 或构建时长显著拖累主站；某产品需要独立发布节奏；某产品需迁移到独立服务器。

```
onenovalab-platform/
├─ apps/
│  ├─ web/                              # Next.js 15 App Router（MVP 单进程承载多 Host）
│  │  ├─ src/
│  │  │  ├─ app/
│  │  │  │  ├─ (portal)/                # Host: onenovalab.com
│  │  │  │  │  ├─ layout.tsx
│  │  │  │  │  ├─ page.tsx              # 首页
│  │  │  │  │  ├─ products/
│  │  │  │  │  │  ├─ page.tsx
│  │  │  │  │  │  └─ [slug]/page.tsx
│  │  │  │  │  ├─ downloads/
│  │  │  │  │  │  ├─ page.tsx
│  │  │  │  │  │  └─ [slug]/page.tsx
│  │  │  │  │  ├─ about/page.tsx
│  │  │  │  │  ├─ contact/page.tsx
│  │  │  │  │  ├─ legal/[slug]/page.tsx
│  │  │  │  │  ├─ blog/                 # V1
│  │  │  │  │  └─ account/              # 登录/注册/个人中心
│  │  │  │  ├─ learn/                   # Host: learn.onenovalab.com（MVP 占位）
│  │  │  │  ├─ labs/                    # Host: labs.onenovalab.com（仅入口）
│  │  │  │  ├─ tools/                   # Host: mortgage. 等（V1 起）
│  │  │  │  │  └─ mortgage/
│  │  │  │  ├─ admin/                   # Host: admin.onenovalab.com
│  │  │  │  │  ├─ layout.tsx
│  │  │  │  │  ├─ page.tsx              # 仪表盘
│  │  │  │  │  ├─ products/
│  │  │  │  │  ├─ versions/
│  │  │  │  │  ├─ assets/
│  │  │  │  │  ├─ content/
│  │  │  │  │  ├─ feedback/
│  │  │  │  │  ├─ audit/
│  │  │  │  │  └─ settings/
│  │  │  │  ├─ api/                     # BFF：auth 代理、ISR revalidate 回调
│  │  │  │  ├─ sitemap.ts
│  │  │  │  ├─ robots.ts
│  │  │  │  ├─ not-found.tsx
│  │  │  │  └─ global-error.tsx
│  │  │  ├─ components/
│  │  │  │  ├─ layout/                  # SiteHeader, SiteFooter, AdminShell
│  │  │  │  ├─ product/                 # ProductCard, ProductHero, FeatureGrid…
│  │  │  │  ├─ download/
│  │  │  │  ├─ form/
│  │  │  │  └─ feedback/
│  │  │  ├─ features/                   # 按域组织的客户端逻辑
│  │  │  ├─ lib/
│  │  │  │  ├─ api/                     # 类型化 API 客户端（server + browser 两套）
│  │  │  │  ├─ auth/
│  │  │  │  ├─ seo/
│  │  │  │  ├─ format/
│  │  │  │  └─ hosts.ts                 # Host ↔ 路由映射单一真源
│  │  │  ├─ styles/
│  │  │  └─ middleware.ts               # Host 路由 + 认证守卫 + 规范化跳转
│  │  ├─ public/
│  │  ├─ next.config.ts
│  │  ├─ tailwind.config.ts
│  │  ├─ tsconfig.json
│  │  └─ Dockerfile
│  │
│  └─ api/                              # ASP.NET Core 解决方案
│     ├─ OneNovaLab.sln
│     ├─ Directory.Build.props
│     ├─ src/
│     │  ├─ OneNovaLab.Api/             # 宿主：Minimal API 端点、DI、中间件
│     │  │  ├─ Program.cs
│     │  │  ├─ Endpoints/
│     │  │  │  ├─ Catalog/
│     │  │  │  ├─ Downloads/
│     │  │  │  ├─ Content/
│     │  │  │  ├─ Feedback/
│     │  │  │  ├─ Auth/
│     │  │  │  ├─ Me/
│     │  │  │  └─ Admin/
│     │  │  ├─ Middleware/
│     │  │  ├─ Configuration/           # 环境变量 → Options 映射
│     │  │  ├─ appsettings.json
│     │  │  └─ Dockerfile
│     │  ├─ OneNovaLab.Contracts/       # 请求/响应 DTO（OpenAPI 与前端类型的源头）
│     │  ├─ OneNovaLab.Core/            # 领域 + 应用层，按模块分文件夹
│     │  │  ├─ Abstractions/            # IFileStorage, IEmailSender, IClock…
│     │  │  ├─ Common/                  # Result, PagedList, DomainException
│     │  │  └─ Modules/
│     │  │     ├─ Identity/
│     │  │     ├─ Catalog/
│     │  │     ├─ Downloads/
│     │  │     ├─ Content/
│     │  │     └─ Ops/
│     │  └─ OneNovaLab.Infrastructure/
│     │     ├─ Persistence/
│     │     │  ├─ AppDbContext.cs
│     │     │  ├─ Configurations/
│     │     │  ├─ Migrations/
│     │     │  └─ Seed/
│     │     ├─ Storage/                 # LocalFileStorage / OssFileStorage(V2)
│     │     ├─ Email/
│     │     ├─ Security/                # PasswordHasher, JwtIssuer
│     │     └─ DependencyInjection.cs
│     └─ tests/
│        ├─ OneNovaLab.UnitTests/
│        └─ OneNovaLab.IntegrationTests/  # Testcontainers + PostgreSQL
│
├─ packages/
│  ├─ ui/                               # 设计系统组件（Button, Card, Badge…）
│  ├─ shared-types/                     # 由 OpenAPI 自动生成的 TS 类型
│  ├─ config/                           # eslint / tsconfig / tailwind 预设
│  └─ utils/
│
├─ deployment/
│  ├─ compose/
│  │  ├─ infrastructure.compose.yml
│  │  ├─ gateway.compose.yml
│  │  ├─ api.compose.yml
│  │  └─ web.compose.yml
│  ├─ nginx/
│  │  ├─ nginx.conf
│  │  ├─ snippets/                      # ssl.conf, security-headers.conf, proxy.conf
│  │  └─ conf.d/
│  ├─ scripts/
│  │  ├─ deploy.sh
│  │  ├─ backup.sh
│  │  ├─ restore.sh
│  │  ├─ health-check.sh
│  │  └─ bootstrap-server.sh
│  └─ env/
│     └─ .env.example
│
├─ docs/
│  ├─ OneNova_Lab_Platform_技术实施方案_V1.0.md   # 本文
│  ├─ product-registry.md                          # 产品注册表（真源镜像）
│  ├─ api/openapi.yaml
│  ├─ adr/                                         # 架构决策记录
│  │  ├─ 0001-single-nextjs-app.md
│  │  ├─ 0002-no-redis-in-mvp.md
│  │  └─ 0003-build-offserver.md
│  ├─ prd/                                         # 每产品一页简版 PRD
│  ├─ runbook/                                     # 部署、备份、故障恢复
│  └─ design/                                      # 设计令牌与视觉规范
│
├─ .github/workflows/
│  ├─ ci.yml
│  └─ release.yml
├─ .editorconfig
├─ .gitignore
├─ .gitattributes                        # 强制 LF，避免 Windows CRLF 破坏 shell 脚本
├─ package.json                          # pnpm workspace 根
├─ pnpm-workspace.yaml
└─ README.md
```

### 4.2 服务器目录（严格遵循蓝图 §12.1）

```
/opt/onenovalab
├── gateway
│   ├── compose.yml
│   ├── nginx
│   │   ├── nginx.conf
│   │   ├── conf.d/
│   │   ├── snippets/
│   │   └── ssl/
│   └── logs
├── apps
│   ├── portal            # MVP 为空目录（合并进 web，保留占位以备拆分）
│   ├── web               # ⚠ 新增：合并后的 Next.js 应用
│   │   ├── compose.yml
│   │   └── .env
│   ├── api
│   │   ├── compose.yml
│   │   └── .env
│   ├── admin             # 预留（拆分后启用）
│   ├── learn             # 预留
│   ├── mortgage          # 预留
│   ├── parent            # 预留
│   ├── creator           # 预留
│   └── subtitle          # 预留
├── infrastructure
│   ├── compose.yml
│   ├── postgres
│   │   ├── data/
│   │   └── conf/postgresql.conf
│   └── redis             # 预留，MVP 不启动
├── shared
│   ├── downloads         # 安装包（Nginx 与 API 共同挂载）
│   ├── uploads           # 截图 / 封面
│   ├── logs
│   └── backups
└── scripts
    ├── deploy.sh
    ├── backup.sh
    ├── restore.sh
    └── health-check.sh
```

---

## 5. 技术架构设计

### 5.1 技术选型总表

| 层 | 选型 | 版本 | 决策理由 |
|---|---|---|---|
| 前端框架 | Next.js（App Router） | 15.x（锁小版本） | 蓝图指定；SSR/ISR 对 SEO 与低配服务器都友好 |
| 语言 | TypeScript | 5.x，`strict: true` | 蓝图指定 |
| 样式 | Tailwind CSS | 4.x | 蓝图指定；无运行时开销 |
| UI 基础件 | Radix UI Primitives + 自建 `packages/ui` | — | 无障碍（R-24）开箱即用，体积可控，不引入重型组件库 |
| 图标 | Lucide React（按需引入） | — | 线条粗细统一，符合 §15 |
| 图表（V1 Learn） | 手写 SVG + uPlot（约 45 KB） | — | **不用 ECharts/Chart.js**（>500 KB），Bode/阶跃响应用轻量方案 |
| 表单校验 | Zod + react-hook-form | — | 与后端 DTO 双向对齐 |
| 后端框架 | ASP.NET Core Minimal API | .NET 10 (LTS) | 蓝图指定；LTS 支持到 2028，启动快、内存低于 MVC |
| ORM | EF Core 10 + Npgsql | — | Migration 可控，团队规模 1 人时开发效率最高 |
| 数据库 | PostgreSQL | 17-alpine | 蓝图指定；17 成熟稳定 |
| 缓存/队列 | Redis 7（**V1 起**） | — | MVP 不部署，省内存 |
| 认证 | 自建轻量 Identity + JWT + 轮转 Refresh Token | — | 避开 ASP.NET Identity 的表命名冲突与体积 |
| 密码哈希 | PBKDF2-HMAC-SHA256，600,000 迭代 | — | ⚠ **不选 Argon2id**：Argon2 每次校验占 ~19–64 MB 内存，1.6 GB 机器上并发登录有 OOM 风险。升级内存后切 Argon2id |
| 日志 | Serilog → stdout(JSON) + 滚动文件 | — | Docker 日志 + 本地留存双通道 |
| 网关 | Nginx | 1.27-alpine | 蓝图指定 |
| 容器 | Docker + Docker Compose v2 | — | 蓝图指定 |
| 证书 | Let's Encrypt（Certbot） | — | 见 §7.5 两种方案 |
| CI/CD | GitHub Actions → GHCR → 服务器 `docker pull` | — | 见 §7.2 |
| 包管理 | pnpm（前端）/ NuGet（后端） | — | pnpm workspace 磁盘占用低 |
| 测试 | xUnit + Testcontainers（后端）、Vitest + Playwright（前端） | — | Playwright 只在本地/CI 跑，不上服务器 |

### 5.2 整体架构图

```
                         Internet
                            │
                    ┌───────▼────────┐
                    │  Nginx (gateway)│  :80 → 301 :443
                    │  TLS / 限流 /   │
                    │  安全头 / 缓存  │
                    └───┬────────┬────┘
       Host: onenovalab.com │        │ Host: api.onenovalab.com
       www / learn / labs / │        │
       admin / mortgage     │        │
                    ┌───────▼──┐  ┌──▼────────────┐
                    │ web      │  │ api           │
                    │ Next.js  │──┤ ASP.NET Core  │
                    │ (SSR+ISR)│内网│ Minimal API   │
                    └──────────┘  └──┬────────────┘
                            X-Accel-  │
                            Redirect  │
                    ┌─────────────────▼──┐
                    │  PostgreSQL 17     │  仅内网，不映射宿主端口
                    └────────────────────┘

    共享卷：/opt/onenovalab/shared/downloads  ← Nginx(读) + api(读写)
            /opt/onenovalab/shared/uploads    ← Nginx(读) + api(读写)

    Docker network: onenova-net (external, bridge)
```

### 5.3 前端架构

**Host 路由机制（单进程承载多子域名）**

`src/lib/hosts.ts` 是唯一真源：

```ts
export const HOST_ROUTES = {
  'onenovalab.com':          { prefix: '',                 zone: 'portal' },
  'www.onenovalab.com':      { redirectTo: 'onenovalab.com' },
  'admin.onenovalab.com':    { prefix: '/admin',           zone: 'admin'  },
  'learn.onenovalab.com':    { prefix: '/learn',           zone: 'learn'  },
  'labs.onenovalab.com':     { prefix: '/labs',            zone: 'labs'   },
  'mortgage.onenovalab.com': { prefix: '/tools/mortgage',  zone: 'tool'   }, // V1
} as const;
```

`middleware.ts` 职责（按序）：
1. `www.` → 301 到裸域名
2. Host → 路径前缀 `rewrite`（URL 对用户不变）
3. 反向保护：在主域名直接访问 `/admin/*` → 301 到 `admin.onenovalab.com`
4. `admin` zone 无有效会话 → 302 到登录页
5. 注入 `x-onenova-zone` 请求头供布局层判断

**渲染策略（低配服务器的关键）**

| 页面 | 策略 | 失效机制 |
|---|---|---|
| 首页 | ISR，`revalidate = 300` | 后台保存时按 tag 主动失效 |
| 产品中心 | ISR，`revalidate = 300` | tag: `products` |
| 产品详情 | ISR + `generateStaticParams` | tag: `product:{slug}` |
| 下载中心/详情 | ISR，`revalidate = 120` | tag: `downloads:{slug}` |
| 法务/关于 | ISR，`revalidate = 3600` | tag: `page:{slug}` |
| 账号页 | 纯动态（`dynamic = 'force-dynamic'`） | — |
| 后台 | 纯动态 + 客户端数据获取 | — |

后台保存 → API 调用 web 的 `POST /api/revalidate`（`X-Revalidate-Secret` 校验）→ `revalidateTag()`。这让 90% 的公开流量走静态产物，是 1.6 GB 机器能扛住的前提。

**数据获取双通道**

- **服务端组件**：走 Docker 内网 `http://onenova-api:8080`（无 TLS 握手、无 CORS、低延迟）
- **浏览器端**：走 `https://api.onenovalab.com`，携带 Cookie（CORS 白名单 + credentials）

**类型安全**：CI 中由 `openapi.yaml` 生成 `packages/shared-types`，前端不手写接口类型；契约漂移在 CI 阶段就报错。

### 5.4 后端架构（模块化单体）

严格遵循蓝图 §18.2「不做微服务拆分」。单进程、单数据库，但内部按模块强隔离：

```
OneNovaLab.Core/Modules/
├── Identity/     users, roles, tokens, 登录/注册/改密
├── Catalog/      products, versions, assets, screenshots, features, faqs
├── Downloads/    下载授权、日志、计数、X-Accel-Redirect 票据
├── Content/      pages, announcements, articles(V1)
└── Ops/          feedback, audit_logs, site_settings
```

**模块隔离规则**：
- 每个模块拥有独立 PostgreSQL schema
- 跨模块**不得**直接引用对方实体，只能通过 `Contracts` 中的接口（例如 `ICurrentUserService`）
- 跨模块查询走只读视图或应用层组合，不写跨 schema 的 `JOIN` 到领域实体上
- 这样未来任何模块要独立成服务，只需替换接口实现

**端点组织**：Minimal API + `MapGroup`，每组一个 `IEndpointModule`：

```csharp
app.MapGroup("/v1/catalog").WithTags("Catalog").MapCatalogEndpoints();
app.MapGroup("/v1/admin").WithTags("Admin")
   .RequireAuthorization(Policies.Admin)
   .MapAdminEndpoints();
```

**认证方案**

| 项 | 设计 |
|---|---|
| Access Token | JWT HS256，**15 分钟**，httpOnly Cookie `on_at`，`Domain=.onenovalab.com`，`Secure`，`SameSite=Lax` |
| Refresh Token | 随机 256-bit，**30 天**，仅存 SHA-256 哈希，httpOnly Cookie `on_rt`，`Path=/v1/auth`，轮转（每次刷新作废旧的并记录 `replaced_by`） |
| 复用检测 | 已作废的 refresh 再次出现 → 作废该用户整条 token 链 + 记审计 |
| CSRF | `SameSite=Lax` + 所有状态变更请求要求 `X-Requested-With: onenova` 自定义头（跨站表单无法伪造自定义头） |
| 授权 | 基于策略：`Policies.Admin`（role=admin）、`Policies.User` |
| 限流 | 登录 5 次/分钟/IP，注册 3 次/小时/IP，反馈 5 次/小时/IP，下载 60 次/分钟/IP（Nginx + ASP.NET 双层） |
| 管理员 | 种子脚本创建，环境变量提供初始密码，首次登录强制改密 |

**跨域**：CORS 白名单 `https://onenovalab.com`、`https://admin.onenovalab.com`、`https://learn.onenovalab.com`、`https://labs.onenovalab.com`，`AllowCredentials`。禁止通配。

**错误模型**：全局异常中间件 → RFC 7807 `application/problem+json`，含 `traceId`。业务错误用稳定的 `code` 字段（不依赖 message 文案）。

**Migration 策略**：**不在应用启动时自动迁移**。构建时用 `dotnet ef migrations bundle` 生成自包含可执行文件打进镜像，`deploy.sh` 在启动新容器前单独执行。避免多实例竞争与启动期内存尖峰。

### 5.5 内存预算（1.6 GB 的硬约束）

| 组件 | Docker 内存上限 | 关键调优 |
|---|---|---|
| OS + Docker daemon | ~350 MB | 关闭无用服务（snapd、多余 systemd unit） |
| `onenova-postgres` | **192 MB** | `shared_buffers=96MB`、`work_mem=4MB`、`effective_cache_size=384MB`、`max_connections=40` |
| `onenova-api` | **300 MB** | `DOTNET_gcServer=0`、`DOTNET_GCHeapHardLimit=0xC000000`(192MB)、`DOTNET_TieredPGO=1` |
| `onenova-web` | **300 MB** | `NODE_OPTIONS=--max-old-space-size=256`、`output: 'standalone'` |
| `onenova-nginx` | **32 MB** | `worker_processes 2; worker_connections 1024;` |
| **合计容器** | **824 MB** | |
| **总计** | **~1.17 GB** | 余量 ~430 MB |

**必配**：2 GB Swap（`vm.swappiness=10`），仅作突发缓冲，**不能替代内存升级**（蓝图 §12.2 已指出）。

**磁盘预算（40 GB）**：系统 8 GB / Docker 镜像与层 10 GB（保留 2 个历史版本）/ PostgreSQL 3 GB / downloads **上限 12 GB（告警线 10 GB）** / uploads 2 GB / backups 3 GB / 日志 2 GB。

**升级建议**：进入 V1.5（支付 + Redis + 更多在线产品）前，内存升到 **4 GB**。这不是可选项。

---

## 6. 数据库设计

### 6.1 通用约定

- 主键：`uuid`（应用层生成 **UUID v7**，时间有序，索引友好，且不暴露业务规模）；高频日志表用 `bigserial`
- 时间：一律 `timestamptz`，存 UTC，前端按用户时区展示
- 软删除：核心业务表 `deleted_at timestamptz NULL`，配 partial index
- 审计列：`created_at`、`updated_at`（触发器自动维护）、`created_by`、`updated_by`
- 金额（V1.5）：`numeric(18,4)` + 独立 `currency char(3)`，**绝不用 float**
- 枚举：数据库存 `smallint`，语义在 C# `enum` 与本文档，避免 PG enum 的迁移痛点
- 扩展：`citext`（邮箱大小写不敏感）、`pg_trgm`（模糊搜索，V1）

### 6.2 Schema 划分

| Schema | 阶段 | 内容 |
|---|---|---|
| `identity` | MVP | 用户、角色、令牌、登录记录 |
| `catalog` | MVP | 产品、版本、文件、截图、功能点、FAQ |
| `content` | MVP | 页面、公告、分类、文章(V1) |
| `ops` | MVP | 反馈、审计、站点设置、埋点(V1) |
| `commerce` | V1.5 | 订单、支付、退款 |
| `entitlement` | V1.5 | 会员、授权、设备、额度 |
| `learn` | V1 | 学习模块、实验、进度、测验 |
| `tools` | V1 | 房贷方案、提前还款场景、报告 |

### 6.3 MVP 表结构

#### schema `identity`

**users**

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | uuid | PK | UUID v7 |
| email | citext | UNIQUE NOT NULL | |
| phone | varchar(32) | UNIQUE NULL | 预留 |
| password_hash | text | NOT NULL | PBKDF2 编码串（含算法/迭代/盐） |
| password_updated_at | timestamptz | NOT NULL | |
| display_name | varchar(60) | NOT NULL | |
| avatar_url | text | NULL | |
| status | smallint | NOT NULL DEFAULT 0 | 0=待验证 1=正常 2=停用 |
| email_verified_at | timestamptz | NULL | |
| phone_verified_at | timestamptz | NULL | |
| failed_login_count | smallint | NOT NULL DEFAULT 0 | |
| locked_until | timestamptz | NULL | 连续失败锁定 |
| last_login_at | timestamptz | NULL | |
| created_at / updated_at | timestamptz | NOT NULL | |
| deleted_at | timestamptz | NULL | |

索引：`UNIQUE(email) WHERE deleted_at IS NULL`、`idx_users_status`、`idx_users_created_at`

**user_profiles**（1:1）：`user_id` PK/FK、`bio`、`locale varchar(10) DEFAULT 'zh-CN'`、`timezone varchar(64) DEFAULT 'Asia/Shanghai'`、`marketing_opt_in bool`、`updated_at`

**roles**：`id smallserial` PK、`code varchar(32)` UNIQUE（`admin`/`staff`/`user`）、`name varchar(40)`、`description`

**user_roles**：`(user_id, role_id)` 复合 PK、`granted_at`、`granted_by`

**refresh_tokens**

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users ON DELETE CASCADE | |
| token_hash | char(64) UNIQUE NOT NULL | SHA-256 十六进制 |
| issued_at / expires_at | timestamptz NOT NULL | |
| revoked_at | timestamptz NULL | |
| replaced_by_id | uuid NULL FK self | 轮转链，用于复用检测 |
| ip | inet NULL / user_agent | varchar(400) NULL |

索引：`idx_rt_user_active (user_id) WHERE revoked_at IS NULL`、`idx_rt_expires_at`

**user_tokens**（邮箱验证 / 密码重置 / 验证码统一表）：`id uuid PK`、`user_id`、`purpose smallint`（1=邮箱验证 2=密码重置 3=换邮箱）、`token_hash char(64)`、`expires_at`、`consumed_at`、`created_at`

**login_records**：`id bigserial PK`、`user_id uuid NULL`、`email_attempted citext NULL`、`success bool`、`failure_reason smallint NULL`、`ip inet`、`user_agent`、`created_at`。索引 `(user_id, created_at DESC)`、`(ip, created_at DESC)`

#### schema `catalog`

**product_lines**：`id smallserial PK`、`code varchar(24)` UNIQUE（`mobile`/`desktop`/`online`/`learn`/`extension`/`ai`/`labs`）、`name_zh`、`name_en`、`description`、`icon`、`sort_order`、`is_active`

**products**

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| slug | varchar(80) UNIQUE NOT NULL | 小写短横线，**建后不改**（改需 301 映射） |
| name | varchar(80) NOT NULL | **正式名，PascalCase，不可擅自修改** |
| product_line_id | smallint FK NOT NULL | |
| tagline | varchar(200) NOT NULL | 一句话定位（§9-1） |
| pain_point_md | text NULL | 用户痛点（§9-2） |
| description_md | text NULL | 正文 |
| scenario_md | text NULL | 使用场景（§9-5） |
| privacy_note_md | text NULL | 安全与隐私（§9-7） |
| platforms | integer NOT NULL DEFAULT 0 | 位标志：1=Windows 2=Android 4=iOS 8=Web 16=ChromeExt 32=macOS 64=Linux |
| pricing_model | smallint NOT NULL | 0=免费 1=免费增值 2=买断 3=订阅 4=按量 5=定制 |
| pricing_note | varchar(200) NULL | MVP 只展示文案，不接支付 |
| status | smallint NOT NULL DEFAULT 0 | 0=草稿 1=已发布 2=已归档 |
| lifecycle | smallint NOT NULL DEFAULT 3 | §20.1：0=Idea 1=Prototype 2=Lab 3=Product 4=Maintain 5=Archive |
| lab_stage | smallint NULL | §6.2：0=Concept 1=Alpha 2=Beta 3=Candidate 4=Graduated 5=Archived；**仅 Labs 使用，MVP 全为 NULL** |
| icon_url / cover_url | text NULL | |
| online_url | text NULL | 在线版入口（子域名或路径） |
| store_links | jsonb NULL | 应用商店/插件市场链接数组 |
| is_featured | bool NOT NULL DEFAULT false | 首页精选 |
| sort_order | integer NOT NULL DEFAULT 0 | |
| seo_title / seo_description | varchar | |
| view_count | bigint NOT NULL DEFAULT 0 | |
| published_at | timestamptz NULL | |
| created_at / updated_at / created_by / updated_by | | |
| deleted_at | timestamptz NULL | |

索引：`UNIQUE(slug) WHERE deleted_at IS NULL`、`(status, product_line_id, sort_order)`、`(is_featured, sort_order) WHERE status=1`

> **CHECK 约束**：`lab_stage IS NULL OR lifecycle = 2` —— 数据库层保证 Labs 状态不会被误挂到正式产品上。

**product_features**（§9-3 核心功能 4–8 条）：`id uuid`、`product_id`、`title varchar(80)`、`description varchar(300)`、`icon varchar(40)`、`sort_order`

**product_screenshots**（§9-4）：`id uuid`、`product_id`、`media_type smallint`（0=图 1=GIF 2=视频）、`url text`、`thumbnail_url`、`caption varchar(200)`、`width/height smallint`、`sort_order`

**product_faqs**（§9-10）：`id uuid`、`product_id uuid NULL`（NULL = 全站通用 FAQ）、`question varchar(200)`、`answer_md text`、`sort_order`

**product_versions**（§9-9 更新日志、§20.2 发布规范）

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| product_id | uuid FK | |
| version | varchar(32) NOT NULL | 语义化版本，如 `1.2.0` |
| version_sort | varchar(64) NOT NULL | 可排序规范化串（补零），解决 `1.10.0 > 1.9.0` |
| channel | smallint NOT NULL DEFAULT 0 | 0=stable 1=beta 2=alpha |
| release_notes_md | text NOT NULL | 新增/优化/修复 |
| breaking_change_note | text NULL | §20.2 迁移与回退说明 |
| min_os_requirement | varchar(200) NULL | 兼容性说明 |
| released_at | timestamptz NOT NULL | |
| is_latest | bool NOT NULL DEFAULT false | 每 (product_id, channel) 至多一条 true |
| is_published | bool NOT NULL DEFAULT false | |
| created_at / created_by | | |

索引：`UNIQUE(product_id, version, channel)`、`UNIQUE(product_id, channel) WHERE is_latest`、`(product_id, version_sort DESC)`

**product_assets**（下载文件）

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| product_version_id | uuid FK | |
| product_id | uuid FK | 反范式，便于按产品聚合 |
| platform | smallint NOT NULL | 0=Windows 1=Android 2=macOS 3=Linux 4=ChromeExt |
| arch | varchar(16) NOT NULL DEFAULT 'x64' | x64 / arm64 / universal |
| package_kind | smallint NOT NULL | 0=安装包 1=便携版 2=APK 3=插件包 |
| file_name | varchar(200) NOT NULL | 对外下载文件名 |
| file_size_bytes | bigint NOT NULL | |
| sha256 | char(64) NOT NULL | §16 哈希校验；由服务端计算，不信任前端 |
| signature_note | varchar(200) NULL | 代码签名说明 |
| storage_kind | smallint NOT NULL DEFAULT 0 | 0=local 1=oss 2=external |
| storage_path | text NULL | local：相对 `shared/downloads` 的路径 |
| external_url | text NULL | external/oss 时使用 |
| requires_auth | bool NOT NULL DEFAULT false | 需登录才能下载 |
| download_count | bigint NOT NULL DEFAULT 0 | |
| is_active | bool NOT NULL DEFAULT true | |
| created_at / created_by | | |

CHECK：`(storage_kind = 0 AND storage_path IS NOT NULL) OR (storage_kind <> 0 AND external_url IS NOT NULL)`

**product_downloads**（下载日志）：`id bigserial PK`、`product_asset_id uuid`、`product_id uuid`、`user_id uuid NULL`、`ip inet`、`user_agent varchar(400)`、`referer text NULL`、`country char(2) NULL`、`created_at`。索引 `(product_id, created_at DESC)`、`(created_at)`。**V1 起按月分区**。

#### schema `content`

**pages**（法务/关于等）：`id uuid`、`slug varchar(60)` UNIQUE（`privacy`/`terms`/`about`）、`title varchar(120)`、`body_md text`、`seo_description`、`is_published bool`、`published_at`、`updated_at`、`updated_by`

**announcements**：`id uuid`、`title varchar(160)`、`body_md`、`level smallint`（0=info 1=warn 2=critical）、`starts_at`、`ends_at`、`is_active`、`created_at`

**categories**（V1 文章用）：`id`、`slug`、`name`、`sort_order`

**articles**（V1）：`id`、`slug` UNIQUE、`title`、`summary`、`body_md`、`cover_url`、`category_id`、`status`、`published_at`、`view_count`、`seo_*`

#### schema `ops`

**feedback**：`id uuid`、`user_id uuid NULL`、`product_id uuid NULL`、`type smallint`（0=Bug 1=建议 2=咨询 3=其他）、`contact_email citext`、`subject varchar(160)`、`content text`、`page_url text NULL`、`user_agent`、`ip inet`、`status smallint`（0=待处理 1=处理中 2=已解决 3=已关闭）、`admin_note text NULL`、`handled_by uuid NULL`、`handled_at`、`created_at`

**audit_logs**：`id bigserial`、`actor_user_id uuid NULL`、`actor_email citext NULL`、`action varchar(64)`（如 `product.publish`）、`target_type varchar(40)`、`target_id varchar(64)`、`changes jsonb NULL`（前后差异）、`ip inet`、`created_at`。索引 `(actor_user_id, created_at DESC)`、`(target_type, target_id)`

**site_settings**：`key varchar(64)` PK、`value jsonb NOT NULL`、`is_public bool NOT NULL DEFAULT false`、`description`、`updated_at`、`updated_by`
> 初始键：`site.title`、`site.description`、`site.icp_number`、`site.contact_email`、`nav.primary`、`footer.links`、`home.hero`

**analytics_events**（V1）：`id bigserial`、`event varchar(48)`、`session_id`、`user_id NULL`、`props jsonb`、`created_at`

### 6.4 后续阶段表结构（本期只定形，不建表）

- **`commerce`（V1.5）**：`orders`、`order_items`、`payments`、`refunds`
- **`entitlement`（V1.5）**：`membership_plans`、`memberships`、`licenses`、`license_devices`、`quota_types`、`usage_quotas`、`usage_records`
- **`learn`（V1）**：`learning_modules`、`learning_lessons`、`learning_experiments`、`learning_progress`、`quiz_questions`、`quiz_records`、`learning_bookmarks`
- **`tools`（V1）**：`mortgage_plans`、`prepayment_scenarios`、`saved_reports`
- **`fresh_parents`（V2）**：`questions`、`exams`、`exam_records`、`wrong_questions`、`weekly_tasks`
- **`subtitle`（V2）**：`subtitle_tasks`、`subtitle_files`、`subtitle_segments`

---

## 7. 部署方案（Docker Compose + Nginx）

### 7.1 网络与文件布局

```bash
docker network create --driver bridge onenova-net
```
所有 compose 文件以 `external: true` 加入该网络。PostgreSQL **不映射任何宿主端口**（蓝图 §16）。

### 7.2 构建策略（关键决策）

⚠ **绝对不在生产服务器上执行 `docker build`。**

理由：Next.js 生产构建峰值内存 1.5–2.5 GB，.NET `publish` 也在 GB 级；在 1.6 GB 机器上必然 OOM，且会拖垮线上服务。

**流程**：

```
Windows 开发机 / GitHub Actions
   └─ docker build --platform linux/amd64
        ├─ ghcr.io/<owner>/onenovalab-web:<version>
        └─ ghcr.io/<owner>/onenovalab-api:<version>
              │  docker push
              ▼
        GHCR (私有仓库)
              │  服务器 docker login + pull
              ▼
        Ubuntu 22.04 生产服务器  →  deploy.sh 滚动替换
```

**Windows 开发者注意**：
- Git 必须配 `core.autocrlf=input`，仓库根加 `.gitattributes`：`*.sh text eol=lf`。CRLF 会让 shell 脚本和容器 entrypoint 直接失败。
- Docker Desktop 需启用 WSL2 后端；构建产物明确指定 `--platform linux/amd64`。

### 7.3 Compose 文件（骨架，非最终代码）

**`infrastructure/compose.yml`**

```yaml
name: onenova-infra
services:
  postgres:
    image: postgres:17-alpine
    container_name: onenova-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      TZ: UTC
      POSTGRES_INITDB_ARGS: "--encoding=UTF8 --locale=C"
    command: >
      postgres
        -c shared_buffers=96MB
        -c effective_cache_size=384MB
        -c work_mem=4MB
        -c maintenance_work_mem=48MB
        -c max_connections=40
        -c wal_compression=on
        -c log_min_duration_statement=500
    volumes:
      - /opt/onenovalab/infrastructure/postgres/data:/var/lib/postgresql/data
    networks: [onenova-net]
    # 不暴露端口：仅内网访问
    deploy:
      resources:
        limits: { memory: 192M }
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 20s
      timeout: 5s
      retries: 5
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "3" }

networks:
  onenova-net:
    external: true
```

**`apps/api/compose.yml`**

```yaml
name: onenova-api
services:
  api:
    image: ghcr.io/${GHCR_OWNER}/onenovalab-api:${API_VERSION}
    container_name: onenova-api
    restart: unless-stopped
    env_file: [.env]
    environment:
      ASPNETCORE_URLS: http://+:8080
      ASPNETCORE_ENVIRONMENT: Production
      DOTNET_gcServer: "0"
      DOTNET_GCHeapHardLimit: "C000000"       # 192 MB
      DOTNET_TieredPGO: "1"
      TZ: UTC
    volumes:
      - /opt/onenovalab/shared/downloads:/srv/downloads
      - /opt/onenovalab/shared/uploads:/srv/uploads
      - /opt/onenovalab/shared/logs/api:/app/logs
    networks: [onenova-net]
    depends_on:
      postgres: { condition: service_healthy }
    deploy:
      resources:
        limits: { memory: 300M }
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:8080/health"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 40s
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "3" }

networks:
  onenova-net: { external: true }
```

**`apps/web/compose.yml`**

```yaml
name: onenova-web
services:
  web:
    image: ghcr.io/${GHCR_OWNER}/onenovalab-web:${WEB_VERSION}
    container_name: onenova-web
    restart: unless-stopped
    env_file: [.env]
    environment:
      NODE_ENV: production
      PORT: "3000"
      HOSTNAME: "0.0.0.0"
      NODE_OPTIONS: "--max-old-space-size=256"
      INTERNAL_API_BASE_URL: http://onenova-api:8080
      NEXT_PUBLIC_API_BASE_URL: https://api.onenovalab.com
      NEXT_PUBLIC_SITE_URL: https://onenovalab.com
      TZ: Asia/Shanghai
    volumes:
      - onenova-next-cache:/app/.next/cache     # ISR 产物持久化
    networks: [onenova-net]
    deploy:
      resources:
        limits: { memory: 300M }
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 30s
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "3" }

volumes:
  onenova-next-cache:
networks:
  onenova-net: { external: true }
```

**`gateway/compose.yml`**

```yaml
name: onenova-gateway
services:
  nginx:
    image: nginx:1.27-alpine
    container_name: onenova-nginx
    restart: unless-stopped
    ports: ["80:80", "443:443"]
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/conf.d:/etc/nginx/conf.d:ro
      - ./nginx/snippets:/etc/nginx/snippets:ro
      - ./nginx/ssl:/etc/letsencrypt:ro
      - /opt/onenovalab/shared/downloads:/srv/downloads:ro
      - /opt/onenovalab/shared/uploads:/srv/uploads:ro
      - ./logs:/var/log/nginx
      - certbot-webroot:/var/www/certbot:ro
    networks: [onenova-net]
    deploy:
      resources: { limits: { memory: 32M } }

  certbot:
    image: certbot/certbot:latest
    container_name: onenova-certbot
    volumes:
      - ./nginx/ssl:/etc/letsencrypt
      - certbot-webroot:/var/www/certbot
    entrypoint: >
      sh -c "trap exit TERM;
             while :; do certbot renew --webroot -w /var/www/certbot --quiet;
             sleep 12h & wait $${!}; done"

volumes:
  certbot-webroot:
networks:
  onenova-net: { external: true }
```

### 7.4 Nginx 配置要点

**主配置**：`worker_processes 2; worker_connections 1024;`、`gzip on`（含 `application/json`、`text/css`、`application/javascript`、`image/svg+xml`）、`server_tokens off`、`client_max_body_size 64m`（仅上传路由放宽，其余 `2m`）。

**限流区**：
```nginx
limit_req_zone $binary_remote_addr zone=auth:10m   rate=10r/m;
limit_req_zone $binary_remote_addr zone=api:10m    rate=120r/m;
limit_req_zone $binary_remote_addr zone=dl:10m     rate=60r/m;
limit_conn_zone $binary_remote_addr zone=conn:10m;
```

**`snippets/security-headers.conf`**（蓝图 §16）：
```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options    "nosniff" always;
add_header X-Frame-Options           "SAMEORIGIN" always;
add_header Referrer-Policy           "strict-origin-when-cross-origin" always;
add_header Permissions-Policy        "camera=(), microphone=(), geolocation=()" always;
add_header Content-Security-Policy   "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https://api.onenovalab.com; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" always;
```

**站点块清单**：

| server_name | MVP 状态 | 行为 |
|---|---|---|
| `onenovalab.com` | ✅ | → `web:3000`（保留 Host） |
| `www.onenovalab.com` | ✅ | 301 → 裸域名 |
| `api.onenovalab.com` | ✅ | → `api:8080`，含限流与下载内部位置 |
| `admin.onenovalab.com` | ✅ | → `web:3000`，可选 IP 白名单 |
| `learn.onenovalab.com` | ✅ | → `web:3000`（占位页） |
| `labs.onenovalab.com` | ✅ | → `web:3000`（占位页） |
| `download.onenovalab.com` | 预留 | 503 维护页 |
| `mortgage.` `parent.` `creator.` `subtitle.` `account.` | 预留 | 证书就绪，503 维护页 |

**关键：受保护下载（`X-Accel-Redirect`）**

```nginx
# api.onenovalab.com 内
location /v1/ {
    limit_req zone=api burst=40 nodelay;
    proxy_pass http://onenova-api:8080;
    include snippets/proxy.conf;
}

location /internal-downloads/ {
    internal;                      # 外部无法直接访问
    alias /srv/downloads/;
    add_header X-Content-Type-Options "nosniff" always;
}
```

流程：浏览器 → `GET /v1/downloads/assets/{id}` → API 校验权限、写日志、递增计数 → 返回 `X-Accel-Redirect: /internal-downloads/<path>` + `Content-Disposition` → **Nginx 负责传输字节**。API 进程不搬运大文件，300 MB 内存限额下不会被 100 MB 安装包压垮。

**静态资源缓存**：
```nginx
location /_next/static/ {
    proxy_pass http://onenova-web:3000;
    proxy_cache_valid 200 365d;
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

### 7.5 HTTPS 方案（二选一，需你确认）

| 方案 | 优点 | 前置条件 |
|---|---|---|
| **A. DNS-01 通配符** `*.onenovalab.com` + `onenovalab.com` | 一张证书覆盖全部现有与未来子域名；新增子域名零证书操作 | 需要 DNS 服务商 API 凭据（阿里云 AccessKey / Cloudflare Token） |
| **B. HTTP-01 多 SAN** | 无需 API 凭据 | 每次新增子域名都要重签；域名必须已解析且 80 端口可达 |

**推荐 A**，因为蓝图规划了 12 个子域名且会持续增加。

### 7.6 部署脚本职责

| 脚本 | 职责 |
|---|---|
| `bootstrap-server.sh` | 一次性：创建目录树、Swap 2 GB、`vm.swappiness=10`、UFW（仅 22/80/443）、Docker 安装、`onenova-net`、fail2ban、时区 |
| `deploy.sh <app> <version>` | `docker pull` → 运行 migration bundle（仅 api）→ 起新容器 → 健康检查 → 失败自动回滚上一版本 → 清理悬空镜像 |
| `backup.sh` | `pg_dump -Fc` → gzip → `shared/backups`，保留 14 日 + 8 周；同时备份 `.env` 与 nginx 配置（加密）；可选上传对象存储 |
| `restore.sh <file>` | 恢复到临时库 → 校验表数量与关键行数 → 提示后切换。**MVP 上线前必须实跑一次**（蓝图 §16） |
| `health-check.sh` | 每 5 分钟 cron：容器状态、`/health/ready`、磁盘 >80% 告警、内存/Swap、证书剩余天数 <20 告警 |

---

## 8. API 契约

### 8.1 通用约定

| 项 | 约定 |
|---|---|
| Base URL | `https://api.onenovalab.com` |
| 版本 | 路径版本 `/v1/`，破坏性变更才升 `/v2/` |
| 内容类型 | `application/json; charset=utf-8`，错误用 `application/problem+json` |
| 命名 | JSON 字段 `camelCase`（数据库 `snake_case`，映射层转换） |
| 时间 | ISO 8601 UTC，如 `2026-07-26T08:30:00Z` |
| 分页 | `?page=1&pageSize=20`（`pageSize` ≤ 100） |
| 排序 | `?sort=-releasedAt,name`（`-` 为降序） |
| 幂等 | 写操作可带 `Idempotency-Key` 头（V1.5 支付必需） |
| 追踪 | 响应头 `X-Trace-Id`，与日志 `traceId` 一致 |
| 状态变更防护 | 非 GET 请求必须带 `X-Requested-With: onenova` |

**分页响应包络**
```json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "total": 137,
  "totalPages": 7
}
```
> 单资源响应**不加包络**，直接返回资源对象。

**错误响应（RFC 7807）**
```json
{
  "type": "https://onenovalab.com/errors/validation-failed",
  "title": "请求参数校验失败",
  "status": 400,
  "code": "VALIDATION_FAILED",
  "detail": "email 格式不正确",
  "instance": "/v1/auth/register",
  "traceId": "0HN7...",
  "errors": { "email": ["邮箱格式不正确"] }
}
```

**稳定错误码**（前端按 `code` 分支，不依赖文案）：
`VALIDATION_FAILED` `UNAUTHORIZED` `FORBIDDEN` `NOT_FOUND` `CONFLICT` `RATE_LIMITED` `EMAIL_ALREADY_EXISTS` `INVALID_CREDENTIALS` `ACCOUNT_LOCKED` `EMAIL_NOT_VERIFIED` `TOKEN_EXPIRED` `TOKEN_REUSED` `ASSET_UNAVAILABLE` `INTERNAL_ERROR`

### 8.2 端点清单（MVP）

#### Catalog（公开）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/v1/catalog/product-lines` | 产品线列表 |
| GET | `/v1/catalog/products` | 列表。参数：`line` `platform` `pricing` `featured` `q` `sort` `page` `pageSize` |
| GET | `/v1/catalog/products/{slug}` | 详情（含 features / screenshots / faqs / latestVersion） |
| GET | `/v1/catalog/products/{slug}/versions` | 版本列表。参数：`channel` `page` |
| GET | `/v1/catalog/products/{slug}/versions/latest` | 最新版（含资产列表） |

#### Downloads（公开 / 条件鉴权）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/v1/downloads` | 全站下载索引，按平台分组 |
| GET | `/v1/downloads/products/{slug}` | 单产品全部可下载资产（含 SHA256） |
| GET | `/v1/downloads/assets/{assetId}` | **执行下载**：校验 → 记录 → `X-Accel-Redirect` 或 302 到外链 |

#### Content（公开）

| 方法 | 路径 |
|---|---|
| GET | `/v1/content/pages/{slug}` |
| GET | `/v1/content/announcements/active` |
| GET | `/v1/content/articles`（V1） |
| GET | `/v1/content/articles/{slug}`（V1） |

#### Feedback（公开）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/v1/feedback` | 限流 5 次/小时/IP；含蜜罐字段反垃圾 |

#### Site（公开）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/v1/site/settings` | 仅返回 `is_public = true` 的键 |

#### Auth

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/v1/auth/register` | 创建用户 → 发验证邮件 |
| POST | `/v1/auth/login` | 设置 `on_at` / `on_rt` Cookie |
| POST | `/v1/auth/refresh` | 轮转 refresh token |
| POST | `/v1/auth/logout` | 作废当前 refresh |
| POST | `/v1/auth/logout-all` | 作废该用户全部会话 |
| POST | `/v1/auth/email/verify` | body: `{ token }` |
| POST | `/v1/auth/email/resend` | 限流 |
| POST | `/v1/auth/password/forgot` | **恒返回 200**（不泄露邮箱是否存在） |
| POST | `/v1/auth/password/reset` | body: `{ token, newPassword }` |

#### Me（需登录）

| 方法 | 路径 |
|---|---|
| GET | `/v1/me` |
| PATCH | `/v1/me` |
| POST | `/v1/me/password` |
| GET | `/v1/me/downloads` |
| GET | `/v1/me/feedback` |
| GET | `/v1/me/sessions` / DELETE `/v1/me/sessions/{id}` |

#### Admin（`Policies.Admin`，全部写操作自动记 `audit_logs`）

| 方法 | 路径 |
|---|---|
| GET | `/v1/admin/dashboard` |
| GET POST | `/v1/admin/products` |
| GET PATCH DELETE | `/v1/admin/products/{id}` |
| POST | `/v1/admin/products/{id}/publish` \| `/unpublish` \| `/archive` |
| PUT | `/v1/admin/products/{id}/features` \| `/screenshots` \| `/faqs`（整体替换，含 sortOrder） |
| GET POST | `/v1/admin/products/{id}/versions` |
| PATCH DELETE | `/v1/admin/versions/{id}` |
| POST | `/v1/admin/versions/{id}/publish` \| `/set-latest` |
| GET POST | `/v1/admin/versions/{id}/assets` |
| PATCH DELETE | `/v1/admin/assets/{id}` |
| POST | `/v1/admin/assets/{id}/verify-hash` | 重新计算磁盘文件 SHA256 并比对 |
| POST | `/v1/admin/uploads/image` | 截图/封面，≤ 8 MB |
| POST | `/v1/admin/uploads/package` | 安装包，**≤ 50 MB**；超出走 scp + 登记（见下） |
| POST | `/v1/admin/assets/register-local` | 登记已通过 scp 放入 `shared/downloads` 的大文件 |
| GET PUT | `/v1/admin/content/pages/{slug}` |
| GET POST PATCH | `/v1/admin/content/announcements` |
| GET PATCH | `/v1/admin/feedback` / `{id}` |
| GET | `/v1/admin/audit-logs` |
| GET PUT | `/v1/admin/settings` |
| GET POST PATCH | `/v1/admin/users`（列表 / 禁用 / 授角色） |

> ⚠ 大安装包上传限制是小内存服务器的现实妥协。`register-local` 让流程仍然闭环：`scp` 上传 → 后台点"登记" → 服务端计算 SHA256 并落库。内存升级或接入 OSS 后取消此限制。

#### 系统

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 存活探针（不查库） |
| GET | `/health/ready` | 就绪探针（查库 + 磁盘） |
| GET | `/openapi/v1.json` | OpenAPI 3.1 |

### 8.3 关键响应示例

**`GET /v1/catalog/products/mortgage-planner`**

```json
{
  "id": "01924f8c-...",
  "slug": "mortgage-planner",
  "name": "MortgagePlanner",
  "tagline": "房贷、提前还款与购房成本规划",
  "productLine": { "code": "mobile", "nameZh": "移动应用" },
  "platforms": ["android", "web"],
  "pricingModel": "freemium",
  "pricingNote": "基础功能免费，高级模拟与报告导出为付费",
  "lifecycle": "product",
  "labStage": null,
  "iconUrl": "https://onenovalab.com/uploads/icons/mortgage-planner.png",
  "coverUrl": "...",
  "onlineUrl": "https://mortgage.onenovalab.com",
  "painPointMd": "...",
  "descriptionMd": "...",
  "scenarioMd": "...",
  "privacyNoteMd": "所有计算在本地完成，不上传贷款数据。",
  "features": [
    { "title": "等额本息/本金对比", "description": "...", "icon": "calculator", "sortOrder": 1 }
  ],
  "screenshots": [
    { "mediaType": "image", "url": "...", "caption": "还款计划表", "width": 1280, "height": 720 }
  ],
  "faqs": [{ "question": "计算结果准确吗？", "answerMd": "..." }],
  "latestVersion": {
    "version": "1.4.2",
    "channel": "stable",
    "releasedAt": "2026-06-18T00:00:00Z",
    "releaseNotesMd": "### 新增\n- ...",
    "assets": [
      {
        "id": "01924f9a-...",
        "platform": "android",
        "arch": "universal",
        "packageKind": "apk",
        "fileName": "MortgagePlanner-1.4.2.apk",
        "fileSizeBytes": 24117248,
        "sha256": "9f2c...e41b",
        "requiresAuth": false,
        "downloadUrl": "https://api.onenovalab.com/v1/downloads/assets/01924f9a-..."
      }
    ]
  },
  "seo": { "title": "MortgagePlanner - 房贷规划工具 | OneNova Lab", "description": "..." },
  "publishedAt": "2026-05-01T00:00:00Z"
}
```

**`POST /v1/auth/login`**

请求 `{ "email": "a@b.com", "password": "...", "rememberMe": true }`
响应 `200`，`Set-Cookie: on_at=...; on_rt=...`，body：
```json
{
  "user": { "id": "...", "email": "a@b.com", "displayName": "Jingyu",
            "roles": ["user"], "emailVerified": true },
  "accessTokenExpiresAt": "2026-07-26T09:00:00Z"
}
```

---

## 9. 开发阶段与任务顺序

### 9.1 里程碑总览

| 里程碑 | 名称 | 交付判据 | 预估工作量（单人） |
|---|---|---|---|
| **M0** | 地基 | 仓库、CI、服务器、HTTPS、`Hello OneNova` 可公网访问 | 3–5 天 |
| **M1** | 后端产品域 | Catalog + Downloads + Content API 通过集成测试 | 5–7 天 |
| **M2** | 账号与后台 API | Auth + Me + Admin API 完成，审计日志生效 | 5–7 天 |
| **M3** | 主站前端 | 全部公开页面 + 设计系统 + SEO + 无障碍验收 | 8–12 天 |
| **M4** | 管理后台前端 | 产品/版本/文件/内容/反馈全流程可操作 | 6–9 天 |
| **M5** | 上线加固 | 备份恢复实跑、监控、限流压测、安全自查、真实数据录入 | 3–5 天 |
| — | **🚀 MVP 上线** | | **累计约 30–45 天** |
| **V1-A** | MortgagePlanner Web | mortgage 子域名验证子域架构 | 8–12 天 |
| **V1-B** | OneNova Learn（PID + FRA） | learn 子域名 + 互动组件 + 进度保存 | 12–18 天 |
| **V1.5** | 商业化闭环 | 订单/支付/会员/授权/额度 | 待支付方案确定后评估 |

### 9.2 任务分解与依赖

#### M0 · 地基（必须最先，全部后续任务依赖）

| # | 任务 | 依赖 | 产出 |
|---|---|---|---|
| T0.1 | 创建 `onenovalab-platform` 仓库、pnpm workspace、`.editorconfig`、`.gitattributes`（LF）、`.gitignore` | — | 仓库骨架 |
| T0.2 | 写 `docs/product-registry.md`（附录 A 全量迁入 + slug 映射） | 你确认 §3.2 | 命名真源 |
| T0.3 | ADR-0001/0002/0003（单 Next 应用 / 无 Redis / 站外构建） | — | 决策留档 |
| T0.4 | 后端解决方案骨架 + `/health` | T0.1 | 可运行 API |
| T0.5 | 前端骨架 + Tailwind + 设计令牌 + `middleware.ts` Host 路由 | T0.1 | 可运行 Web |
| T0.6 | 两个 Dockerfile（多阶段、standalone、非 root 用户） | T0.4/T0.5 | 可构建镜像 |
| T0.7 | GitHub Actions：lint → test → build → push GHCR | T0.6 | CI 绿灯 |
| T0.8 | `bootstrap-server.sh` 并在服务器执行（Swap/UFW/Docker/网络/目录树） | — | 服务器就绪 |
| T0.9 | DNS 解析全部子域名 | 你操作 | 解析生效 |
| T0.10 | 申请证书（方案 A 或 B）+ Nginx 全站点块 | T0.8/T0.9 | HTTPS 生效 |
| T0.11 | 部署 postgres + api + web，`deploy.sh` 跑通一次 | T0.7/T0.10 | 首次上线 |
| T0.12 | `backup.sh` + `restore.sh` + cron | T0.11 | 备份链路 |

> **M0 完成标志**：`https://onenovalab.com` 返回一个品牌化的 "Coming Soon" 页，`https://api.onenovalab.com/health` 返回 200，`admin`/`learn`/`labs` 子域名证书均有效。

#### M1 · 后端产品域

| # | 任务 | 依赖 |
|---|---|---|
| T1.1 | `AppDbContext` + schema 划分 + 命名约定（snake_case 自动转换） | T0.4 |
| T1.2 | Identity 实体 + 首个 Migration + 种子（角色、管理员） | T1.1 |
| T1.3 | Catalog 实体（8 张表）+ Migration | T1.1 |
| T1.4 | Content + Ops 实体 + Migration | T1.1 |
| T1.5 | Catalog 只读端点（5 个）+ DTO + 映射 | T1.3 |
| T1.6 | Downloads 端点 + `X-Accel-Redirect` + 日志/计数 | T1.3 |
| T1.7 | Content + Feedback + Site 端点 | T1.4 |
| T1.8 | 全局异常 → ProblemDetails、Serilog、限流、CORS | T0.4 |
| T1.9 | Testcontainers 集成测试覆盖 T1.5–T1.7 | T1.5–1.7 |
| T1.10 | OpenAPI 输出 + `packages/shared-types` 生成脚本 | T1.5–1.7 |
| T1.11 | 种子数据：录入 3 个真实产品用于打通链路 | T1.3 |

#### M2 · 账号与后台 API

| # | 任务 | 依赖 |
|---|---|---|
| T2.1 | 密码哈希、JWT 签发、Refresh 轮转与复用检测 | T1.2 |
| T2.2 | Auth 端点全套 + 邮件发送抽象（先 SMTP，可切服务商） | T2.1, Q-08 |
| T2.3 | Me 端点 | T2.1 |
| T2.4 | 授权策略 + 审计日志中间件（自动记录写操作） | T2.1, T1.4 |
| T2.5 | Admin Catalog CRUD（产品/版本/资产/内容项） | T2.4, T1.3 |
| T2.6 | 上传服务 + `register-local` + SHA256 计算 | T2.5 |
| T2.7 | Admin Content / Feedback / Settings / Users / AuditLogs | T2.4 |
| T2.8 | ISR 失效回调（API → Web `/api/revalidate`） | T2.5 |
| T2.9 | 安全测试：越权、限流、令牌复用、CSRF | T2.1–2.7 |

#### M3 · 主站前端

| # | 任务 | 依赖 |
|---|---|---|
| T3.1 | 设计令牌落地（色彩/字体/间距/圆角/阴影/暗色模式） | Q-10 |
| T3.2 | `packages/ui` 基础件（Button/Input/Card/Badge/Tabs/Dialog/Toast），键盘与焦点可见 | T3.1 |
| T3.3 | SiteHeader / SiteFooter / 移动端导航 | T3.2 |
| T3.4 | API 客户端（server + browser 双通道）+ 错误边界 | T1.10 |
| T3.5 | 首页 | T3.3/T3.4 |
| T3.6 | 产品中心（筛选 + 搜索 + 空状态） | T3.4 |
| T3.7 | 产品详情（§9 十板块完整实现） | T3.4 |
| T3.8 | 下载中心 + 单产品下载页（哈希复制、平台识别） | T3.4 |
| T3.9 | 关于 / 联系反馈 / 法务页 | T3.4 |
| T3.10 | Learn 与 Labs 占位页（Labs 说明 6 级状态与准入，**无产品数据**） | T3.3 |
| T3.11 | 账号页（登录/注册/找回/验证/个人中心基础版） | T2.2/T2.3 |
| T3.12 | SEO：metadata、OG、JSON-LD `SoftwareApplication`、sitemap（分 host）、robots | T3.5–3.9 |
| T3.13 | 无障碍与响应式验收（对比度 ≥4.5:1、键盘全流程、Lighthouse ≥95） | T3.5–3.11 |
| T3.14 | 性能：图片 `next/image`、字体自托管 `font-display: swap`、首页 JS < 120 KB | T3.5–3.11 |

#### M4 · 管理后台前端

| # | 任务 | 依赖 |
|---|---|---|
| T4.1 | AdminShell（侧栏、面包屑、会话守卫） | T2.4 |
| T4.2 | 仪表盘 | T2.7 |
| T4.3 | 产品列表 + 编辑（含 Markdown 编辑器 + 实时预览） | T2.5 |
| T4.4 | 功能点 / 截图 / FAQ 编辑（拖拽排序） | T2.5 |
| T4.5 | 版本管理 + 更新日志编辑 | T2.5 |
| T4.6 | 下载文件管理（上传、登记、哈希校验、启停） | T2.6 |
| T4.7 | 内容 / 公告 / 站点设置 | T2.7 |
| T4.8 | 反馈处理 + 审计日志查看 | T2.7 |
| T4.9 | 危险操作二次确认 + 操作反馈（Toast） | T4.3–4.8 |

#### M5 · 上线加固

| # | 任务 |
|---|---|
| T5.1 | **实跑一次完整备份 → 恢复演练并记录 runbook** |
| T5.2 | 外部 Uptime 监控 + 磁盘/内存/证书告警 |
| T5.3 | 压测（内存不超限、无 OOM、P95 < 400 ms） |
| T5.4 | 安全自查（对照蓝图 §16 逐条打勾） |
| T5.5 | 录入全部 23 个正式产品的真实内容与安装包 |
| T5.6 | 法务页定稿（隐私政策、用户协议）+ ICP 备案号页脚 |
| T5.7 | 404/500 页、favicon、OG 图、PWA manifest |
| T5.8 | 发版 `v1.0.0`，打 tag，写发布说明 |

### 9.3 我建议的第一步

确认 §12 问题后，立即执行 **T0.1 → T0.5**（仓库骨架 + 前后端骨架 + 命名词典落地）。这一步产出的是所有后续代码的"模具"，一旦定型，后面几个月的一致性就有保障了。

---

## 10. 设计系统（令牌骨架）

具体色值待你确认（Q-10），先定结构：

```css
:root {
  /* 品牌色 —— 待确认，当前为占位 */
  --on-color-brand-50 … --on-color-brand-950;
  --on-color-accent-*;              /* 辅助色，产品可局部使用但不割裂 */

  /* 中性色（12 阶） */
  --on-color-neutral-0 … --on-color-neutral-1000;

  /* 语义色 */
  --on-color-success / --on-color-warning / --on-color-danger / --on-color-info;

  /* 排版 */
  --on-font-sans: "Inter", "Noto Sans SC", system-ui, sans-serif;
  --on-font-mono: "JetBrains Mono", ui-monospace, monospace;
  --on-text-xs … --on-text-5xl;     /* 1.25 模数 */

  /* 间距（4px 基准）*/
  --on-space-1 … --on-space-24;

  /* 圆角 —— §15「圆角方形」*/
  --on-radius-sm: 6px; --on-radius-md: 10px; --on-radius-lg: 16px; --on-radius-xl: 24px;

  /* 阴影 —— 克制，最多 3 级 */
  --on-shadow-sm / --on-shadow-md / --on-shadow-lg;

  /* 断点 */
  --on-bp-sm: 640px; --on-bp-md: 768px; --on-bp-lg: 1024px; --on-bp-xl: 1280px;
}
```

**规范**：
- 支持亮/暗双主题（`prefers-color-scheme` + 手动切换），令牌通过 `data-theme` 覆写
- 所有正文对比度 ≥ 4.5:1，大字号 ≥ 3:1（蓝图 §15 可访问性）
- 字体自托管，不引外部 CDN（与 CSP `default-src 'self'` 一致，也避免大陆访问慢）
- 产品图标统一 512×512 PNG + SVG，圆角方形，统一留白

---

## 11. 风险登记

| 风险 | 影响 | 缓解 |
|---|---|---|
| **1.6 GB 内存不足** | OOM、服务中断 | 内存限额 + Swap 2 GB + 单 Next 进程 + 不部署 Redis + ISR 静态化；**V1.5 前升到 4 GB** |
| **40 GB 磁盘被安装包吃满** | 数据库写失败 | downloads 上限 12 GB + 80% 告警 + 日志轮转 + 镜像清理；超限迁 OSS |
| 在服务器构建导致宕机 | 线上不可用 | 硬性禁止；只 `docker pull` |
| Windows CRLF 破坏容器脚本 | 部署失败且难排查 | `.gitattributes` 强制 LF + CI 校验 |
| 大陆访问 / 备案问题 | 域名被墙或站点被停 | **需确认 Q-06**；未备案则服务器放境外或先不开 80/443 |
| 单人开发，知识只在脑中 | 中断即失忆 | ADR + runbook + 本文档 + 完整命名词典（也是我的长期上下文） |
| 产品名/slug 后期变更 | SEO 与外链失效 | slug 建后不改；必须改则建 `slug_redirects` 表做 301 |
| 备份从未验证 | 灾难时无法恢复 | T5.1 上线前实跑，之后每季度一次 |
| 邮件进垃圾箱 | 用户无法验证注册 | 配 SPF/DKIM/DMARC，用专业发信服务 |
| 蓝图内部冲突（U-08 等）被我自行猜测 | 返工 | 全部列入 §12 请你裁决 |

---

## 12. 需要你确认的问题

### 🔴 阻塞级（不确认无法开始编码）

| # | 问题 | 我的建议 |
|---|---|---|
| **Q-01** | **MVP 是否包含公开注册登录 + 个人中心基础版？**（蓝图 §17 与 §18.1 冲突） | **包含**。数据模型无论如何都要建，晚做要回填数据 |
| **Q-02** | **服务器在中国大陆还是境外？onenovalab.com 是否已完成 ICP 备案？** | 影响是否能开放 80/443、CDN 选择、支付渠道、发信服务。**这是最关键的一条** |
| **Q-03** | **接受"MVP 用单个 Next.js 应用承载 portal/admin/learn/labs"吗？**（⚠ 偏离蓝图 §13.1） | 接受。1.6 GB 跑不了 5 个 Node 进程；目录按可拆分组织 |
| **Q-04** | **镜像构建走 GitHub Actions + GHCR，还是 Windows 本机构建推送？仓库私有还是公开？** | GitHub Actions + **私有** GHCR。本机构建作为应急路径 |
| **Q-05** | **HTTPS 用 DNS-01 通配符（需 DNS API 凭据）还是 HTTP-01 多 SAN？** | DNS-01 通配符；子域名会持续增加 |
| **Q-06** | **邮件服务商**（注册验证、密码重置）：阿里云邮件推送 / 腾讯云 SES / Resend / 自建 SMTP？ | 大陆用阿里云邮件推送，境外用 Resend。**若暂不确定，Q-01 退化为仅管理员登录** |
| **Q-07** | **产品 slug 逐条确认**（§3.2 表），特别是 `SubView` → `subview` vs `sub-view`，`Idea2Video` → `idea2video` vs `idea-2-video` | 我倾向 `subview`、`idea2video` |

### 🟡 影响 M0–M3 排期

| # | 问题 |
|---|---|
| **Q-08** | 品牌 Logo、主色、字体是否已有？有设计稿吗？没有的话我先用一套克制的中性方案，你后续替换令牌即可 |
| **Q-09** | 账号入口是 `onenovalab.com/account` 还是 `account.onenovalab.com`？（蓝图 §7 与 §8 不一致）— 我建议 MVP 用主站路径，减少一套证书与跨域配置 |
| **Q-10** | 首批要上线的产品有几个？现有安装包**总体积**多少？是否有单个 >50 MB 的？（决定上传方案和磁盘配额） |
| **Q-11** | Android APK 是否上架应用商店？下载中心是否需要托管 APK？（涉及分发合规） |
| **Q-12** | 每个产品的**截图/演示素材**是否已有？没有的话产品详情页会比较空 |
| **Q-13** | 主站语言：只做中文，还是中英双语？（蓝图 §18.2 说 V1 不做多语言，但需明确 SEO 面向哪个市场） |

### 🟢 影响 V1 / V1.5，可稍后确认

| # | 问题 |
|---|---|
| **Q-14** | PID / FRA 现有互动 HTML 的**源码在哪**？技术栈是什么（原生 JS？Canvas？用了什么图表库）？能否发我看一下——决定是"移植"还是"重写" |
| **Q-15** | MortgagePlanner 现有 App 的计算逻辑能否复用？（用什么语言写的） |
| **Q-16** | V1.5 支付渠道：支付宝 / 微信支付 / Stripe / Paddle？（涉及主体资质，Paddle 可作 MoR 规避部分合规成本） |
| **Q-17** | 备份是否需要**异地存储**？（同机备份对硬件故障无效）用哪家对象存储？ |
| **Q-18** | 监控是否接受占用 ~60 MB 的 Uptime Kuma，还是用外部免费服务（UptimeRobot）？我建议外部 |
| **Q-19** | 蓝图 §4.1 四个待确认命名关系（U-01～U-05）什么时候能定？在产品录入后台前需要定下来 |
| **Q-20** | StockPilot 的数据源是什么？（合规声明文案需要按数据源写） |

---

## 附录：本方案与蓝图的偏离清单

| # | 蓝图原文 | 本方案 | 理由 | 回退路径 |
|---|---|---|---|---|
| D-01 | §13.1 五个独立 Next.js 应用 | MVP 合并为一个 `apps/web` | 1.6 GB 内存无法承载 | 目录已按可拆分组织；内存升级后按 zone 逐个拆出 |
| D-02 | §11 缓存/队列 Redis | MVP 不部署 | 无刚需，省 64 MB | `infrastructure/redis` 目录已预留 |
| D-03 | §12.1 `apps/portal` | 增加 `apps/web` | 承载合并后的应用 | 拆分后回归蓝图结构 |
| D-04 | §11 对象存储 OSS/TOS | MVP 用本地磁盘 | 减少外部依赖与成本 | `IFileStorage` 抽象已就位，换实现即可 |
| D-05 | — | 后台上传限制 50 MB | 小内存服务器 | 提供 `register-local` 保证流程闭环 |
| D-06 | §16 密码安全哈希 | 选 PBKDF2 而非 Argon2id | Argon2 内存开销在 1.6 GB 机器上有 OOM 风险 | 内存升级后切 Argon2id（哈希串带算法前缀，支持渐进迁移） |

---

**文档结束。等待你对第 12 章问题的确认后，我将本文冻结为 V1.0-Final 并开始 M0。**
