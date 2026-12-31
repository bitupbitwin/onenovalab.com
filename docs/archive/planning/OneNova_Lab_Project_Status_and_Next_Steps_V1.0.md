> 历史归档 · 仅供追溯。现行指引见[文档索引](../../README.md)。

# OneNova Lab 项目阶段总结与后续执行备忘录

> 文档版本：V1.0  
> 生成时间：2026-07-26  
> 项目品牌：OneNova Lab  
> 中文备案网站名称：一新实验室  
> 正式域名：`onenovalab.com`

---

## 0. 文档目的

本文件用于统一记录 OneNova Lab 当前项目状态、已经完成的工作、尚未完成的工作、下一阶段计划，以及开发和部署过程中必须长期遵守的约束。

后续将本文件与以下文档一起交给 Claude、ChatGPT、Gemini 或其他开发协作工具使用：

- 《OneNova Lab 产品生态规划书 V1.0》
- 《OneNova Lab Platform 技术实施方案 V1.0-Final》
- `docs/naming-dictionary.md`
- `docs/product-registry.md`
- `docs/adr/`
- 当前仓库中的 README、部署文档与运维文档

本文件是阶段状态备忘录，不替代正式 PRD、ADR 或代码仓库中的真实配置。

---

# 1. 项目总体定位

OneNova Lab 不是单一软件、下载站或小说网站，而是一个长期发展的多产品软件生态平台。

核心方向包括：

- 手机端 App
- Windows 桌面软件
- 浏览器插件
- 可在线使用的 Web 工具
- AI 创作与效率工具
- 互动式知识学习平台
- 产品介绍、下载、试用、会员、授权和商业化体系
- Labs 实验产品预留模块

总体目标是：

1. 让用户通过 `onenovalab.com` 了解全部产品；
2. 为成熟产品提供网页在线使用入口；
3. 为本地软件提供下载和版本管理；
4. 后续逐步建立统一账号、会员、订单、授权和额度系统；
5. 将不同产品纳入统一品牌、设计和技术体系；
6. 前期共用一台服务器，后期按访问量和计算量独立拆分。

---

# 2. 已确认的品牌与命名

## 2.1 品牌

- 正式英文品牌：`OneNova Lab`
- 中文备案名称：`一新实验室`
- 正式域名：`onenovalab.com`
- 正式主站：`https://onenovalab.com`
- www 地址：`https://www.onenovalab.com`
- 服务器项目根目录：`/opt/onenovalab`
- 代码仓库建议名：`onenovalab-platform`

## 2.2 必须淘汰的错误名称

全项目不得继续使用：

- `onenovala.com`
- `Onenovala`
- `OneNovala`
- `OneNovala Lab`
- `example.com`
- `your-domain.com`
- `AI Novel Platform`
- 小说网站、小说平台、小说、章节、阅读记录等错误业务概念

## 2.3 URL 与 slug 规则

- 全部小写；
- 使用 kebab-case；
- 不使用下划线；
- slug 上线后原则上不修改；
- 如需修改，必须保留 301 重定向。

示例：

- `FreshParents` → `fresh-parents`
- `MortgagePlanner` → `mortgage-planner`
- `RoadListen` → `road-listen`
- `HotPotTimer` → `hot-pot-timer`
- `SubView` → `sub-view`
- `Idea2Video` → `idea-2-video`
- `AIUsage` → `ai-usage`
- `XComPlus` → `xcom-plus`

---

# 3. 当前已完成的工作

## 3.1 服务器基础设施

当前真实服务器环境：

- 云服务商：阿里云
- 服务器类型：ECS
- 区域：中国大陆
- 操作系统：Ubuntu 22.04
- CPU：2 核
- 内存：2 GiB
- 公网带宽：3 Mbps
- 系统盘：40 GB
- 已使用：约 3.7 GB
- 可用：约 34 GB
- 使用率：约 10%
- 挂载点：`/`

已完成：

- Ubuntu 更新；
- 常用工具安装；
- Docker 安装；
- Docker Compose V2 安装；
- Docker 服务启动；
- 阿里云 Docker 镜像加速配置；
- `hello-world` 容器运行验证成功。

服务器 Docker 版本曾验证为：

- Docker 29.1.3
- Docker Compose 2.40.3

后续以服务器当前实际输出为准。

## 3.2 当前生产目录与 Nginx

服务器当前真实目录：

