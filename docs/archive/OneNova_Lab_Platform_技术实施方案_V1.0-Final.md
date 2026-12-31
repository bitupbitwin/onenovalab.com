> 历史归档 · 仅供追溯。现行指引见[文档索引](../README.md)。

# OneNova Lab Platform
## Technical Implementation Plan V1.0-Final

## 环境状态速查（2026-07-26 核实）

| 项 | 状态 |
|---|---|
| 品牌 | **OneNova Lab** · 中文 **一新实验室** |
| 正式地址 | `https://onenovalab.com` · `https://www.onenovalab.com` |
| 域名解析 | ✅ **已完成**（火山引擎 TrafficRoute） |
| Nginx | ✅ **已运行**（Docker 容器，80:80 / 443:443） |
| HTTPS | ✅ **已完成** |
| 证书 | ✅ 已签发（ECDSA，到期 2026-10-23 16:25:29 UTC） |
| 证书自动续期 | ❌ **未完成 —— P0** |
| 静态首页 | ✅ 已完成（后续降级为维护页） |
| **ICP 备案** | ✅ **已通过**（沪ICP备2026037572号-1） |
| 正式应用部署 | 🚧 **开发中** |
| 服务器 | 阿里云 ECS · Ubuntu 22.04 · 2 核 / 2 GiB / 40 GB（可用 34 GB）/ **3 Mbps** |

---

| 项目 | 内容 |
|---|---|
| 文档名称 | OneNova Lab Platform 技术实施方案 |
| 版本 | **V1.0-Final（已冻结，rev.2）** |
| 冻结日期 | 2026-07-26 |
| 上游文档 | 《OneNova_Lab_Product_Ecosystem_Blueprint_v1.0.docx》（下称"蓝图"） |
| 前版 | [V1.0-Draft](OneNova_Lab_Platform_技术实施方案_V1.0-Draft.md)（待确认稿，仅作历史留档） |
| 配套真源 | [命名词典](../naming-dictionary.md) · [产品注册表](../product-registry.md) · [ADR](../adr/README.md) |
| 状态 | 已冻结。变更需新增 ADR，并在 §13 变更记录登记 |

---

## 0. 强制约束

1. **产品正式名称不可擅自修改。** 唯一真源是 [产品注册表](../product-registry.md)。数据库 `catalog.products.name` 原样存储 PascalCase 正式名；slug 是独立字段。开发方发现疑似错误只能提出，不得自行更正。
2. **Labs 只做预留入口。** 数据库支持 Labs 状态机，MVP 不写入任何实验产品。临时文件夹（`七张罚单海报`、`testgrokvideo` 等）不是产品。
3. **不一次开发全部产品。** MVP 交付平台底座，**零个在线产品**。在线化按蓝图 §17.1 顺序逐个进行。
4. **命名一致性由 [命名词典](../naming-dictionary.md) 强制约束。** 新增任何实体前先查词典。
5. **不在生产服务器执行前端构建。**（ADR-0003）
6. **开发进度不绑定 ICP 备案。**（ADR-0008）
7. 任何偏离蓝图的决策标注 `⚠ 偏离蓝图`，并有对应 ADR。

---

## 1. 已确认决策记录

2026-07-26 由产品负责人确认，本文据此冻结。

### 1.1 阻塞级决策

| # | 议题 | 结论 | 落地位置 |
|---|---|---|---|
| **D-01** | 公众注册登录 | **MVP 不开放**，只保留管理员登录；完整保留 `users` / `identities` / `roles` / `user_roles`；前台预留入口显示"即将开放"；不依赖邮件；后续开放**不重构数据库** | ADR-0004、§6.3 |
| **D-02** | 服务器与备案 | 阿里云大陆 ECS（2 核 / 2 GiB / 40 GB / **3 Mbps**）；DNS 在火山引擎 TrafficRoute。**域名解析、Nginx、HTTPS、Let's Encrypt 证书、静态首页均已上线**；**ICP 备案已通过（沪ICP备2026037572号-1）** | ADR-0008、§7.5、§7.6 |
| **D-03** | 前端应用数量 | **接受单个 Next.js 应用**，名为 `portal-web`；后台走 `/admin` 路由组；**MVP 用路径而非子域名**；产品成熟后再拆子域名 | ADR-0001、§5.3 |
| **D-04** | 构建方式 | 本地/CI 构建镜像 → **阿里云 ACR** → 服务器只拉取运行；构建与运行时不得混在同一生产容器；过渡期允许服务器一次性构建 | ADR-0003、§7.2 |
| **D-05** | HTTPS 证书 | Let's Encrypt **ECDSA 已签发**（`onenovalab.com` + `www`，到期 2026-10-23）；Nginx 统一处理并强制 HTTP→HTTPS；**当前为手动 DNS-01，自动续期未配置 —— P0 运维任务**；不申请未使用子域名证书 | ADR-0008、§7.5 |
| **D-06** | 邮件服务商 | **MVP 不接入**。定义 `IEmailSender` 抽象，默认 `NullEmailSender`（开发环境写日志）；服务商不得写死在业务逻辑中 | §5.4、§9-T2.2 |
| **D-07** | Slug 规则 | 全小写 kebab-case；不用下划线、不用 PascalCase；数字与单词间加连字符；上线后不改，必须改则保留 301。**`sub-view`、`idea-2-video` 正式确定** | 命名词典 §4、产品注册表 |

### 1.2 一般决策

| # | 议题 | 结论 |
|---|---|---|
| **D-08** | 品牌视觉 | MVP 用文字标识作 Logo；简洁现代科技感轻量；不做复杂动态特效；配色与正式 Logo 后续替换，不阻塞开发 |
| **D-09** | 安装包 | **不进 Git 仓库、不进 Docker 镜像**；数据库存元数据，文件存服务器下载目录；后续迁 OSS/TOS；体积统计待补 |
| **D-10** | 产品素材 | 素材不齐可用占位图、默认图标、统一截图框架、"即将补充演示"状态；**不阻塞骨架开发** |
| **D-11** | 网站语言 | MVP **仅简体中文**；代码层面预留国际化能力；不开发中英切换；英文产品名保留 |
| **D-12** | PID / FRA | **V1 优先移植，不重写**。三阶段：原样移植接入 Learn → 统一样式导航 → 逐步组件化 |

### 1.3 由上述决策推导的架构决策

| # | 议题 | 结论 |
|---|---|---|
| **D-13** | API 域名 | ⚠ 由 D-03 + D-05 推导：MVP **API 挂在主域名 `/api` 下**，不用 `api.onenovalab.com`。彻底消除 CORS，证书范围最小（ADR-0006） |
| **D-14** | 身份表结构 | 由 D-01 指定的 `identities` 表名推导：`users`（人）与 `identities`（登录方式）分表，第三方登录零迁移（ADR-0005） |
| **D-15** | Redis | MVP 不部署（ADR-0002） |
| **D-16** | 密码哈希 | PBKDF2-HMAC-SHA256 600k 迭代，自描述哈希串支持渐进升级到 Argon2id（ADR-0007） |

---

## 2. 需求整理

### 2.1 已确定需求

| 编号 | 需求 | 蓝图出处 | 阶段 |
|---|---|---|---|
| R-01 | 品牌主站，非下载站视觉 | §7, §15 | MVP |
| R-02 | 产品中心 + 统一产品详情页模板（10 板块） | §9 | MVP |
| R-03 | 后台配置驱动产品卡片与详情页，新增产品不改前端代码 | §14.3 | MVP |
| R-04 | 下载中心：Windows / Android / 插件 / 历史版本 | §7, §14.1 | MVP |
| R-05 | 安装包哈希校验、版本记录、更新日志 | §16, §20.2 | MVP |
| R-06 | 语义化版本 + 发布日期 + 兼容性说明 | §20.2 | MVP |
| R-07 | 管理员登录与后台鉴权 | §14.3 | MVP |
| R-08 | 管理后台：产品/版本/文件/内容/反馈/审计/设置 | §14.3 | MVP |
| R-09 | 问题反馈入口 | §10.2, §14.1 | MVP |
| R-10 | 法务页与公告（内容驱动） | §14.1 | MVP |
| R-11 | Learn 入口预留页 | §5 | MVP（入口） |
| R-12 | Labs 入口 + 6 级状态标签 + 准入标准 | §6 | MVP（入口） |
| R-13 | Nginx + HTTPS + Docker Compose + 模块化部署 | §11, §12 | MVP |
| R-14 | PostgreSQL 统一业务库，按模块分 schema | §11, §14 | MVP |
| R-15 | 服务器目录 `/opt/onenovalab` 固定结构 | §12.1 | MVP |
| R-16 | 命名规范 7 类 | §13.3 | MVP |
| R-17 | 安全基线 9 条 | §16 | MVP |
| R-18 | 备份与恢复流程并**实际验证** | §16, 附录B-7 | MVP |
| R-19 | 审计日志 | §14.1 | MVP |
| R-20 | 响应式 + 可访问性 | §15 | MVP |
| R-21 | 统一账号体系（公众注册） | §10.1 | **V1.5+** |
| R-22 | 用户中心 8 模块 | §10.2 | 分期 |
| R-23 | OneNova Learn（PID / FRA 内容） | §5 | V1 |
| R-24 | MortgagePlanner Web | §17.1 | V1 |
| R-25 | 订单/支付/会员/授权/额度闭环 | §10.3, §17 | V1.5 |
| R-26 | 运营指标埋点 | §19 | V1 |
| R-27 | 股票内容需展示数据源、延迟与非投资建议声明 | §16 | 随 StockPilot |
| R-28 | 孕期/育儿内容区分科普与医疗建议 | §16 | 随相关产品 |

