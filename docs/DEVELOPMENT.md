# OneNova Lab 开发总纲

本文件负责全站结构、工程边界和验证方法。开始任务时配合 [AGENTS](../AGENTS.md)、[进度](PROGRESS.md)和[交接](HANDOFF.md)使用。新需求先核对[产品方向](product-direction-and-commercialization.md)，再选择最小可验证的改动。

开始开发前按[交接手册](HANDOFF.md)核对 GitHub main。当前提交决定本次实际修改范围，已合并的 main 决定团队共用的代码和文档版本，生产状态按部署记录另查。

## 1. 一条完整用户路径

一个想跑半马的人可以从站外进入[运动健身](https://www.onenovalab.com/topics/sport)，搜索「徐马」，只加「徐州半马」，在「我的」写多条备赛手记。取消常用入口后，手记仍在。在当前版本，这些个人手记留在浏览器。未来才会由作者选择其中一部分对外分享。

| 对象 | 谁来决定 | 现有标识与约束 |
| --- | --- | --- |
| 主题 | 平台负责人 | `TopicId`。描述人生场景，用统一名称和别名聚合搜索 |
| 模块 | 平台提供，个人选用 | `SpaceModule.id`。稳定入口，可挂多个相关主题，重命名不换 ID |
| 产品 / Learn | 产品注册表与目录 | `slug`。同一产品可有不同形态。产品也可派生出多个模块 |
| 常用 | 使用者 | 有序 ID 列表。顺序、入口可见性和数据权限分开处理 |
| 手记 | 作者 | 独立 ID，可关联主题、模块。同一模块可有多条记录 |
| 公开经历与问答 | 分享、问题、回答分别建模 | 生活分享与问答只用稳定 ID 关联；虚拟内容受 ADR-0026 双重开关约束 |

**导航不用复制数据。** 例如房贷计算器同时出现在管好钱包和新房安家，用同一个模块 ID。学做爸妈中「迎接宝宝」和「小家计划」并列，账本与手册仍共用家庭文档。更多见[家庭规格](prd/family.md)。

## 2. 从页面找到实现

以下源文件路径相对于 [apps/portal-web/src](../apps/portal-web/src/)。App Router 的括号目录仅组织代码，不进入 URL。

| 公共路径或场景 | 先看哪里 | 修改时联查 |
| --- | --- | --- |
| `/`、站点导航 | `app/(site)`、`features/home/PlaygroundHome.tsx`、`features/shared/SiteShell.tsx` | 搜索复用 `community/search.ts`，检查移动导航与分享落地 |
| `/topics`、`/topics/[topic]` | [主题与模块](../apps/portal-web/src/features/space/catalog.ts)、`space/Modules.tsx`、`space/TopicPage.tsx` | 主题页静态参数、别名、`app/sitemap.ts`、会话和隐藏入口 |
| `/my` | `features/pwa/Notebook.tsx`、`features/space/usePins.ts`、[偏好存储](../apps/portal-web/src/features/space/preferences.ts)、[手记格式](../apps/portal-web/src/features/pwa/notes.ts) | 旧分类、导出导入、并发冲突、空列表 |
| `/community`、`/questions`、`/people`、`/life` | `features/community/content.ts`、`demo-stories.ts`、`demo-questions.ts`、`features/demo`、`features/life` | 分享与问答分模；虚拟详情受双重开关保护，站长时间线与私人手记独立 |
| `/products`、`/tools/[slug]`、`/downloads` | `features/product/catalog.ts`、`messages/zh-CN.ts`、`features/integrations/catalog.ts`、`features/download` | 可用状态、详情、直达、下载与许可 |
| `/learn`、`/learn/[module]` | `features/learn`、`app/(module)`、`app/learn-modules` | 公开资源和受保护资源分离，检查直接访问和学习进度 |
| `/tools/fresh-parents` 与 `/family` 子页 | `features/space/Arrival.tsx`、[新手父母](../apps/portal-web/src/features/tools/fresh-parents/)、`features/owner` | 公开工具、站长门禁、本机记录、家庭 API |
| `/resume` | `app/resume`、`features/resume`、API 的 `Endpoints/Owner/ResumeEndpoints.cs` | [简历与证书](runbook/resume.md)只允许站长或持独立访问码的访客查看，不进公开目录与离线缓存 |
| `/account/login`、`/admin` | `app/(auth)`、`features/owner`、`app/admin` | 站长登录已实现。管理仪表盘仍有占位内容 |
| PWA、离线、索引 | `app/manifest.ts`、`app/robots.ts`、`app/sitemap.ts`、[PWA 构建](../apps/portal-web/pwa/) | 用匿名资源白名单。禁止缓存私密页面、接口及带身份响应 |

产品中心沿用七个场景，主题广场额外提供新房安家、买车用车和运动健身。改目录按[接入步骤](product-integration-plan.md)操作。组件样式先复用同一页面现有布局与 `src/styles`。公开站优先参考现行页面和 ADR-0016、0018、0024。

## 3. 请求、权限与存储

生产入口见 [Nginx](../deployment/nginx/conf.d/onenovalab.com.conf)。浏览器访问同源 `/api`，服务端通过 `INTERNAL_API_BASE_URL` 请求 API。前端由 Next.js App Router 提供页面和少量资源代理，业务 API 归 ASP.NET Core。开发时 `DEV_API_ORIGIN` 仅供 Next 开发代理。`NEXT_PUBLIC_*` 会在构建时进入公开包。

后端入口为 [Program.cs](../apps/api/src/OneNovaLab.Api/Program.cs)。从 [Endpoints](../apps/api/src/OneNovaLab.Api/Endpoints/) 的 Health、Owner、Downloads、Ai、Stock 找路由，沿 Application 接口、Domain 模型和 Infrastructure 的实现追踪到 [EF Core 持久层](../apps/api/src/OneNovaLab.Infrastructure/Persistence/)。先查实际迁移，不要按早期蓝图假定用户、产品或订单表已经落库。前端目录当前来自静态配置。

| 数据 | 读写边界 | 容易出错的地方 |
| --- | --- | --- |
| 访客常用 | 本机 `onenova-pins-v1`，首次为空 | 不自动导入站长空间。未知 ID 保留，显示时重新过滤 |
| 站长常用 | `/api/v1/me/progress/life-pins-v1` | 仅同步入口 ID。写前读版本，跨设备同时写仍可能后写覆盖 |
| 手记 | 本机 `onenova-private-notes-v1`，备份按 ID 合并 | 同 ID 本机优先，保存前校验冲突。清浏览器、换设备或换域名都可能看不到 |
| 正式版分享收藏 | 浏览器本机 `onenova-stories-saved-v1` | 支持收藏和取消，兼容旧 ID。读取出错不覆盖，与彩排分开 |
| 虚拟社区彩排 | `onenova.community.demo.v2`，仅本机、按人物隔离 | 读取失败停止写入；不改真实手记、收藏、常用或家庭数据。开关见[社区规格](prd/community.md) |
| 学习 | 各模块按自身配置保存或同步 | PID、FRA 仅站长可见，文件也要鉴权；不要移入 public |
| 家庭规划、账本、手册 | `GET/PUT /api/v1/me/family`，一份带版本的加密文档 | 站长登录，无家庭口令。冲突先导出，保留密钥，详见[家庭规格](prd/family.md) |

站长会话与股票工作台共用密码校验来源和登录保护，但 Cookie 独立。站长接口由 [owner/api.ts](../apps/portal-web/src/features/owner/api.ts) 和 [OwnerEndpoints.cs](../apps/api/src/OneNovaLab.Api/Endpoints/Owner/OwnerEndpoints.cs) 配合，非 GET 请求带 `X-OneNova-Owner: 1`。服务端独立校验会话和策略。不要为排查问题输出 Cookie、密码哈希或请求正文。

## 4. 本地运行

使用 [版本矩阵](technology-version-matrix.md)。示例为仓库根目录的 Bash 命令。Windows 可用 Git Bash 或 WSL，保留 shell 文件的 LF 行尾。先从干净的配置和虚构数据开始。

### 只看公开页面

```bash
node -v
corepack enable
pnpm -v
pnpm install --frozen-lockfile
pnpm dev
```

访问 <http://localhost:3000/topics>。仅运行前端时，依赖 API 的功能无法完整验证。不要同时在同一工作树运行 `next dev` 与 `next build`。

虚拟用户彩排使用虚构数据，不需要 API 或数据库：

```bash
NEXT_PUBLIC_SITE_ENV=development NEXT_PUBLIC_COMMUNITY_DEMO=true pnpm --filter portal-web dev
```

生产配置保持 `NEXT_PUBLIC_COMMUNITY_DEMO=false`。不要在同一工作树一边运行开发服务器一边构建；完整彩排任务见[社区规格](prd/community.md)。

彩排数据包括 24 篇虚拟分享、12 个问题、24 条回答、20 条评论或追问、8 条后续，另有 2 篇官方站长分享。`DemoProvider` 提供本机发布、提问、回答、追问、后续、解决、收藏、表态、模块管理与恢复；公开查询在 `features/community/content.ts`，统一搜索在 `features/community/search.ts`。搜索关键词与分类恢复只使用 `sessionStorage`，不是内容存储。二次复核见[独立小结](reviews/community-recheck-summary-2026-12-31.md)。

Windows 本机若出现 standalone 整理阶段的 `ENOENT ... symlink`，先区分编译/静态生成成功与完整构建失败，检查 pnpm 依赖链接及 Next standalone 复制，不要据此修改生产配置。阶段 0 已在隔离 Linux 使用冻结锁文件完成生产和演示完整构建，分别为 107/107、147/147 页，并通过生产 standalone 冒烟；Windows 本机问题仍单独保留。GitHub Actions、Docker 和后端集成测试不能由该结果替代，详见[社区彩排验收报告](reviews/community-rehearsal-2026-12-31.md)。

### 联调 API

准备独立 PostgreSQL 17 开发库，将 `DATABASE_URL` 通过本机私有环境注入。库结构见 [Migrations](../apps/api/src/OneNovaLab.Infrastructure/Persistence/Migrations/)。应用启动不自动迁移。空库可使用下节的本地容器迁移包。不要借用任何线上库、生产密钥或站长资料。

```bash
# 终端一，使用默认 http 启动配置
dotnet --version
dotnet restore apps/api/OneNovaLab.slnx
pnpm api:run
```

```bash
# 终端二，代理地址不带 /api，服务端地址带 /api
curl -fsS http://localhost:5199/api/health/ready
DEV_API_ORIGIN=http://localhost:5199 INTERNAL_API_BASE_URL=http://localhost:5199/api NEXT_PUBLIC_SITE_URL=http://localhost:3000 pnpm dev
```

端口依据 [launchSettings](../apps/api/src/OneNovaLab.Api/Properties/launchSettings.json) 与 [Next 配置](../apps/portal-web/next.config.ts)。本地站长验证还需要独立测试登录配置和合成家庭文件。健康检查成功不代表已经配好站长或私有资料。

### 容器联调

[本地 Compose](../deployment/compose/docker-compose.local.yml) 使用本地镜像。先确保 8080 和 15432 端口空闲，Docker 可构建 linux/amd64 镜像。示例仅用于隔离开发环境。

```bash
docker build --platform linux/amd64 -f apps/portal-web/Dockerfile -t onenovalab-portal-web:0.1.0 .
docker build --platform linux/amd64 -f apps/api/src/OneNovaLab.Api/Dockerfile -t onenovalab-api:0.1.0 apps/api
local_stack() { docker compose -f deployment/compose/docker-compose.local.yml "$@"; }
local_stack up -d --wait postgres
local_stack run --rm --no-deps --entrypoint /app/migrate api
local_stack up -d --wait
curl --retry 5 --retry-connrefused -fsS http://127.0.0.1:8080/api/health/ready
local_stack stop
```

主站构建上下文是仓库根，API 是 `apps/api`。生产镜像与本地调试的变量和挂载有差异，勿将本地 Compose 用于生产。可选工作器见[运行手册](runbook/README.md)。

## 5. 变更和验收

社区彩排的数据入口只用 `@/features/community/rehearsal`，业务组件禁止直接引用种子文件。开关判断共用 [policy.ts](../apps/portal-web/src/features/demo/policy.ts)。[构建检查](../apps/portal-web/pwa/check-community.mjs) 在生产构建时校验虚拟样本标识、离线入口和家电链接。改动社区时分别构建生产版、演示版并按[交接手册](HANDOFF.md)运行两组浏览器检查。

| 改动 | 至少覆盖 | 容易漏掉的验证 |
| --- | --- | --- |
| 接手检查脚本 | `node --test docs/check-baseline.test.mjs` | 模拟远端变化与故障，验证本地改动保留 |
| 文档 | `node docs/check.mjs`、暂存差异检查、两项脚本检查 | 相对路径、历史文件边界、发布过滤 |
| 前端 | lint、静态资产、类型、Vitest、构建 | 手机窄屏、桌面、直达刷新、后退、空态、登录前后、加载失败 |
| API / 存储 | Release 编译、单元测试、隔离 PostgreSQL 集成测试 | 401、冲突、不合法输入、旧版本、迁移和恢复 |
| 工作器 | 对应 Python 测试和隔离服务冒烟 | 超时、容量、临时文件清理、未启用状态 |
| 部署 | Compose 校验、镜像、冒烟、发布与回退演练 | 配置与镜像分开发放，检查数据兼容 |

```bash
node docs/check.mjs
bash scripts/ci/guardrails.sh
bash scripts/ci/self-test.sh
git diff --cached --check
pnpm --filter portal-web lint
node scripts/integrations/check-assets.mjs
pnpm --filter portal-web typecheck
pnpm --filter portal-web test
pnpm --filter portal-web build
dotnet build apps/api/OneNovaLab.slnx -c Release
# 仅允许隔离测试库。测试会执行迁移和写入。
( : "${AI_QUOTA_TEST_DATABASE_URL:?请先设置隔离测试库}" && dotnet test apps/api/OneNovaLab.slnx --no-build -c Release )
python3 -m unittest discover -s scripts/stock -p 'test_*.py'
python3 -m unittest discover -s services/tool-worker -p 'test_*.py'
```

`pnpm check` 只包含格式、lint 和类型检查。未设置 `AI_QUOTA_TEST_DATABASE_URL` 时，本地部分数据库测试会提前返回，不能据此宣称真实数据库回归通过。持续集成见 [CI](../.github/workflows/ci.yml)，自动部署另见 [Release](../.github/workflows/release.yml)。

## 6. 以后扩展

先保持现有单站和模块化后端。引入多人时优先替换身份与数据归属，再迁移偏好与手记。公开版本与私人原稿分开。搜索、推荐和主题页只读取可公开版本。收费独立建权益和交易记录。具体顺序、取舍及必须先讨论的事项见[产品方向](product-direction-and-commercialization.md)、[ADR-0024](adr/0024-life-spaces-and-family-journey.md)和[社区彩排边界](adr/0026-community-models-and-browser-rehearsal.md)。