```text
/opt/onenovalab
├── docker-compose.yml
└── nginx
    ├── conf.d
    │   └── default.conf
    └── html
        └── index.html
```

当前只有一个 Nginx 容器：

- Compose 服务名：`nginx`
- 容器名：`nginx`
- 镜像：`nginx:latest`
- 端口：`80:80`、`443:443`
- 状态：运行中

当前已经实现：

- HTTP 自动跳转 HTTPS；
- `onenovalab.com` 可访问；
- `www.onenovalab.com` 可访问；
- 静态首页可访问；
- Nginx 在 Docker 容器中运行；
- 证书以只读方式挂载进容器。

当前静态 `index.html` 仅是临时首页，后续应保留为维护页或故障降级页，不再作为正式产品首页。

## 3.3 域名、DNS 与 HTTPS

- 域名注册平台：火山引擎
- DNS：火山引擎 TrafficRoute DNS
- 根域名和 `www` 均已解析到阿里云 ECS
- Let's Encrypt 证书已生效
- HTTPS 已可正常访问
- 证书覆盖：`onenovalab.com`、`www.onenovalab.com`
- 证书类型：ECDSA

证书路径：

```text
/etc/letsencrypt/live/onenovalab.com/fullchain.pem
/etc/letsencrypt/live/onenovalab.com/privkey.pem
```

证书签发方式：

```bash
certbot certonly --manual --preferred-challenges dns
```

当前证书到期时间：

```text
2026-10-23 16:25:29 UTC
```

当前自动续期尚未配置。

## 3.4 ICP 备案

当前统一表述：

> 备案审核中（已提交，当前处于阿里云初审阶段）。

当前流程：

- 提交审核：已完成；
- 阿里云初审：审核中；
- 提交管局：未进行；
- 工信部短信核验：未进行；
- 管局审核：未进行。

备案信息：

- 性质：个人备案；
- 网站：`onenovalab.com`；
- 网站名称：一新实验室；
- 分类：博客 / 个人空间；
- 语言：中文简体、英语。

## 3.5 产品生态蓝图

已经形成《OneNova Lab 产品生态规划书 V1.0》。

已确定的生态分类包括：

1. Mobile Apps；
2. Desktop Software；
3. Browser Extensions；
4. Online Tools；
5. OneNova Learn；
6. AI / Creator 工具；
7. Labs 实验产品预留模块；
8. 主品牌官网与产品中心；
9. 统一账号与商业化体系；
10. 下载、版本、会员、授权、额度与后台管理。

Labs 当前只预留位置，不把临时文件夹、失败项目或测试项目自动列入。

## 3.6 已识别的产品方向

### 手机端 App

- BumpGuide
- FreshParents
- HotPotTimer
- MortgagePlanner
- RoadListen
- SubView

### 知识学习平台

当前已有：

- PID
- FRA

定位为互动式学习模块，未来可扩展 FFT、DSP、Control、Motor、Sensor、Camera、STM32、Linux、AI 等内容。

### 桌面端和本地 Web 软件

已识别：

- AIUsage
- XComPlus
- XComPlusNative
- ImageHarvester
- Idea2Video
- DeepQuestion
- AIModelHub
- StockPilot
- PetForgeWeb
- GPTSubtitleStudio
- OneNovaSubtitleStudio
- DailyPulse
- DatingWithMe
- BatchVisionStudio
- CodeMatePet

尚待确认关系：

- `XComPlus` 与 `XComPlusNative`
- `PetForgeWeb` 与桌面宠物客户端
- `GPTSubtitleStudio`、`OneNovaSubtitleStudio` 与 `SubView`
- `BatchVisionStudio`
- `CodeMatePet`

产品状态建议分为：

- `confirmed`
- `pending-confirmation`
- `possible-alias`
- `archived`
- `lab-reserved`

只有 `confirmed` 允许公开显示。

## 3.7 技术实施方案与仓库骨架

Claude 已完成：

- 技术实施方案 V1.0-Final；
- 命名词典；
- 产品注册表；
- 8 份 ADR；
- Monorepo 骨架；
- Git 初始化；
- `main` 分支；
- `.gitignore`、`.editorconfig`、`.gitattributes`；
- pnpm workspace；
- README；
- 环境变量模板；
- 敏感文件排除规则。

已确认架构：

- MVP 使用单个 Next.js 应用；
- ASP.NET Core API 使用 `/api`；
- 管理后台位于 `/admin`；
- 不使用 `api.onenovalab.com`；
- `users` 与 `identities` 分离；
- MVP 暂不开放公众注册；
- PostgreSQL 为数据库；
- Redis 暂不加入；
- Labs 当前只预留。