### 2.2 已解决的蓝图内部冲突

| 冲突 | 蓝图矛盾点 | 裁决 |
|---|---|---|
| 注册登录归属阶段 | §17 说 MVP 只做品牌上线；§18.1 首版页面又列了登录/注册/个人中心 | **D-01**：MVP 只做管理员登录 |
| 账号入口位置 | §7 列在主站栏目；§8 又规划 `account.onenovalab.com` | **D-03/D-13**：MVP 用主站路径 `/account`，子域名后置 |
| 前端应用拆分 | §13.1 五个独立应用 vs 2 GiB 内存 | **D-03**：MVP 合并为一个 `portal-web` |

### 2.3 待确认需求（不阻塞 MVP 骨架，产品内容录入前需定案）

见 [产品注册表 §4](../product-registry.md#4-待确认关系)：N-01 RoadListen 边界、N-02 SubView 与字幕线关系、N-03 XComPlus 版本策略、N-04 OneNovaSubtitleStudio 归属、N-05 PetForgeWeb 与 CodeMatePet 关系、N-06 BatchVisionStudio/DailyPulse 定义、N-07 DatingWithMe 是否公开。

### 2.4 未来需求（预留扩展点，不实现）

| 编号 | 需求 | 预留方式 |
|---|---|---|
| F-01 | 多语言 | 内容表带 `locale` 列并纳入唯一键；UI 文案集中在 `src/messages/zh-CN.ts` 经 `t()` 访问，切 next-intl 时是机械替换 |
| F-02 | 第三方登录 | `identities.provider` 枚举已含 wechat/github/google/apple（ADR-0005） |
| F-03 | 对象存储 | `IFileStorage` 抽象 + `product_assets.storage_kind` 枚举含 `oss`/`tos` |
| F-04 | 开放 API | 路径已版本化 `/v1`，输出 OpenAPI 3.1 |
| F-05 | 独立部署 / 拆分子域名 | 每层独立 compose + 外部共享网络；路由组按可拆分组织（ADR-0001） |
| F-06 | 任务系统与队列 | 预留 Redis 位（ADR-0002） |
| F-07 | K8s / 微服务 / MQ / 多区域 | 蓝图 §18.2 明确不做 |

---

## 3. MVP 范围

### 3.1 目标

> **让 onenovalab.com 成为一个可访问、内容由后台驱动、可下载安装包、可收集反馈、可安全运维的品牌主站；零个在线产品。**

### 3.2 交付清单

#### 公开页面（全部在主域名路径下）

| 页面 | 路由 | 数据来源 | 备注 |
|---|---|---|---|
| 首页 | `/` | API | 品牌价值 / 精选产品 / 产品线入口 / 公告 |
| 产品中心 | `/products` | API | 按产品线、平台、定价筛选 + 搜索 |
| 产品详情 | `/products/[slug]` | API | 严格实现蓝图 §9 十板块 |
| 下载中心 | `/downloads` | API | 按平台分组 |
| 单产品下载 | `/downloads/[slug]` | API | 版本列表 / SHA256 / 更新日志 |
| Learn 入口 | `/learn` | 静态 | **预留页**：PID / FRA 即将上线 |
| Labs 入口 | `/labs` | 静态 | **预留页**：准入标准 + 6 级状态，**零产品** |
| 关于 | `/about` | 内容表 | |
| 联系与反馈 | `/contact` | 表单 → API | 写入 `ops.feedback` |
| 隐私政策 | `/legal/privacy` | 内容表 | 后台可编辑 |
| 用户协议 | `/legal/terms` | 内容表 | 后台可编辑 |
| 登录 | `/account/login` | API | **仅管理员可用**；公众注册入口显示"即将开放" |
| 404 / 500 | — | — | 品牌化错误页 |
| sitemap / robots | `/sitemap.xml` `/robots.txt` | 动态 | 阶段 A 全站 Disallow |

#### 管理后台（`/admin`）

登录 · 仪表盘 · 产品 CRUD（含上下架、精选、排序、SEO）· 产品内容（功能点/截图/FAQ，拖拽排序）· 版本管理 · 下载文件管理（上传/登记/哈希校验/启停）· 内容与公告 · 反馈处理 · 审计日志 · 站点设置

#### 后端 API（`/api/v1/**`）

Catalog · Downloads · Content · Feedback · Site · Auth（仅登录/刷新/登出/改密）· Admin
外加：OpenAPI 3.1 输出、健康检查、结构化日志、RFC 7807 错误、限流

#### 基础设施

生产 Compose 扩展为 nginx + portal-web + api + postgres · Nginx 在**现有 80/443 + HTTPS 配置上增量**加入 `/api/` 与 `/` 反代 · PostgreSQL 17 · 每日备份 + **上线前实跑一次恢复演练** · 2 GB Swap · 内存限额 · 日志轮转 · 镜像清理 · 外部 Uptime 监控 · 运维脚本（部署/回滚/备份/恢复/健康检查）

### 3.3 MVP 明确不做

蓝图 §18.2 已列：多语言、社区论坛、私信、推荐算法、大量第三方登录、多层会员、Kubernetes、微服务、复杂消息队列、每产品独立后台、自动退款、多区域部署。

**本方案追加：**

| 不做项 | 理由 | 何时做 |
|---|---|---|
| **公众注册 / 找回密码 / 邮箱验证** | D-01 | V1.5+ |
| **邮件发送** | D-06 | 接入服务商后 |
| 任何在线产品（含 MortgagePlanner Web） | 先验证平台底座 | V1 |
| PID / FRA 实际互动内容 | 待源码（D-12） | V1 |
| 订单 / 支付 / 会员 / 授权 / 额度 | 需支付资质 | V1.5 |
| 子域名（learn. / mortgage. / api. …） | D-03 / D-05 | 拆分时 |
| Redis | ADR-0002 | V1.5 |
| 对象存储 OSS/TOS | D-09 | 安装包 >10 GB 时 |
| 后台大文件上传（>50 MB） | 小内存风险 | 内存升级或接 OSS 后 |
| 富文本可视化编辑器 | 用 Markdown + 预览 | 按需 |
| 全文检索 | 产品 <50，`ILIKE` 足够 | 文章上量后 |
| Prometheus / Grafana / Loki | 内存不允许 | 服务器升级后 |
| 移动端 App 侧改造 | 本期只做 Web 平台 | 独立排期 |

---

## 4. 项目目录

### 4.1 代码仓库（Monorepo：`onenovalab-platform`）

```
onenovalab-platform/
├─ apps/
│  ├─ portal-web/                       # Next.js 15 App Router（ADR-0001）
│  │  ├─ src/
│  │  │  ├─ app/
│  │  │  │  ├─ (site)/                  # 公开站点路由组
│  │  │  │  │  ├─ layout.tsx            # SiteHeader / SiteFooter
│  │  │  │  │  ├─ page.tsx              # 首页
│  │  │  │  │  ├─ products/{page.tsx,[slug]/page.tsx}
│  │  │  │  │  ├─ downloads/{page.tsx,[slug]/page.tsx}
│  │  │  │  │  ├─ learn/page.tsx        # 预留页
│  │  │  │  │  ├─ labs/page.tsx         # 预留页
│  │  │  │  │  ├─ about/page.tsx
│  │  │  │  │  ├─ contact/page.tsx
│  │  │  │  │  └─ legal/[slug]/page.tsx
│  │  │  │  ├─ (auth)/account/login/page.tsx
│  │  │  │  ├─ admin/                   # 后台路由组（可整体拆出）
│  │  │  │  │  ├─ layout.tsx            # AdminShell
│  │  │  │  │  ├─ page.tsx              # 仪表盘
│  │  │  │  │  ├─ products/
│  │  │  │  │  ├─ versions/
│  │  │  │  │  ├─ assets/
│  │  │  │  │  ├─ content/
│  │  │  │  │  ├─ feedback/
│  │  │  │  │  ├─ audit/
│  │  │  │  │  └─ settings/
│  │  │  │  ├─ internal/                # 保留前缀，Nginx deny，仅容器网络可达
│  │  │  │  │  ├─ health/route.ts       # Docker healthcheck
│  │  │  │  │  └─ revalidate/route.ts   # ISR 失效回调
│  │  │  │  ├─ sitemap.ts
│  │  │  │  ├─ robots.ts
│  │  │  │  ├─ not-found.tsx
│  │  │  │  └─ global-error.tsx
│  │  │  │  ⚠ 禁止创建 app/api/ 目录（/api 由 Nginx 路由到后端，见 ADR-0006）
│  │  │  ├─ features/                   # 领域边界，拆分时按目录整体迁出
│  │  │  │  ├─ public/                  # 站点壳、首页、关于、联系、法务
│  │  │  │  ├─ products/                # 产品中心与详情
│  │  │  │  ├─ downloads/               # 下载中心
│  │  │  │  ├─ learn/                   # OneNova Learn
│  │  │  │  ├─ labs/                    # OneNova Labs
│  │  │  │  ├─ admin/                   # 管理后台
│  │  │  │  └─ shared/                  # 跨 feature 共用，仅允许被 features 引用
│  │  │  ├─ components/ui/              # 无业务语义的基础件
│  │  │  ├─ lib/
│  │  │  │  ├─ api/{server.ts,browser.ts,types.ts}
│  │  │  │  ├─ auth/  seo/  format/
│  │  │  │  └─ env.ts                   # 启动期环境变量校验（Zod）
│  │  │  ├─ messages/zh-CN.ts           # 文案集中管理（F-01 国际化预留）
│  │  │  ├─ styles/
│  │  │  └─ middleware.ts               # /admin 会话守卫
│  │  ├─ public/
│  │  ├─ next.config.ts                 # output: 'standalone'
│  │  └─ Dockerfile                     # 多阶段：deps → builder → runner(alpine, 非 root)
│  │
│  └─ api/
│     ├─ OneNovaLab.sln
│     ├─ Directory.Build.props
│     ├─ src/
│     │  ├─ OneNovaLab.Domain/           # 实体、值对象、枚举、领域规则（零外部依赖）
│     │  │  ├─ Common/                   # Entity, IAuditable, DomainException
│     │  │  └─ Modules/{Identity,Catalog,Content,Ops}/
│     │  ├─ OneNovaLab.Application/      # 用例、DTO、抽象接口
│     │  │  ├─ Abstractions/             # IFileStorage, IEmailSender, IClock, IAppDbContext
│     │  │  ├─ Common/                   # Result, PagedList, ErrorCodes
│     │  │  └─ Modules/{Identity,Catalog,Downloads,Content,Ops}/
│     │  ├─ OneNovaLab.Infrastructure/   # EF Core、存储、邮件、安全实现
│     │  │  ├─ Persistence/{AppDbContext,Configurations,Migrations,Seed}/
│     │  │  ├─ Storage/                  # LocalFileStorage（Oss 后置）
│     │  │  ├─ Email/                    # NullEmailSender（D-06）
│     │  │  ├─ Security/                 # Pbkdf2PasswordHasher, JwtIssuer
│     │  │  └─ DependencyInjection.cs
│     │  └─ OneNovaLab.Api/              # 宿主：端点、中间件、配置、OpenAPI
│     │     ├─ Program.cs
│     │     ├─ Endpoints/{Health,Catalog,Downloads,Content,Feedback,Site,Auth,Admin}/
│     │     ├─ Middleware/               # ExceptionHandling, RequestLogging, AuditLogging
│     │     ├─ Configuration/            # 环境变量 → 强类型 Options
│     │     ├─ appsettings.json
│     │     └─ Dockerfile                # 多阶段：sdk → aspnet:10.0-alpine，非 root
│     └─ tests/{OneNovaLab.UnitTests,OneNovaLab.IntegrationTests}/
│
├─ packages/{ui,shared-types,config,utils}/
├─ deployment/{compose,nginx,scripts,env}/
├─ docs/{adr,prd,runbook,design,archive}/
├─ .github/workflows/{ci.yml,release.yml}
├─ .editorconfig  .gitattributes  .gitignore
├─ package.json  pnpm-workspace.yaml  README.md
```

### 4.2 服务器目录（遵循蓝图 §12.1）

```
/opt/onenovalab
├── gateway/{compose.yml,nginx/{nginx.conf,conf.d,snippets,ssl},logs}
├── apps/
│   ├── portal-web/{compose.yml,.env}
│   ├── api/{compose.yml,.env}
│   ├── learn/  mortgage/  parent/  creator/  subtitle/  admin/   # 预留空目录
├── infrastructure/{compose.yml,postgres/{data,conf},redis/}      # redis 预留不启动
├── shared/{downloads,uploads,logs,backups}
└── scripts/{deploy.sh,backup.sh,restore.sh,health-check.sh,bootstrap-server.sh}
```

---

## 5. 技术架构

### 5.1 选型

| 层 | 选型 | 版本 |
|---|---|---|
| 前端 | Next.js App Router | 15.x（锁小版本） |
| 语言 | TypeScript `strict` | 5.x |
| 样式 | Tailwind CSS | 4.x |
| UI 基础件 | Radix UI Primitives + 自建 `packages/ui` | — |
| 图标 | Lucide React（按需引入） | — |
| 图表（V1） | 手写 SVG + uPlot（~45 KB） | 不用 ECharts/Chart.js |
| 表单 | react-hook-form + Zod | — |
| 后端 | ASP.NET Core Minimal API | .NET 10 LTS |
| ORM | EF Core 10 + Npgsql | — |
| 数据库 | PostgreSQL | 17-alpine |
| 认证 | 自建轻量 Identity + JWT + 轮转 Refresh | ADR-0004/0005 |
| 密码哈希 | PBKDF2-HMAC-SHA256 600k | ADR-0007 |
| 日志 | Serilog → stdout(JSON) + 滚动文件 | — |
| 网关 | Nginx | 1.27-alpine |
| 容器 | Docker + Compose v2 | — |
| 镜像仓库 | 阿里云 ACR | ADR-0003 |
| 证书 | Let's Encrypt + Certbot | ADR-0008 |
| CI | GitHub Actions | — |
| 测试 | xUnit + Testcontainers / Vitest + Playwright | Playwright 仅本地与 CI |

### 5.2 架构图

```
                       Internet
                          │
     阶段A: :8080(IP)  ┌───▼────┐  阶段C: :443(域名)
                       │ Nginx  │  TLS / 限流 / 安全头 / 静态缓存
                       └─┬────┬─┘
              /api/  ────┘    └──── 其余全部
                       │           │
              ┌────────▼──┐   ┌────▼─────────┐
              │  api      │◀──┤ portal-web   │  SSR 走容器内网
              │ ASP.NET 10│   │ Next.js 15   │
              └────┬──────┘   └──────────────┘
                   │  ▲
                   │  └── ISR 失效回调 /internal/revalidate
          ┌────────▼───────┐
          │ PostgreSQL 17  │  不映射宿主端口
          └────────────────┘

 共享卷 /opt/onenovalab/shared/downloads → Nginx(ro) + api(rw)
 Docker 网络 onenova-net (external bridge)
```

### 5.3 前端

**路由**：单域名路径路由（ADR-0001）。`middleware.ts` 只做一件事 —— `/admin/**` 的会话守卫（无有效管理员会话 → 302 到 `/account/login`）。不做 Host 路由，不做多 zone 映射。

**渲染策略**（低配服务器的关键）：

| 页面 | 策略 | 失效 tag |
|---|---|---|
| 首页 | ISR `revalidate=300` | `home`、`products` |
| 产品中心 | ISR `revalidate=300` | `products` |
| 产品详情 | ISR + `generateStaticParams` | `product:{slug}` |
| 下载中心/详情 | ISR `revalidate=120` | `downloads`、`downloads:{slug}` |
| 法务/关于 | ISR `revalidate=3600` | `page:{slug}` |
| Learn / Labs 预留页 | 静态 | — |
| 登录 / 后台 | `force-dynamic` | — |

后台保存 → API `POST http://portal-web:3000/internal/revalidate`（走容器网络，`X-Revalidate-Secret` 校验）→ `revalidateTag()`。**90% 的公开流量因此走静态产物**，这是 2 GiB 机器能扛住的前提。ISR 缓存挂 `onenova-next-cache` 卷持久化。

**数据获取双通道**：
- 服务端组件 → `http://api:8080`（内网直连，无 TLS、无 Nginx 跳转）
- 浏览器 → `/api/**`（同源，Nginx 剥前缀转发；无 CORS）

**类型安全**：CI 由 `openapi.yaml` 生成 `packages/shared-types`，前端不手写接口类型，契约漂移在 CI 阶段报错。

**国际化预留（F-01）**：全部 UI 文案放 `src/messages/zh-CN.ts`，经 `t('products.title')` 访问。MVP 不引 next-intl，但杜绝硬编码中文散落在组件里，将来切换是机械替换。

### 5.4 后端（模块化单体）

严格遵循蓝图 §18.2「不做微服务拆分」。单进程、单数据库，内部按模块强隔离：

```
Modules/
├── Identity/     users, identities, roles, user_roles, refresh_tokens, login_records
├── Catalog/      products, versions, assets, screenshots, features, faqs
├── Downloads/    下载授权、日志、计数、X-Accel-Redirect
├── Content/      pages, announcements
└── Ops/          feedback, audit_logs, site_settings
```

**隔离规则**：每模块独立 PostgreSQL schema；跨模块**不得**直接引用对方实体，只能通过 `Abstractions` 中的接口（如 `ICurrentUserService`）；不写跨 schema 的领域实体 JOIN。这样任何模块将来要独立成服务，只需替换接口实现。

**端点组织**：Minimal API + `MapGroup`，每模块一个 `IEndpointModule`。API 内部始终以 `/v1/**` 自居，`/api` 前缀由 Nginx 剥离（ADR-0006）。

**认证**（MVP 仅管理员）：

| 项 | 设计 |
|---|---|
| Access Token | JWT HS256，15 分钟，httpOnly Cookie `on_at`，同源无需 Domain |
| Refresh Token | 随机 256-bit，30 天，仅存 SHA-256 哈希，httpOnly Cookie `on_rt`，`Path=/api/v1/auth`（与 PathBase 一致），**每次刷新轮转** |
| 复用检测 | 已作废 refresh 再次出现 → 作废该用户整条 token 链 + 记审计 |
| `Secure` 属性 | 由 `COOKIE_SECURE` 控制：阶段 A `false`，阶段 C `true`（ADR-0008） |
| CSRF | `SameSite=Lax` + 状态变更请求要求 `X-Requested-With: onenova` 自定义头 |
| 授权 | `Policies.Admin`（role=admin）；MVP 无 `Policies.User` 消费方 |
| 限流 | 登录 5 次/分钟/IP，反馈 5 次/小时/IP，下载 60 次/分钟/IP（Nginx + ASP.NET 双层） |
| 管理员种子 | `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD`，**首次登录强制改密**，改密后从 `.env` 删除 |

**邮件（D-06）**：`IEmailSender` 抽象 + `NullEmailSender`（Production 静默丢弃并记 Warning，Development 写日志）。由 `EMAIL_SENDER_KIND` 选择实现，业务逻辑只依赖接口。

**错误模型**：全局异常中间件 → RFC 7807 `application/problem+json`，含 `traceId` 与稳定 `code`。

**Migration**：**不在应用启动时自动迁移**。构建时 `dotnet ef migrations bundle` 生成自包含可执行文件打进镜像，`deploy.sh` 在启动新容器前单独执行。避免竞争与启动期内存尖峰。

### 5.5 资源预算（真实规格：2 核 / 2 GiB / 40 GB / 3 Mbps）

#### 内存

| 组件 | 限额 | 关键调优 |
|---|---|---|
| OS + Docker daemon | ~350 MB | 关闭 snapd 等无用服务 |
| `postgres` | **256 MB** | `shared_buffers=128MB`、`work_mem=4MB`、`effective_cache_size=512MB`、`max_connections=40` |
| `api` | **320 MB** | `DOTNET_gcServer=0`、`GCHeapHardLimit=192MB`、`TieredPGO=1` |
| `portal-web` | **320 MB** | `--max-old-space-size=256`、`output:'standalone'` |
| `nginx` | **32 MB** | `worker_processes 2`、`worker_connections 1024` |
| **容器合计** | **928 MB** | |
| **总计** | **~1.28 GB** | 余量 ~770 MB 供页面缓存 |

**必配**：2 GB Swap（`vm.swappiness=10`），仅作突发缓冲。

#### 磁盘（40 GB 总 / 已用 3.7 GB / 可用 34 GB）

系统 8 / Docker 镜像 10（保留 2 个历史版本）/ PostgreSQL 3 / uploads 2 / backups 3 / 日志 2 / 安装包见下。

#### ⚠ 带宽 3 Mbps —— 下载中心的决定性约束

```
3 Mbps ÷ 8 = 375 KB/s 理论峰值（实际更低）
```

| 场景 | 耗时 | 影响 |
|---|---|---|
| 50 MB 安装包，单用户 | ≈ 2.3 分钟 | 期间**全站带宽被占满** |
| 100 MB 安装包，单用户 | ≈ 4.5 分钟 | 用户大概率放弃 |
| 3 用户同时下载 50 MB | 每人 ≈ 7 分钟 | 网站基本不可用 |

**原判断「安装包超过 10 GB 再迁对象存储」在 3 Mbps 下不成立** —— 瓶颈不是容量而是带宽，且从第一个下载用户就开始。

**修订结论**：安装包走对象存储 / CDN 是**下载中心上线的前置条件**，不是后续优化项。在此之前，下载中心页面可以展示元数据与 SHA-256，但下载链接应指向外部存储（`product_assets.storage_kind = oss/tos/external`），而非本机 `local`。

页面本身不受影响：首屏 JS 102 kB ≈ 0.3 秒传输完，ISR 静态化在低带宽下收益反而更大。

> **升级建议**：进入 V1.5（支付 + Redis + 更多在线产品）前，内存升到 **4 GB**；下载量起来后优先升**带宽**而非内存。

---

## 6. 数据库设计

### 6.1 约定

- 主键 `uuid`（应用层 UUID v7，时间有序、不暴露业务规模）；高频只增日志表用 `bigserial`
- 时间一律 `timestamptz` 存 UTC
- 核心业务表软删除 `deleted_at` + partial index
- 审计列 `created_at` / `updated_at`（触发器维护）/ `created_by` / `updated_by`
- 金额（V1.5）`numeric(18,4)` + 独立 `currency char(3)`，**绝不用 float**
- 枚举存 `smallint`，取值对照见 [命名词典 §7](../naming-dictionary.md)
- 扩展：`citext`（邮箱大小写不敏感）、`pg_trgm`（V1 模糊搜索）
- EF Core 全局 snake_case 命名转换，不手写 `[Column]`

### 6.2 Schema 划分

| Schema | 阶段 | 内容 |
|---|---|---|
| `identity` | MVP | 用户、登录方式、角色、令牌、登录记录 |
| `catalog` | MVP | 产品、版本、文件、截图、功能点、FAQ、下载日志 |
| `content` | MVP | 页面、公告 |
| `ops` | MVP | 反馈、审计、站点设置 |
| `learn` | V1 | 学习模块、实验、进度、测验 |
| `tools` | V1 | 房贷方案、提前还款场景、报告 |
| `commerce` | V1.5 | 订单、支付、退款 |
| `entitlement` | V1.5 | 会员、授权、设备、额度 |

### 6.3 `identity`

#### `users` —— 表示"人"，不含任何凭据（ADR-0005）

| 列 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | uuid | PK | UUID v7 |
| email | citext | NOT NULL | 主邮箱 |
| phone | varchar(32) | NULL | 预留 |
| display_name | varchar(60) | NOT NULL | |
| avatar_url | text | NULL | |
| status | smallint | NOT NULL DEFAULT 1 | 0=待验证 1=正常 2=停用 |
| email_verified_at | timestamptz | NULL | MVP 管理员种子直接置为已验证 |
| phone_verified_at | timestamptz | NULL | |
| must_change_password | bool | NOT NULL DEFAULT false | 种子管理员首次登录强制改密 |
| failed_login_count | smallint | NOT NULL DEFAULT 0 | |
| locked_until | timestamptz | NULL | |
| last_login_at | timestamptz | NULL | |
| created_at / updated_at | timestamptz | NOT NULL | |
| deleted_at | timestamptz | NULL | |

索引：`ux_users_email (email) WHERE deleted_at IS NULL`、`ix_users_status`

#### `identities` —— 表示"一种登录方式"

**只用通用字段，不为尚未支持的登录方式预留任何专属列。**

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users ON DELETE CASCADE | |
| provider | **varchar(32)** NOT NULL | 登录方式标识。MVP 仅 `password` |
| provider_subject | varchar(200) NOT NULL | password 为规范化邮箱；第三方为 openid / sub |
| credential_hash | text NULL | **仅 password 有效**，自描述格式 `$pbkdf2-sha256$i=600000$...` |
| credential_updated_at | timestamptz NULL | |
| last_used_at | timestamptz NULL | |
| created_at / updated_at | timestamptz NOT NULL | |

索引与约束：

```sql
UNIQUE (provider, provider_subject)     -- ux_identities_provider_subject
UNIQUE (user_id, provider)              -- ux_identities_user_provider
CHECK  (provider IN ('password'))       -- ck_identities_supported_provider
CHECK  ((provider =  'password' AND credential_hash IS NOT NULL)
     OR (provider <> 'password' AND credential_hash IS NULL))
```

**本地密码账号唯一性规则**：`provider = 'password'` 时 `provider_subject` = 规范化邮箱（trim + 转小写）；`users.email` 是展示与联系邮箱，`identities.provider_subject` 是登录标识，二者必须在**同一事务**中同步。该同步由 Identity 模块的 `ChangeEmailAsync` 单点封装，禁止在其他位置直接写 `users.email`。

> 应用层强制"至少保留一种登录方式"，防止用户把自己锁在门外。
> `provider` 用 varchar 而非 smallint 枚举：新增登录方式只需调整 CHECK 约束，不改枚举定义与映射代码（ADR-0005）。

#### 其余

**`user_profiles`**（1:1）：`user_id` PK/FK、`bio`、`locale varchar(10) DEFAULT 'zh-CN'`、`timezone varchar(64) DEFAULT 'Asia/Shanghai'`、`marketing_opt_in bool`、`updated_at`

**`roles`**：`id smallserial` PK、`code varchar(32)` UNIQUE（`admin`/`staff`/`user`）、`name`、`description`

**`user_roles`**：`(user_id, role_id)` 复合 PK、`granted_at`、`granted_by`

**`refresh_tokens`**：`id uuid` PK、`user_id` FK、`token_hash char(64)` UNIQUE、`issued_at`、`expires_at`、`revoked_at NULL`、`replaced_by_id uuid NULL`（自引用，用于复用检测）、`ip inet`、`user_agent varchar(400)`
索引：`ix_refresh_tokens_user_active (user_id) WHERE revoked_at IS NULL`、`ix_refresh_tokens_expires_at`

**`login_records`**：`id bigserial` PK、`user_id uuid NULL`、`email_attempted citext NULL`、`success bool`、`failure_reason smallint NULL`、`ip inet`、`user_agent`、`created_at`
索引：`(user_id, created_at DESC)`、`(ip, created_at DESC)`

**`user_tokens`**（邮箱验证 / 密码重置）：**MVP 不建表**。结构已在 V1.5 设计中定形（`id`、`user_id`、`purpose smallint`、`token_hash`、`expires_at`、`consumed_at`），开放注册时新增迁移即可，不影响既有表（ADR-0004）。

### 6.4 `catalog`

**`product_lines`**：`id smallserial` PK、`code varchar(24)` UNIQUE、`name_zh`、`name_en`、`description`、`icon`、`sort_order`、`is_active`
初始数据见 [产品注册表 §7](../product-registry.md#7-产品线定义)。

**`products`**

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| slug | varchar(80) NOT NULL | 小写 kebab-case，**上线后不改** |
| name | varchar(80) NOT NULL | **正式名 PascalCase，不可擅自修改** |
| product_line_id | smallint FK NOT NULL | |
| tagline | varchar(200) NOT NULL | 一句话定位（§9-1） |
| pain_point_md | text NULL | 用户痛点（§9-2） |
| description_md | text NULL | 正文 |
| scenario_md | text NULL | 使用场景（§9-5） |
| privacy_note_md | text NULL | 安全与隐私（§9-7） |
| platforms | integer NOT NULL DEFAULT 0 | 位标志，见命名词典 §7.4 |
| pricing_model | smallint NOT NULL DEFAULT 0 | 见命名词典 §7.5 |
| pricing_note | varchar(200) NULL | MVP 只展示文案，不接支付 |
| status | smallint NOT NULL DEFAULT 0 | 0=草稿 1=已发布 2=已归档 |
| lifecycle | smallint NOT NULL DEFAULT 3 | 见命名词典 §7.2 |
| lab_stage | smallint NULL | 见命名词典 §7.3，**MVP 全为 NULL** |
| icon_url / cover_url | text NULL | |
| online_url | text NULL | 在线版入口 |
| store_links | jsonb NULL | 应用商店/插件市场链接 |
| is_featured | bool NOT NULL DEFAULT false | |
| sort_order | integer NOT NULL DEFAULT 0 | |
| seo_title / seo_description | varchar | |
| view_count | bigint NOT NULL DEFAULT 0 | |
| published_at | timestamptz NULL | |
| created_at / updated_at / created_by / updated_by | | |
| deleted_at | timestamptz NULL | |

索引：`ux_products_slug (slug) WHERE deleted_at IS NULL`、`ix_products_status_line_sort (status, product_line_id, sort_order)`、`ix_products_featured (is_featured, sort_order) WHERE status = 1`

**约束**：`ck_products_lab_stage_requires_lab_lifecycle`：`lab_stage IS NULL OR lifecycle = 2`
> 数据库层保证 Labs 状态不会被误挂到正式产品上（强制约束 §0-2）。

**`product_features`**（§9-3）：`id uuid`、`product_id`、`title varchar(80)`、`description varchar(300)`、`icon varchar(40)`、`sort_order`

**`product_screenshots`**（§9-4）：`id uuid`、`product_id`、`media_type smallint`（0=图 1=GIF 2=视频）、`url`、`thumbnail_url`、`caption varchar(200)`、`width/height smallint`、`sort_order`

**`product_faqs`**（§9-10）：`id uuid`、`product_id uuid NULL`（NULL = 全站通用）、`question varchar(200)`、`answer_md text`、`sort_order`

**`product_versions`**（§9-9、§20.2）

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| product_id | uuid FK | |
| version | varchar(32) NOT NULL | 语义化版本，存不带 `v` 的 `1.2.0` |
| version_sort | varchar(64) NOT NULL | 补零规范化串，解决 `1.10.0 > 1.9.0` 排序 |
| channel | smallint NOT NULL DEFAULT 0 | 0=stable 1=beta 2=alpha |
| release_notes_md | text NOT NULL | 新增/优化/修复 |
| breaking_change_note | text NULL | §20.2 迁移与回退说明 |
| min_os_requirement | varchar(200) NULL | 兼容性说明 |
| released_at | timestamptz NOT NULL | |
| is_latest | bool NOT NULL DEFAULT false | |
| is_published | bool NOT NULL DEFAULT false | |
| created_at / created_by | | |

索引：`ux_product_versions_product_version_channel (product_id, version, channel)`、`ux_product_versions_latest (product_id, channel) WHERE is_latest`、`ix_product_versions_sort (product_id, version_sort DESC)`

**`product_assets`**

| 列 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| product_version_id / product_id | uuid FK | product_id 反范式，便于按产品聚合 |
| platform | smallint NOT NULL | 0=Windows 1=Android 2=macOS 3=Linux 4=ChromeExt |
| arch | varchar(16) NOT NULL DEFAULT 'x64' | x64 / arm64 / universal |
| package_kind | smallint NOT NULL | 0=安装包 1=便携版 2=APK 3=插件包 |
| file_name | varchar(200) NOT NULL | |
| file_size_bytes | bigint NOT NULL | |
| sha256 | char(64) NOT NULL | **服务端计算，不信任前端**（§16） |
| signature_note | varchar(200) NULL | 代码签名说明 |
| storage_kind | smallint NOT NULL DEFAULT 0 | 0=local 1=oss 2=tos 3=external |
| storage_path | text NULL | local：相对 `shared/downloads` |
| external_url | text NULL | 非 local 时使用 |
| requires_auth | bool NOT NULL DEFAULT false | |
| download_count | bigint NOT NULL DEFAULT 0 | |
| is_active | bool NOT NULL DEFAULT true | |
| created_at / created_by | | |

约束：`ck_product_assets_storage`：`(storage_kind = 0 AND storage_path IS NOT NULL) OR (storage_kind <> 0 AND external_url IS NOT NULL)`

**`product_downloads`**（下载日志）：`id bigserial` PK、`product_asset_id uuid`、`product_id uuid`、`user_id uuid NULL`、`ip inet`、`user_agent varchar(400)`、`referer text NULL`、`country char(2) NULL`、`created_at`
索引：`(product_id, created_at DESC)`、`(created_at)`。**V1 起按月分区**。

**`slug_redirects`**（预留，slug 变更时启用）：`old_slug varchar(80)` PK、`product_id uuid FK`、`created_at`

### 6.5 `content`

**`pages`**：`id uuid`、`slug varchar(60)`、`locale varchar(10) NOT NULL DEFAULT 'zh-CN'`、`title varchar(120)`、`body_md text`、`seo_description`、`is_published bool`、`published_at`、`updated_at`、`updated_by`
索引：`ux_pages_slug_locale (slug, locale)`
> `locale` 列现在就加，是 F-01 国际化的零成本预留 —— 将来加英文版只是插入一行。

**`announcements`**：`id uuid`、`locale varchar(10) DEFAULT 'zh-CN'`、`title varchar(160)`、`body_md`、`level smallint`（0=info 1=warn 2=critical）、`starts_at`、`ends_at`、`is_active`、`created_at`

**`categories` / `articles`**：V1 建表，结构同 V1.0-Draft，同样带 `locale`。

### 6.6 `ops`

**`feedback`**：`id uuid`、`user_id uuid NULL`、`product_id uuid NULL`、`type smallint`、`contact_email citext`、`subject varchar(160)`、`content text`、`page_url text NULL`、`user_agent`、`ip inet`、`status smallint`、`admin_note text NULL`、`handled_by uuid NULL`、`handled_at`、`created_at`

**`audit_logs`**：`id bigserial`、`actor_user_id uuid NULL`、`actor_email citext NULL`、`action varchar(64)`（如 `product.publish`）、`target_type varchar(40)`、`target_id varchar(64)`、`changes jsonb NULL`、`ip inet`、`created_at`
索引：`(actor_user_id, created_at DESC)`、`(target_type, target_id)`

**`site_settings`**：`key varchar(64)` PK、`value jsonb NOT NULL`、`is_public bool NOT NULL DEFAULT false`、`description`、`updated_at`、`updated_by`
初始键：`site.title`、`site.description`、`site.icp_number`、`site.contact_email`、`nav.primary`、`footer.links`、`home.hero`

**`analytics_events`**：V1 建表。

---

## 7. 部署方案

### 7.1 网络

```bash
docker network create --driver bridge onenova-net
```

所有 compose 以 `external: true` 加入。**PostgreSQL 不映射任何宿主端口**（§16）。

### 7.2 构建与分发（ADR-0003）

```
Windows 开发机 / GitHub Actions
  └─ docker build --platform linux/amd64
       ├─ onenovalab-portal-web:<version>
       └─ onenovalab-api:<version>
             │ docker push
             ▼
       阿里云 ACR（与 ECS 同地域，走内网端点）
             │ docker pull
             ▼
       阿里云 ECS —— 只拉取与运行
```

**Windows 开发者**：Git 必须 `core.autocrlf=input`（仓库已有 `.gitattributes` 强制 LF）；Docker Desktop 用 WSL2 后端；构建显式 `--platform linux/amd64`。

**过渡期服务器构建（应急，不推荐用于前端）**：临时 Swap 提到 4 GB → 停 api/web 容器 → `NODE_OPTIONS=--max-old-space-size=1024` → 构建后立刻恢复并 `docker image prune`。后端 `dotnet publish` 风险显著低于前端；若必须妥协，优先只在服务器构建后端。

### 7.3 Compose 分层

| 文件 | 服务 | 内存限额 |
|---|---|---|
| `infrastructure/compose.yml` | postgres（redis 注释掉） | 192 M |
| `apps/api/compose.yml` | api | 300 M |
| `apps/portal-web/compose.yml` | web | 300 M |
| `gateway/compose.yml` | nginx、certbot | 32 M |

统一配置：`restart: unless-stopped`、`healthcheck`、`logging: json-file (max-size 10m, max-file 3)`、`deploy.resources.limits.memory`。

完整 YAML 见 `deployment/compose/`（T0.11 落地）。

### 7.4 Nginx

**当前生产（已运行）** —— `/opt/onenovalab/nginx/conf.d/default.conf`，容器映射 `80:80` / `443:443`

```
:80   onenovalab.com、www.onenovalab.com  → 301 https
:443  证书 /etc/letsencrypt/live/onenovalab.com/{fullchain,privkey}.pem（只读卷挂载）
      TLS 1.2 / 1.3
      root /usr/share/nginx/html  →  静态首页
```

**应用上线后（在现有配置上增量扩展，不替换）**

```nginx
location /api/      { proxy_pass http://api:8080; }         # 无尾斜杠，保留 /api 前缀（PathBase 承载）
location /internal/ { deny all; return 404; }               # 前端基础设施端点，禁止外部访问
location /          { proxy_pass http://portal-web:3000; }  # 含 /admin
```

必须成对设置代理头（ADR-0009）：`Host` / `X-Real-IP` / `X-Forwarded-For` / `X-Forwarded-Proto` / `X-Forwarded-Host`。

静态 `index.html` 保留为维护页 / 故障降级页，不再作为正式首页。

**待补充**：`snippets/security-headers.conf`（HSTS、X-Content-Type-Options、X-Frame-Options、Referrer-Policy、Permissions-Policy、CSP）与 `snippets/ssl.conf`（OCSP stapling），在应用上线时一并加入。

**本地调试**：开发机 Compose 可用 `127.0.0.1:8080`，这**只是本地方案**，与生产无关（ADR-0008）。

**限流区**（两阶段共用）
```nginx
limit_req_zone $binary_remote_addr zone=auth:10m rate=10r/m;
limit_req_zone $binary_remote_addr zone=api:10m  rate=120r/m;
limit_req_zone $binary_remote_addr zone=dl:10m   rate=60r/m;
limit_conn_zone $binary_remote_addr zone=conn:10m;
```

**静态缓存**：`/_next/static/` → `Cache-Control: public, max-age=31536000, immutable`

**受保护下载（关键）**：
浏览器 `GET /api/v1/downloads/assets/{id}` → API 校验权限、写日志、递增计数 → 返回 `X-Accel-Redirect: /internal-downloads/<path>` + `Content-Disposition` → **Nginx 传输字节**。API 进程不搬运大文件，300 MB 限额下不会被 100 MB 安装包压垮。

**上传体积**：全局 `client_max_body_size 2m`，仅 `/api/v1/admin/uploads/` 放宽到 `64m`。

### 7.5 HTTPS 与证书（真实状态）

| 项 | 状态 |
|---|---|
| HTTPS | ✅ **已生效** |
| 证书 | ✅ **已签发** —— Let's Encrypt **ECDSA**，覆盖 `onenovalab.com` + `www.onenovalab.com` |
| 路径 | `/etc/letsencrypt/live/onenovalab.com/fullchain.pem` · `privkey.pem`（只读卷挂载进 Nginx 容器） |
| 到期 | **2026-10-23 16:25:29 UTC** |
| 签发方式 | `certbot certonly --manual --preferred-challenges dns`（**手动 DNS-01**） |
| 自动续期 | ❌ **未配置** —— **P0 运维任务** |

**P0：自动续期方案**。目标为通过火山引擎 TrafficRoute DNS API 实现自动 DNS-01 验证与续期。凭据只能通过环境变量或 Secret 注入，**不得提交到 Git**，文档中只写变量名不写值。

**本阶段禁止**：删除或覆盖现有证书、删除 ACME TXT 记录、修改 DNS 记录、提交 DNS API Secret。

**待确认**：旧手动验证 TXT 记录（`_acme-challenge.onenovalab.com`、`_acme-challenge.www.onenovalab.com`）是否清理 —— 需在自动续期方案确定后决定，**不得假设可删除**。

**证书范围策略不变**：仅 `onenovalab.com` + `www`，不预先申请未使用的子域名证书。证书与业务代码解耦，Nginx 统一处理 TLS，应用层通过 Forwarded Headers 感知真实 scheme（ADR-0009）。

### 7.6 ICP 备案状态（ADR-0008）

> **唯一正确表述：ICP 备案已通过，备案号 沪ICP备2026037572号-1。**

| 环节 | 状态 |
|---|---|
| 提交审核 | 已完成 |
| 阿里云初审 | 已完成 |
| 提交管局 | 已完成 |
| 工信部短信核验 | 已完成 |
| 管局审核 | **已通过** |
| 公安联网备案 | ✅ **已完成**（沪公网安备31011002008105号，2026-08-13 杨浦区网安支队审核通过） |

备案信息：个人备案 · 备案号 `沪ICP备2026037572号-1` · 域名 `onenovalab.com` · 网站名称 **一新实验室** · 内容分类 博客/个人空间 · 语言 中文简体 + 英语。

**页脚**：全站页脚显示备案号并链接 `https://beian.miit.gov.cn/`；备案信息变更、经营性功能与公安备案的约束见 [ADR-0008](../adr/0008-icp-filing-phased-rollout.md) §一。过期的备案状态表述由 CI `guardrails` job 禁止。

**合规事实**（保留为长期认知，不因当前状态改变）：更换端口不改变备案义务；通过公网 IP 提供网站访问同样不免除备案义务。

**代码约束**：绝对 URL（canonical、OG、sitemap）一律由 `NEXT_PUBLIC_SITE_URL` 注入，**禁止硬编码域名**。

**本地调试方案**（与生产无关）：开发机 `docker compose up` 后经 `127.0.0.1:8080` 访问。服务器远程调试如需要，用 SSH 端口转发而非开放端口。

### 7.7 运维脚本

| 脚本 | 职责 |
|---|---|
| `bootstrap-server.sh` | 一次性：目录树、Swap 2 GB、`vm.swappiness=10`、UFW（22 + 8080 限 IP）、Docker、`onenova-net`、fail2ban、时区 |
| `deploy.sh <app> <version>` | `docker pull` → 跑 migration bundle（仅 api）→ 起新容器 → 健康检查 → 失败自动回滚上一 tag → 清理悬空镜像 |
| `backup.sh` | `pg_dump -Fc` → gzip → `shared/backups`，保留 14 日 + 8 周；同时备份 `.env`、nginx 配置、ACR 凭据（加密） |
| `restore.sh <file>` | 恢复到临时库 → 校验表数与关键行数 → 确认后切换。**上线前必须实跑一次** |
| `health-check.sh` | 每 5 分钟 cron：容器状态、`/health/ready`、磁盘 >80%、内存/Swap、证书剩余 <20 天 |

---

## 8. API 契约

### 8.1 约定

| 项 | 约定 |
|---|---|
| 浏览器 Base URL | `/api`（同源，ADR-0006） |
| SSR Base URL | `http://api:8080/api` |
| PathBase | 后端 `UsePathBase(API_PATH_BASE)`，默认 `/api`；Nginx **不剥前缀**，容器内外路径完全一致 |
| 版本 | 业务端点走 `/api/v1/`，破坏性变更才升 `/v2/`；`/api/health` 不带版本 |
| 内容类型 | `application/json; charset=utf-8`，错误用 `application/problem+json` |
| 字段命名 | JSON `camelCase`（数据库 `snake_case`，映射层转换） |
| 时间 | ISO 8601 UTC |
| 枚举 | 对外输出**字符串**（见命名词典 §7），数据库存 smallint |
| 分页 | `?page=1&pageSize=20`（≤100） |
| 排序 | `?sort=-releasedAt,name` |
| 追踪 | 响应头 `X-Trace-Id` |
| 状态变更防护 | 非 GET 必须带 `X-Requested-With: onenova` |

**分页包络**：`{ items, page, pageSize, total, totalPages }`。单资源响应不加包络。

**错误（RFC 7807）**：
```json
{
  "type": "https://onenovalab.com/errors/validation-failed",
  "title": "请求参数校验失败",
  "status": 400,
  "code": "VALIDATION_FAILED",
  "detail": "slug 格式不正确",
  "instance": "/v1/admin/products",
  "traceId": "0HN7...",
  "errors": { "slug": ["必须为小写 kebab-case"] }
}
```

**稳定错误码**（前端按 `code` 分支，不依赖文案）：
`VALIDATION_FAILED` `UNAUTHORIZED` `FORBIDDEN` `NOT_FOUND` `CONFLICT` `RATE_LIMITED` `INVALID_CREDENTIALS` `ACCOUNT_LOCKED` `PASSWORD_CHANGE_REQUIRED` `TOKEN_EXPIRED` `TOKEN_REUSED` `SLUG_ALREADY_EXISTS` `ASSET_UNAVAILABLE` `FILE_TOO_LARGE` `HASH_MISMATCH` `INTERNAL_ERROR`

### 8.2 端点清单（MVP）

#### 公开 —— Catalog
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/v1/catalog/product-lines` | 产品线列表 |
| GET | `/v1/catalog/products` | `line` `platform` `pricing` `featured` `q` `sort` `page` `pageSize` |
| GET | `/v1/catalog/products/{slug}` | 详情（含 features / screenshots / faqs / latestVersion） |
| GET | `/v1/catalog/products/{slug}/versions` | `channel` `page` |
| GET | `/v1/catalog/products/{slug}/versions/latest` | 最新版含资产 |

#### 公开 —— Downloads
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/v1/downloads` | 全站下载索引，按平台分组 |
| GET | `/v1/downloads/products/{slug}` | 单产品全部资产（含 SHA256） |
| GET | `/v1/downloads/assets/{assetId}` | **执行下载**：校验 → 记录 → `X-Accel-Redirect` 或 302 |

#### 公开 —— Content / Feedback / Site
| 方法 | 路径 |
|---|---|
| GET | `/v1/content/pages/{slug}` |
| GET | `/v1/content/announcements/active` |
| POST | `/v1/feedback`（限流 + 蜜罐字段） |
| GET | `/v1/site/settings`（仅 `is_public = true`） |

#### Auth（MVP 仅管理员，ADR-0004）
| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/v1/auth/login` | 设置 `on_at` / `on_rt` Cookie；若 `mustChangePassword` 则返回该标记 |
| POST | `/v1/auth/refresh` | 轮转 refresh token |
| POST | `/v1/auth/logout` | 作废当前 refresh |
| POST | `/v1/auth/logout-all` | 作废该用户全部会话 |
| GET | `/v1/auth/me` | 当前身份与角色 |
| POST | `/v1/auth/password/change` | 需当前密码；清除 `mustChangePassword` |

> **不实现**：`register`、`password/forgot`、`password/reset`、`email/verify`、`email/resend`。开放注册时新增，不改数据库。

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
| POST | `/v1/admin/assets/{id}/verify-hash`（重算磁盘文件 SHA256 并比对） |
| POST | `/v1/admin/uploads/image`（≤8 MB） |
| POST | `/v1/admin/uploads/package`（≤50 MB） |
| POST | `/v1/admin/assets/register-local`（登记 scp 上传的大文件，服务端算哈希） |
| GET PUT | `/v1/admin/content/pages/{slug}` |
| GET POST PATCH | `/v1/admin/content/announcements` |
| GET PATCH | `/v1/admin/feedback` / `{id}` |
| GET | `/v1/admin/audit-logs` |
| GET PUT | `/v1/admin/settings` |

#### 系统
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 存活探针，不查库。返回 `{"status":"healthy"}` |
| GET | `/api/health/ready` | 就绪探针，查库 + 磁盘 |
| GET | `/api/openapi/v1.json` | OpenAPI 3.1 文档 |
| GET | `/api/docs` | API 文档 UI（仅非 Production 环境启用） |

> 前端容器另有两个基础设施端点，**不属于 API**，仅走容器网络：`/internal/health`（Docker healthcheck）、`/internal/revalidate`（ISR 失效回调）。Nginx 对 `/internal/` 一律 deny。
> **Next.js Route Handlers 禁止承载任何业务 API**，且禁止创建 `app/api/` 目录（会被 Nginx 抢先路由到后端而静默失效）。

### 8.3 响应示例

**`GET /api/v1/catalog/products/mortgage-planner`**

```json
{
  "id": "01924f8c-3a2b-7c1d-9e4f-000000000001",
  "slug": "mortgage-planner",
  "name": "MortgagePlanner",
  "tagline": "房贷、提前还款与购房成本规划",
  "productLine": { "code": "mobile", "nameZh": "移动应用" },
  "platforms": ["android", "web"],
  "pricingModel": "freemium",
  "pricingNote": "基础功能免费，高级模拟与报告导出为付费",
  "lifecycle": "product",
  "labStage": null,
  "iconUrl": "/uploads/icons/mortgage-planner.png",
  "onlineUrl": null,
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
        "downloadUrl": "/api/v1/downloads/assets/01924f9a-..."
      }
    ]
  },
  "seo": { "title": "MortgagePlanner - 房贷规划工具 | OneNova Lab", "description": "..." },
  "publishedAt": "2026-05-01T00:00:00Z"
}
```

**`POST /api/v1/auth/login`** → `200` + `Set-Cookie: on_at=...; on_rt=...`
```json
{
  "user": { "id": "...", "email": "admin@onenovalab.com", "displayName": "Admin", "roles": ["admin"] },
  "mustChangePassword": true,
  "accessTokenExpiresAt": "2026-07-26T09:00:00Z"
}
```

---

## 9. 开发阶段与任务顺序

### 9.1 里程碑

| 里程碑 | 名称 | 交付判据 | 预估（单人） |
|---|---|---|---|
| **M0** | 地基 | 仓库、CI、镜像链路、Compose 扩展、应用经 `https://onenovalab.com` 可访问 | 4–6 天 |
| **M1** | 后端产品域 | Catalog + Downloads + Content API 通过集成测试 | 5–7 天 |
| **M2** | 管理员认证与后台 API | Auth + Admin API 完成，审计日志生效 | 4–6 天 |
| **M3** | 主站前端 | 全部公开页面 + 设计系统 + SEO + 无障碍验收 | 8–12 天 |
| **M4** | 管理后台前端 | 产品/版本/文件/内容/反馈全流程可操作 | 6–9 天 |
| **M5** | 上线加固 | 备份恢复实跑、监控、压测、安全自查、真实数据录入 | 3–5 天 |
| — | **🚀 MVP 上线（阶段 A 可验收）** | | **约 30–45 天** |
| ~~C~~ | ~~备案切换~~ | 域名解析与 HTTPS **已完成**，此里程碑取消 | — |
| **V1-A** | MortgagePlanner Web | 首个在线产品 | 8–12 天 |
| **V1-B** | OneNova Learn（PID + FRA 移植） | 三阶段移植 | 10–16 天 |
| **V1.5** | 商业化 + 公众注册 | 订单/支付/会员/授权/额度 + 注册链路 | 待支付方案定后评估 |

> M2 因去掉注册/邮件链路，比 Draft 版少 1–2 天。

### 9.2 M0 任务（当前执行中）

| # | 任务 | 依赖 | 状态 |
|---|---|---|---|
| T0.1 | 仓库骨架：目录树、`.gitattributes`(LF)、`.gitignore`、`.editorconfig`、pnpm workspace、README | — | ✅ 完成 |
| T0.2 | [命名词典](../naming-dictionary.md) + [产品注册表](../product-registry.md) | — | ✅ 完成 |
| T0.3 | ADR-0001 ~ 0008 | — | ✅ 完成 |
| T0.4 | `.env.example` 环境变量登记 | T0.1 | ✅ 完成 |
| T0.5 | 后端骨架：Api/Application/Domain/Infrastructure + 测试 + `/api/health` + EF 迁移 | T0.1 | ✅ 完成 |
| T0.6 | 前端骨架：App Router + Tailwind 4 + 设计令牌 + `middleware.ts` + 环境变量校验 | T0.1 | ✅ 完成 |
| T0.7 | 两个多阶段 Dockerfile + 本地四容器完整验证 | T0.5/T0.6 | ✅ **完成** —— 见 [验证报告](../audit/2026-07-26-t07-docker-verification.md) |
| T0.7b | 镜像推送阿里云 ACR | T0.7 | ✅ **完成** —— 4 个标签，digest 已核对（[ACR runbook](../runbook/acr-image-registry.md)） |
| T0.8 | GitHub Actions：lint → test → build → push ACR | T0.7b ✅ | ⏭ **下一步**。前置已就绪：Registry Host 确认、推送链路实测通过、`release.yml` 草案已写。**仅缺 GitHub Secrets 配置**（需产品负责人操作） |
| T0.9 | `bootstrap-server.sh`（幂等，兼容现有 /opt/onenovalab，不破坏 nginx/证书/静态页） | — | 待办 |
| T0.10 | 生产 Compose 扩展为 nginx + portal-web + api + postgres；Nginx 增量加入 `/api/` 与 `/` 反代 | T0.9 | 待办 |
| T0.11 | 备份现有部署 → `deploy.sh` 跑通首次部署 → `https://onenovalab.com` 返回 Next.js 首页 | T0.8/T0.10 | 待办 |
| T0.12 | `backup.sh` + `restore.sh` + cron | T0.11 | 待办 |