## 3.8 ASP.NET Core 后端骨架

Claude 已完成 T0.5：

- 四层项目结构；
- .NET 10；
- 中央包版本管理；
- 统一异常处理；
- 强类型配置；
- PostgreSQL 连接骨架；
- EF Core migration；
- `/api/health`；
- `/api/health/ready`；
- OpenAPI；
- Forwarded Headers；
- PathBaseGuard；
- Dockerfile；
- 单元测试和集成测试。

验证结果：

- 单元测试：17 通过；
- 集成测试：5 通过；
- 合计：22/22；
- `dotnet build`：0 警告、0 错误；
- `/api/health`：200；
- `/api/health/ready`：数据库未运行时 503；
- `/health`：404；
- OpenAPI：200。

已确认保留：

- `PathBaseGuardMiddleware`
- `Directory.Packages.props`
- `Microsoft.OpenApi 2.11.0` 显式覆盖

## 3.9 Next.js 前端骨架

Claude 已完成 T0.6：

- Next.js；
- TypeScript；
- Tailwind CSS；
- standalone 输出；
- 设计令牌；
- 首页；
- 产品与下载页占位；
- Learn 与 Labs 预留页；
- About、Contact、Legal；
- 管理后台骨架；
- 登录页；
- `/admin` 路由守卫；
- sitemap、robots；
- Dockerfile。

验证结果：

- Typecheck：通过；
- ESLint：通过；
- Next build：通过；
- 17 条路由；
- First Load JS 约 102～105 kB。

## 3.10 Git 状态

Claude 已完成多次本地提交：

- 当前分支：`main`
- 已有 3 个提交；
- 工作区干净；
- 约 111 个跟踪文件；
- Git 索引行尾全部 LF；
- `.env`、证书、安装包、数据库数据、上传文件、node_modules、bin/obj、`.next` 均未跟踪。

当前仍未确认：

- 远程仓库平台；
- 远程仓库地址；
- 是否已 push；
- 最终本地仓库路径。

## 3.11 Windows Docker Desktop

本地 Windows 已完成：

- Docker Desktop 安装；
- Docker CLI 可用；
- Docker Compose CLI 可用。

但 Docker Engine 尚未启动，原因是 WSL 尚未完成启用。已执行：

```powershell
wsl --install
```

Windows 当前要求重启。由于 Claude 正在持续开发，暂未重启，计划明天完成。

当前状态：

- Docker Desktop：已安装；
- Docker CLI：可用；
- Docker Compose CLI：可用；
- WSL 2：等待 Windows 重启；
- Docker Engine：未启动；
- Docker build：未真实验证；
- 完整 Docker Compose：未真实验证。

---

# 4. 尚未完成的工作

## 4.1 Docker 本地真实验证

尚未完成：

- WSL 2 初始化；
- Docker Engine 启动；
- portal-web 镜像构建；
- api 镜像构建；
- 完整 Compose 启动；
- Linux 容器运行验证；
- 容器健康检查验证；
- 容器间网络验证；
- PostgreSQL 容器真实启动；
- Nginx → portal-web → api 链路验证。

## 4.2 正式应用部署

服务器当前仍只有 Nginx 静态首页。

尚未部署：

- portal-web；
- api；
- postgres；
- 管理后台；
- 产品中心；
- 正式动态首页；
- 数据库 migration；
- 生产反向代理；
- 生产环境变量；
- 回滚与备份。

## 4.3 ACR 与 CI/CD

尚未完成：

- 阿里云 ACR 实例；
- 命名空间 `onenovalab`；
- `portal-web` 仓库；
- `api` 仓库；
- Registry Host；
- ACR 凭证；
- GitHub Actions；
- 镜像构建、测试、推送；
- 服务器拉取镜像部署。

已确定：

- Region：`cn-shanghai`
- Namespace：`onenovalab`
- 仓库：`portal-web`、`api`

## 4.4 PostgreSQL

尚未真实部署 PostgreSQL。

建议：

- 数据库：`onenovalab`
- 应用用户：`onenovalab_app`
- 不使用 `postgres` 超级用户作为应用账号；
- 5432 不暴露公网；
- 密码通过 Secret 注入；
- 配置备份与恢复。

## 4.5 身份和后台

尚未实现：