**M0 完成标志**：`https://onenovalab.com` 返回 Next.js 首页；`https://onenovalab.com/api/health` 返回 `{"status":"healthy"}`；ACR 中有可回滚的镜像 tag；备份与回滚脚本各实跑一次。

### 9.3 M1–M5 任务

**M1 后端产品域**：`AppDbContext` + schema 与 snake_case 约定 → Identity 实体 + 首个 Migration + 角色/管理员种子 → Catalog 实体（9 表）→ Content + Ops 实体 → Catalog 只读端点 → Downloads 端点 + `X-Accel-Redirect` → Content/Feedback/Site 端点 → 全局异常/Serilog/限流 → Testcontainers 集成测试 → OpenAPI + `shared-types` 生成 → 3 个真实产品种子打通链路

**M2 认证与后台 API**：PBKDF2 哈希 + JWT 签发 + Refresh 轮转与复用检测 → Auth 六端点 → `IEmailSender` + `NullEmailSender` → 授权策略 + 审计日志中间件 → Admin Catalog CRUD → 上传服务 + `register-local` + SHA256 → Admin Content/Feedback/Settings/AuditLogs → ISR 失效回调 → 安全测试（越权/限流/令牌复用/CSRF）

**M3 主站前端**：设计令牌 → `packages/ui` 基础件（键盘与焦点可见）→ SiteHeader/Footer/移动导航 → API 客户端双通道 + 错误边界 → 首页 → 产品中心 → 产品详情（§9 十板块）→ 下载中心（哈希复制、平台识别）→ 关于/联系/法务 → **Learn 与 Labs 预留页（Labs 说明 6 级状态与准入，零产品数据）** → 登录页 + "注册即将开放"提示 → SEO（metadata/OG/JSON-LD `SoftwareApplication`/sitemap/robots）→ 无障碍与响应式验收（对比度 ≥4.5:1、键盘全流程、Lighthouse ≥95）→ 性能（首页 JS <120 KB、字体自托管）

**M4 后台前端**：AdminShell + 会话守卫 → 仪表盘 → 产品列表与编辑（Markdown + 预览）→ 功能点/截图/FAQ 拖拽排序 → 版本管理 → 下载文件管理 → 内容/公告/设置 → 反馈处理 + 审计查看 → 危险操作二次确认

**M5 上线加固**：**实跑备份→恢复演练并写入 runbook** → 外部 Uptime 监控 + 磁盘/内存/证书告警 → 压测（无 OOM、P95 <400 ms）→ 安全自查（对照蓝图 §16 逐条打勾）→ 录入真实产品内容与安装包 → 法务页定稿 + ~~ICP 备案号占位~~（已上线页脚）+ 公安备案号 → 404/500/favicon/OG 图 → 发版 `v1.0.0`

---

## 10. 设计系统

具体色值待定（D-08：MVP 文字标识，配色后续替换），先定结构：

```css
:root {
  --on-color-brand-50 … --on-color-brand-950;     /* 待定，当前占位 */
  --on-color-accent-*;
  --on-color-neutral-0 … --on-color-neutral-1000;
  --on-color-success / --on-color-warning / --on-color-danger / --on-color-info;

  --on-font-sans: "Inter", "Noto Sans SC", system-ui, sans-serif;
  --on-font-mono: "JetBrains Mono", ui-monospace, monospace;
  --on-text-xs … --on-text-5xl;                    /* 1.25 模数 */

  --on-space-1 … --on-space-24;                    /* 4px 基准 */
  --on-radius-sm: 6px; --on-radius-md: 10px;
  --on-radius-lg: 16px; --on-radius-xl: 24px;      /* §15 圆角方形 */
  --on-shadow-sm / --on-shadow-md / --on-shadow-lg;  /* 克制，最多 3 级 */
}
```