- 管理员账户；
- `users`；
- `identities`；
- `roles`；
- `user_roles`；
- 登录逻辑；
- 后台鉴权；
- 产品 CRUD；
- 产品版本管理；
- 下载文件元数据；
- 反馈管理；
- 审计日志。

MVP 暂不实现公众注册、邮件验证、忘记密码和第三方登录。

## 4.6 产品正式注册表与素材

尚缺完整产品表和正式内容素材，包括：

- 英文名；
- 中文名；
- slug；
- 平台；
- 状态；
- 是否公开；
- 是否网页版；
- 是否下载版；
- 是否收费；
- 当前版本；
- 一句话介绍；
- 图标；
- 截图；
- 演示视频；
- 下载包；
- 更新日志；
- FAQ；
- 隐私说明；
- 用户协议。

## 4.7 Learn 接入

PID/FRA 已有本地 HTML，但尚未做：

- 源码审查；
- 外部依赖检查；
- 统一导航；
- 统一主题；
- 响应式适配；
- 接入 OneNova Learn；
- 决定直接嵌入、iframe 或组件化重构。

当前策略：先移植可用版本，再逐步统一样式和组件化。

## 4.8 Labs

Labs 只完成概念预留，尚未加入任何具体实验产品。

不得把临时、失败或测试目录自动加入 Labs。

## 4.9 证书自动续期

尚未完成：

- 火山引擎 DNS API 接入；
- 自动 DNS-01；
- 自动续期；
- 续期后 Nginx reload；
- 到期告警；
- 续期演练。

这是 P0 运维任务。

## 4.10 备案后续

后续仍可能需要：

- 阿里云初审补充；
- 提交管局；
- 工信部短信核验；
- 管局审核；
- ICP 号展示；
- 公安联网备案。

---

# 5. 接下来需要完成的工作

## 5.1 明天先完成 WSL 和 Docker Engine

重启 Windows 后执行：

```powershell
wsl --version
wsl --status
wsl -l -v
```

如未安装 Ubuntu：

```powershell
wsl --install -d Ubuntu
```

启动 Docker Desktop 后执行：

```powershell
docker version
docker compose version
```

成功标准：`docker version` 同时显示 Client 和 Server。

## 5.2 执行 Docker 构建验证

前端：

```powershell
docker build -f apps/portal-web/Dockerfile -t onenovalab-portal-web:0.1.0 --platform linux/amd64 .
```

API：

```powershell
docker build -f apps/api/src/OneNovaLab.Api/Dockerfile -t onenovalab-api:0.1.0 --platform linux/amd64 apps/api
```

## 5.3 完整本地 Compose

下一版 Compose 至少包含：

- nginx
- portal-web
- api
- postgres

暂不加入 Redis。

需要验证：

- portal-web 启动；
- api 启动；
- PostgreSQL 连接；
- migration；
- `/api/health` 200；
- `/api/health/ready` 200；
- `/health` 404；
- `/` → portal-web；
- `/api/` → api；
- `/admin` → portal-web；
- 数据卷、日志、环境变量和健康检查。

## 5.4 创建 ACR 与 CI/CD

ACR：

- 地域：华东 2（上海）`cn-shanghai`
- 命名空间：`onenovalab`
- 仓库：`portal-web`、`api`

CI/CD 流程：

1. pnpm install；
2. lint；
3. typecheck；
4. Next build；
5. dotnet restore/build/test；
6. Docker build；
7. ACR 登录；
8. push 镜像；
9. 使用版本号和 Git SHA 标签。

## 5.5 服务器正式扩展部署

部署前先备份：

- `/opt/onenovalab/docker-compose.yml`
- `/opt/onenovalab/nginx`
- 当前静态首页
- 当前 Nginx 配置
- `/etc/letsencrypt`

目标服务：

- nginx
- portal-web
- api
- postgres

目标路由：

```text
https://onenovalab.com/       → portal-web
https://onenovalab.com/api/   → api
https://onenovalab.com/admin/ → portal-web
```

## 5.6 MVP 业务开发顺序

### M0：平台基础

- Docker 全链路；
- ACR；
- CI/CD；
- Compose；
- Nginx；
- PostgreSQL；
- 部署、回滚和备份。

### M1：后台和产品目录

- Identity 四表；
- 管理员登录；
- 产品分类；
- 产品；
- 产品版本；
- 下载元数据；
- 产品/下载/内容只读 API；
- 后台产品管理；
- Testcontainers；
- OpenAPI 类型生成。