**规范**：亮/暗双主题（`prefers-color-scheme` + 手动切换，令牌经 `data-theme` 覆写）；正文对比度 ≥4.5:1、大字号 ≥3:1；**字体自托管**（与 CSP `default-src 'self'` 一致，也避免大陆访问外部 CDN 慢）；不做复杂动态特效（D-08）；产品图标统一 512×512，圆角方形，统一留白。

---

## 11. 风险登记

| 风险 | 影响 | 缓解 |
|---|---|---|
| **2 GiB 内存不足** | OOM、服务中断 | 内存限额 + 2 GB Swap + 单前端进程 + 无 Redis + ISR 静态化；**V1.5 前升 4 GB** |
| **备案周期不可控** | 域名无法对外 | ADR-0008 分阶段；开发验收不依赖备案 |
| **40 GB 磁盘被安装包吃满** | 数据库写失败 | downloads 上限 12 GB + 80% 告警 + 日志轮转 + 镜像清理；超限迁 OSS |
| 服务器构建导致宕机 | 线上不可用 | ADR-0003；应急流程有明确前置步骤 |
| 突发性能实例 CPU 积分耗尽 | 响应变慢 | 避免服务器构建；监控 CPU 积分；必要时换计算型实例 |
| Windows CRLF 破坏容器脚本 | 部署失败且难排查 | `.gitattributes` 强制 LF + CI 校验 |
| 阶段切换遗漏硬编码域名 | 线上链接错误 | 绝对 URL 一律经 `NEXT_PUBLIC_SITE_URL`；CI 加 grep 检查禁止硬编码 |
| 单人开发，知识只在脑中 | 中断即失忆 | ADR + runbook + 本文 + 命名词典（也是 AI 的长期上下文） |
| slug 后期变更 | SEO 与外链失效 | 上线后不改；必须改则 `slug_redirects` 表做 301 |
| 备份从未验证 | 灾难时无法恢复 | T5.1 上线前实跑，之后每季度一次 |
| 管理员账号丢失 | 无法进后台 | 种子脚本可重跑；密码重置流程写入 runbook |

---

## 12. 与蓝图的偏离清单

| # | 蓝图原文 | 本方案 | 理由 | ADR | 回退路径 |
|---|---|---|---|---|---|
| X-01 | §13.1 五个独立 Next.js 应用 | 合并为一个 `portal-web` | 2 GiB 内存 | 0001 | 目录按可拆分组织，内存升级后逐个拆出 |
| X-02 | §8 子域名分发 | MVP 用路径路由 | 内存 + 备案 + 证书策略 | 0001 | 拆分时加 server 块 + 301 |
| X-03 | §8 `api.onenovalab.com` | API 挂主域名 `/api` | 消除 CORS，证书最小化 | 0006 | 加 server 块，前端改 base URL，后端零改动 |
| X-04 | §11 缓存/队列 Redis | MVP 不部署 | 无刚需，省 64 MB | 0002 | 目录与 compose 条目已预留 |
| X-05 | §11 对象存储 OSS/TOS | MVP 用本地磁盘 | 减少外部依赖 | — | `IFileStorage` 换实现 |
| X-06 | §18.1 首版含注册/个人中心 | MVP 仅管理员登录 | 避免邮件依赖，收敛范围 | 0004 | 数据库已就绪，只加端点与页面 |
| X-07 | §16 密码安全哈希 | PBKDF2 而非 Argon2id | Argon2 内存开销有 OOM 风险 | 0007 | 自描述哈希串支持渐进升级 |
| X-08 | — | 后台上传限 50 MB | 小内存服务器 | — | `register-local` 保证流程闭环 |
| X-09 | §12.1 `apps/portal` | `apps/portal-web` | 与仓库应用名一致 | 0001 | — |