### M2：正式官网

- 真实首页；
- 产品中心；
- 产品详情；
- 下载中心；
- Learn；
- Labs；
- About；
- Contact；
- 法律页面；
- SEO；
- 产品素材。

### M3：首个在线产品

优先建议：MortgagePlanner 房贷计算器网页版。

### M4：后续产品

1. FreshParents；
2. PID/FRA Learn；
3. 字幕轻量版；
4. Idea2Video；
5. 股票分析；
6. 其他工具。

---

# 6. 重要注意事项

## 6.1 AI 协作策略

继续采用：Claude 是唯一主代码维护者，其他 AI 负责评审。

推荐流程：

```text
Claude 编写
→ ChatGPT 审查
→ 输出修改建议
→ Claude 统一修改
→ Git 提交
```

## 6.2 不得伪造结果

当前 Docker build、完整 Compose、ACR push 和生产应用部署均未完成，必须如实标记未验证。

## 6.3 不在生产服务器构建

2 GiB 生产服务器不适合长期执行 Node.js、.NET 和多镜像构建。

正确流程：

```text
Windows 本地或 CI 构建
→ 推送 ACR
→ 服务器只拉取和运行
```

## 6.4 安全边界

不得提交 Git：

- `.env`
- 数据库密码
- JWT Secret
- DNS API Secret
- ACR 密码
- Git Token
- SSH 私钥
- SSL 私钥
- 安装包
- 数据库数据
- 用户上传文件

## 6.5 证书续期是 P0

当前 HTTPS 已可用，但证书是手动 DNS-01，自动续期未完成。

## 6.6 备案状态必须准确

当前只能写：备案审核中，阿里云初审阶段。

## 6.7 API 路由

MVP 使用 `/api`，不使用 `api.onenovalab.com`。Next.js 不占用主业务 `/api`。

## 6.8 账号模型

保持：

- `users`
- `identities`
- `roles`
- `user_roles`

密码凭据在 `identities` 中。MVP 只做管理员登录。

## 6.9 产品不能靠文件夹自动识别

所有公开产品必须由产品注册表明确标记为 `confirmed`。

## 6.10 桌面版与网页版并存

适合网页化：房贷计算器、FreshParents、PID/FRA、轻量字幕工具等。

适合保留桌面版：XComPlus、桌面宠物、大文件字幕处理、视频转码、硬件访问类工具。

推荐：在线轻量版 + 桌面完整专业版。

## 6.11 当前服务器资源限制

2 核、2 GiB、3 Mbps、40 GB 适合 Nginx、Next.js、ASP.NET Core、PostgreSQL 和少量轻量工具。

不适合本地大模型、大规模视频转码、大规模股票数据、多数据库实例和大型监控套件。

## 6.12 用户协作偏好与记忆点

- 用户使用 Windows；
- 希望中文、逐步、清晰指导；
- 命令一次不要给太多；
- 对空格、短横线、大小写要说清楚；
- 出现界面要说明按哪个键；
- 不假定用户熟悉 Linux、Docker、Git；
- 以真实截图和真实输出为准；
- 不伪造成功；
- 重视完整目录树和阶段总结；
- Claude 是主编程 AI；
- 项目目标是长期可扩展生态，不是临时 Demo；
- 多数现有产品成熟度约 80%～90%；
- 正式品牌始终是 OneNova Lab；
- 正式域名始终是 `onenovalab.com`。

---

# 7. 明日恢复工作的最短清单

1. 重启 Windows；
2. 执行 `wsl --version`、`wsl --status`、`wsl -l -v`；
3. 启动 Docker Desktop；
4. 执行 `docker version`、`docker compose version`；
5. 确认 Client 和 Server 均存在；
6. 通知 Claude Docker Engine 已可用；
7. 构建 portal-web 镜像；
8. 构建 api 镜像；
9. 记录真实结果；
10. 再进行完整 Compose 验证。

---

# 8. 当前阶段一句话总结

> OneNova Lab 已完成真实域名、阿里云服务器、Docker、Nginx、HTTPS、静态首页、产品生态蓝图、仓库规范、Next.js 骨架、ASP.NET Core 骨架、数据库迁移和自动化测试；当前最关键的下一步是完成 Windows 重启与 WSL 2 初始化，真实验证 Docker 镜像和 Compose，然后建立 ACR、CI/CD、PostgreSQL 与正式生产部署链路。