---

## 13. 变更记录

| 版本 | 日期 | 变更 |
|---|---|---|
| V1.0-Draft | 2026-07-26 | 初稿，含 20 个待确认问题 |
| **V1.0-Final** | 2026-07-26 | 产品负责人确认 D-01 ~ D-12；据此推导 D-13 ~ D-16；新增 ADR-0001 ~ 0008；架构改为单域名路径路由 + API 挂主域名；身份模型改为 users/identities 分表；移除公众注册与邮件依赖；镜像仓库改为阿里云 ACR；slug 规则最终确定。**本版冻结。** |
| **V1.0-Final rev.3** | 2026-09-25 | 产品负责人确认 **ICP 备案已通过**（`沪ICP备2026037572号-1`）。更新环境速查、D-02 与 §7.6；备案号上线全站页脚；M5 的「备案号占位」改为已完成，新增公安备案待办。同步修订 ADR-0008（修订 3）。 |
| **V1.0-Final rev.2** | 2026-07-26 | **全仓库校准**（[审计报告](../audit/2026-07-26-calibration-audit.md)）。产品负责人提供真实生产状态：域名解析/Nginx/HTTPS/证书/静态首页**均已上线**，ICP 备案**审核中（阿里云初审阶段）**。<br>据此修订：§7.5 证书改为「已签发 + 自动续期未配置（P0）」；§7.6 从「备案前受控验证」改为「备案状态」，`127.0.0.1:8080` 降级为本地调试；§7.4 Nginx 改为「现有 80/443 基础上增量扩展」；里程碑 C（备案切换）取消；T0.9–T0.11 目标改为扩展现有生产部署。<br>硬件校准：内存 1.6 GB → **2 GiB**，新增磁盘可用量与**带宽 3 Mbps** —— 后者使「安装包走对象存储」从后续优化升级为下载中心**上线前置条件**。<br>服务名统一为 `nginx` / `portal-web` / `api` / `postgres`。新增 **ADR-0009 Forwarded Headers**（修复限流与审计 IP 失效的 P0 缺陷）。新增品牌中文名「一新实验室」与官网自身产品记录 `onenova-lab`。 |
| **V1.0-Final rev.1** | 2026-07-26 | 产品负责人纠正备案表述。**§7.6 全面重写**：删除"非标准端口/公网 IP 规避备案"的错误表述，明确端口与 IP 均不改变备案义务；改为五级受控验证阶梯（本地 Compose → 服务器内部 curl → SSH 端口转发 → 临时受控测试 → 备案后公网）；Nginx 改为仅监听 `127.0.0.1:8080`。同步修订 ADR-0008。<br>另据反馈调整：后端项目改为 Api/Application/Domain/Infrastructure 四层；API 改用 `UsePathBase` 原生承载 `/api`，Nginx 不再剥前缀，健康检查统一为 `GET /api/health`；明确禁止 Next.js Route Handlers 承载业务 API，保留前缀收敛为 `/internal/`；`identities.provider` 改 varchar 且不预留第三方专属字段，`provider_key` 更名 `provider_subject`；前端新增 `src/features/*` 领域边界；BatchVisionStudio / CodeMatePet 标记为 `pending-confirmation` 且不计入公开产品。 |

> 后续变更必须新增 ADR 并在此表登记；不得直接修改已冻结章节而不留痕。

---

**文档结束。当前执行：M0 · T0.5 / T0.6（前后端骨架）。**
