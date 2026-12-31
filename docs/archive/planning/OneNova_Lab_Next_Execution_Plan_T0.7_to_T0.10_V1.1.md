> 历史归档 · 仅供追溯。现行指引见[文档索引](../../README.md)。

# OneNova Lab 下一阶段执行计划（T0.7～T0.10）

> 文档版本：V1.1  
> 生成时间：2026-07-26  
> 承接文档：`OneNova_Lab_Project_Status_and_Next_Steps_V1.0.md`  
> 主要执行者：Claude  
> 当前目标：把“代码与静态审查通过”推进为“本机、CI、阿里云和生产环境均有真实证据的可部署闭环”

---

## 0. 给 Claude 的执行说明

本文件是下一阶段的主执行清单。恢复工作后：

1. 先阅读本文件和 V1.0 状态文档；
2. 执行 `git status`、`git log --oneline -10`，确认当前分支、提交和工作区；
3. 复用已经完成的实现，不重写已经通过测试的版本锁定、CI、OSS 下载票据抽象和 runbook；
4. 严格按 **T0.7 → T0.8 → T0.9 → T0.10** 的顺序推进；
5. 未通过当前阶段验收门槛时，不进入下一阶段；
6. 每次改动前说明原因，改动后给出真实命令、退出码、关键输出和 Git diff；
7. 不把静态审查、单元测试或配置渲染成功描述成真实云端验证成功；
8. 不 push、不部署、不修改 DNS、不操作生产数据库，除非用户明确授权；
9. 不要求用户在聊天中粘贴 AccessKey、密码、Token、私钥或完整 OSS 签名 URL；
10. PowerShell 修改文件继续遵守事故文档中的禁令：禁止未经单文件验证的批量字符串替换，修改后逐文件审查 `git diff`。

当前应暂停扩展业务功能。先把基础设施验证闭环做完，再进入管理员身份、产品目录和下载中心业务开发。

---

## 1. 当前完成程度判断

### 1.1 已完成或已有本地证据

根据本轮完成日志，当前已推进到：

- `.NET SDK 10.0.301`、`Node.js 22.22.3`、`pnpm 9.15.0` 已锁定；
- Node Docker 镜像已锁定为 `node:22.22.3-alpine`；
- 前端依赖已改为精确版本，`pnpm --frozen-lockfile` 已通过；
- 前端 lint、typecheck、build 已通过；
- `.NET build` 为 0 警告、0 错误；
- 自动化测试合计 **41/41 通过**，其中 32 个单元测试、9 个集成测试；
- GitHub Actions 的 CI 与 release workflow 已建立；
- OSS 下载已抽象为 `DownloadTicket`，支持生产 `302 Redirect` 和本地 `X-Accel-Redirect`；
- 阿里云 OSS 签名、Object Key 防穿越、文件名头注入防护、RFC 5987 中文文件名等已有单元测试；
- Nginx 对应用服务的依赖已从会破坏维护页降级能力的 `service_healthy` 修正为 `service_started`；
- 版本固定、部署清单、事故记录、本地 Docker 验证脚本、ADR-0010 等文档已建立；
- 当前完成日志记录为：`main` 分支、无 remote、工作区干净、共 6 个本地提交。

以上项目中，测试和构建结论属于本地日志证据；Docker、ACR、OSS 和生产环境仍须按下文取得真实运行证据。

### 1.2 仍然没有完成的关键验证

以下任何一项都不能因为代码存在而标记为完成：

- Windows 重启后的 WSL 2 初始化；
- Docker Engine 的 Client/Server 双端可用；
- 两个 Linux/amd64 应用镜像的真实构建；
- `docker compose config` 的真实验证；
- 容器内 `nginx -t`；
- Nginx、portal-web、api、PostgreSQL 的完整本地运行链路；
- Nginx/PostgreSQL 真实镜像 digest 的记录与固定；
- ACR 登录、push、pull；
- OSS 签名 URL 对真实私有 Bucket 的下载；
- 浏览器是否直接从 OSS 获取字节，而非经过 ECS；
- 生产 PostgreSQL 连接和 migration；
- 生产部署、健康检查、维护页降级和回滚；
- 数据库备份恢复演练；
- HTTPS 证书自动续期。

### 1.3 当前最重要的结论

下一步不是继续增加代码量，也不是直接上线业务功能，而是按顺序消除四个外部不确定性：

```text
本机 Docker
  → Git 远端与 CI
  → ACR 与 OSS
  → 生产部署、回滚和运维
```

---

# 2. T0.7：Windows、WSL 2 与本机 Docker 真实验证

## 2.1 用户先执行

1. 保存工作并重启 Windows；
2. 重启后启动 Docker Desktop；
3. 等到 Docker Desktop 明确显示 Engine 已运行；
4. 打开 PowerShell，进入仓库：

```powershell
cd I:\onenovalab.com
```

5. 依次执行并保留完整输出：

```powershell
wsl --version
wsl --status
wsl -l -v
docker version
docker compose version
```

6. `docker version` 必须同时出现 **Client** 和 **Server**。如果只有 Client，先不要继续构建；
7. 基础检查通过后执行仓库脚本：

```powershell
pwsh -File .\deployment\scripts\verify-local-docker.ps1
```

8. 把以上命令的完整输出交给 Claude。失败时不要只发最后一行，必须保留出错命令及其前后输出。

## 2.2 Claude 执行

收到真实输出后：

1. 判断 WSL 发行版是否运行在 Version 2；
2. 判断 Docker Engine 是否真正可用；
3. 运行并必要时修复 `verify-local-docker.ps1`，但不得为了“变绿”而跳过失败检查；
4. 验证：
   - Node 基础镜像标签；
   - Nginx 和 PostgreSQL 镜像；
   - `nginx -t`；
   - `docker compose config`；
   - portal-web Linux/amd64 镜像构建；
   - api Linux/amd64 镜像构建；
   - 应用容器非 root；
5. 记录 Nginx、PostgreSQL 和基础镜像的真实 digest，更新版本矩阵与 Compose；
6. 使用仅供本地验证的环境文件启动完整 Compose；
7. 验证完整链路：
   - `/` 到 portal-web；
   - `/api/health` 返回 200；
   - PostgreSQL 就绪后 `/api/health/ready` 返回 200；
   - `/health` 保持 404；
   - `/admin` 到 portal-web；
   - Nginx、portal-web、api、PostgreSQL 容器间网络正常；
   - 停止应用服务时，Nginx 仍可启动并显示维护页，而不是连接被拒绝；
8. 完成后输出测试证据、容器状态、镜像列表、关键日志和 `git diff`。

本地测试使用的密码只能放在已被 Git 忽略的本地环境文件中，不得提交。

## 2.3 T0.7 验收门槛

- [ ] WSL 发行版为 Version 2；
- [ ] `docker version` 同时显示 Client 和 Server；
- [ ] 验证脚本退出码为 0；
- [ ] 两个应用镜像均完成 Linux/amd64 真实构建；
- [ ] `nginx -t` 成功；
- [ ] `docker compose config` 成功；
- [ ] Nginx/PostgreSQL digest 已记录；
- [ ] 四服务本地 Compose 真实启动；
- [ ] 存活和就绪探针符合预期；
- [ ] 维护页降级经过真实故障注入验证；
- [ ] 所有新增修复重新通过前端检查、`.NET build` 和 41 项测试；
- [ ] 文档中的 Pending 状态已按真实结果更新。

只有全部满足后，T0.7 才能标记完成。

---

# 3. T0.8：Git 远端、CI、ACR 与 OSS 真实验证

## 3.1 先补 Git 远端

当前完成日志显示 `remote none`。`.github/workflows/` 中存在 workflow 并不等于 CI 已运行。

推荐使用 GitHub 私有仓库。用户需要确认：

- 远端平台；
- 仓库名称；
- 仓库可见性；
- 远端 URL；
- 是否允许 Claude 添加 `origin` 并首次 push。

Claude 在得到明确授权后才可以添加 remote 或 push。首次 push 后必须确认：

- 仓库内容不含 `.env`、证书、密钥、安装包、数据库文件或构建产物；
- CI 在远端真实触发；
- Actions 中的前端和后端检查全部通过；
- release workflow 在 ACR 未配置时只构建、不误推送、不误部署；
- `main` 可根据需要启用 PR 与 CI 必须通过的保护规则。

## 3.2 ACR 信息与准备

目标保持不变：

- Region：`cn-shanghai`；
- Namespace：`onenovalab`；
- Repository：`portal-web`；
- Repository：`api`。

用户需要从阿里云 ACR 控制台提供或确认：

- 控制台“访问凭证/操作指南”显示的真实 Registry Host；
- `onenovalab` 命名空间已创建；
- `portal-web`、`api` 两个仓库已创建；
- 使用个人版还是企业版实例；
- ACR 登录用户名已经可用。

密码不要发到聊天。由用户在 GitHub 仓库设置中配置：

- `ACR_REGISTRY`
- `ACR_USERNAME`
- `ACR_PASSWORD`

如果 workflow 当前把 `ACR_REGISTRY` 定义为 Secret，就沿用现有契约；后续若改为非敏感 Variable，必须同步修改 workflow 和文档。

Claude 随后执行：

1. CI 全检查；
2. release workflow 构建两个镜像；
3. 使用版本号和 Git SHA 双标签；
4. push 到两个真实 ACR 仓库；
5. 从 ACR 重新 pull；
6. 对比远端与本地 digest；
7. 用已推送镜像再次运行 Compose；
8. 记录可用于生产部署的不可变版本或 digest。

生产 Compose 不应只依赖可变的 `latest` 标签。

## 3.3 OSS 信息与准备

生产下载必须使用浏览器可访问的 OSS Endpoint。不要把只允许 ECS 内网访问的 Endpoint 放进返回给浏览器的 302 地址。

用户需要提供或确认：

- OSS Region；
- 浏览器可访问的 OSS Endpoint；
- Bucket 名称；
- Bucket 为私有读；
- 是否启用阻止公共访问；
- 安装包 Object Key 前缀，例如 `releases/`；
- 是否已有自定义下载域名；没有也不阻塞首次验证；
- 一个无敏感内容的私有测试对象及其 Object Key。

建议测试对象：

```text
releases/verification/onenova-oss-check.txt
```

AccessKey ID、AccessKey Secret 不得粘贴到聊天、提交到 Git 或写入普通文档。建议创建专用 RAM 身份并使用最小权限：

- 下载签名服务只授予目标 Bucket/前缀所需的读取权限；
- 如果后续后台需要上传，上传权限单独评估；
- 不授予不需要的全 OSS 管理权限；
- 生产凭据只进入受保护的服务器 Secret/环境文件；
- GitHub CI 当前不需要 OSS AccessKey，不要为了方便把它加入 CI。

## 3.4 OSS 真实验收

Claude 在获得非敏感配置且用户已安全放置凭据后，必须完成：

1. API 对测试资产生成下载票据；
2. API 返回 302；
3. `Location` 指向预期 OSS 主机；
4. 跟随签名 URL 返回 200；
5. 下载内容大小和 SHA-256 与记录一致；
6. 中文文件名和 `Content-Disposition` 正确；
7. 非法 Object Key 仍被拒绝；
8. 无权限或不存在对象的错误行为明确；
9. 短时效过期后链接不能继续使用；
10. ECS/API 日志证明 API 只签发票据，没有转发完整安装包字节；
11. 生产配置使用 `Redirect`，本地开发才允许 `InternalAccel`。

签名失败时：

- 不得把 Bucket 改成公共读；
- 不得延长到不合理的超长有效期来掩盖问题；
- 记录 OSS 返回的 ErrorCode、RequestId 和 HostId，但不要记录完整签名 URL；
- 依次核对 Endpoint、Region、Bucket、时钟、Canonical Resource、编码和权限；
- 如果自维护签名实现与真实 OSS 不兼容，优先评估官方 SDK 的预签名能力，避免长期维护脆弱的自定义签名算法。

## 3.5 T0.8 验收门槛

- [ ] Git 远端已确认并在用户授权后 push；
- [ ] 远端 CI 真实运行且全部通过；
- [ ] ACR 三项 Secret 已安全配置；
- [ ] 两个镜像真实 push 到 ACR；
- [ ] 从 ACR pull 后完整 Compose 通过；
- [ ] 镜像版本与 digest 已记录；
- [ ] 私有 OSS 测试对象经 API 302 后下载成功；
- [ ] OSS 下载大小与 SHA-256 正确；
- [ ] 过期、非法 Key、无权限场景均有真实结果；
- [ ] 没有凭据、完整签名 URL或安装包进入 Git/CI 日志。

---

# 4. T0.9：生产部署、回滚和灾难恢复

生产部署必须使用 ACR 中已经在本地验证过的同一镜像，不得在 2 GiB ECS 上构建。

## 4.1 部署前必须完成

Claude 先编写并让用户审查部署计划，至少包括：

- 当前 `/opt/onenovalab/docker-compose.yml` 备份；
- 当前 `/opt/onenovalab/nginx` 备份；
- 当前静态首页和维护页备份；
- `/etc/letsencrypt` 的安全备份方式；
- 新的生产环境文件路径和权限；
- PostgreSQL 数据卷位置；
- 数据库初始化和 migration 的唯一执行方式；
- 四个服务的 CPU/内存预算；
- 新镜像版本和 digest；
- 健康检查命令；
- 回滚命令；
- 预计中断窗口；
- 验证失败时的停止条件。

生产环境文件不得进入 Git。建议只允许 root 或部署账号读取。

## 4.2 部署原则

1. 先备份，再拉取镜像；
2. 先验证 Compose 渲染和 Nginx 配置，再变更运行中服务；
3. 不先删除当前可工作的 Nginx；
4. 保证应用失败时 Nginx 仍能提供 HTTPS 和维护页；
5. PostgreSQL 端口不映射到公网；
6. 应用数据库用户不是 `postgres` 超级用户；
7. migration 必须只有一个明确执行者，不允许多个容器并发执行；
8. 先部署基础骨架并验证，再导入真实产品数据；
9. 部署失败立即按已演练的步骤回滚，不在生产机器上临时改代码；
10. 用户明确授权后才执行真实生产变更。

## 4.3 生产验收

至少验证：

- `https://onenovalab.com/` 返回正式 portal-web；
- `https://www.onenovalab.com/` 行为符合既定重定向策略；
- `https://onenovalab.com/api/health` 返回 200；
- `https://onenovalab.com/api/health/ready` 返回 200；
- `https://onenovalab.com/health` 返回 404；
- `/admin` 由 portal-web 提供；
- HTTPS 证书链正常；
- ASP.NET Core 在反向代理后识别正确的 scheme、host 和客户端地址；
- 停止 portal-web 或 api 时，Nginx 仍在线且维护页/错误行为符合设计；
- 重启整套 Compose 后数据卷保持；
- 服务器重启后容器按预期恢复；
- OSS 下载仍为 302 直达 OSS；
- 日志中不出现密码、AccessKey、数据库连接串或完整签名 URL；
- 2 核 2 GiB ECS 没有持续 OOM、swap 风暴或磁盘快速增长。

## 4.4 回滚验收

必须真实演练一次：

1. 从当前版本切到一个可识别的测试版本；
2. 触发回滚；
3. 恢复上一不可变镜像版本；
4. 恢复 Nginx/Compose 配置；
5. 验证首页、API、数据库和 HTTPS；
6. 记录用时、失败点和改进项。

没有回滚演练，不能把生产部署链路标记为完成。

---

# 5. T0.10：上线后的 P0 运维闭环

## 5.1 HTTPS 证书自动续期

当前证书到期时间记录为 `2026-10-23 16:25:29 UTC`，且现有签发方式为手动 DNS-01。必须在到期前完成：

- 火山引擎 TrafficRoute DNS API 或其他可审计的自动 DNS-01 方案；
- 凭据最小权限；
- `certbot renew --dry-run` 或等价演练；
- 续期成功后的 Nginx reload；
- 到期天数告警；
- 自动化失败时的人工兜底 runbook。

不得等到临近到期再首次验证。

## 5.2 PostgreSQL 备份恢复

必须定义并验证：

- 自动备份频率；
- 保留周期；
- 备份加密；
- 备份存放位置；
- 磁盘空间告警；
- 从备份恢复到隔离数据库；
- 恢复后表结构和关键记录校验；
- RPO/RTO 的初始目标。

只生成备份文件、不做恢复演练，不算完成。

## 5.3 最小运维能力

至少建立：

- 容器重启和健康状态检查；
- 磁盘、内存、负载和 OOM 检查；
- Nginx 4xx/5xx、API 异常和 PostgreSQL 错误检查；
- 日志轮转与保留；
- OSS/ACR 凭据轮换说明；
- 依赖和基础镜像升级流程；
- 生产变更记录。

暂不在 2 GiB ECS 上部署重型监控套件。

## 5.4 T0.10 验收门槛

- [ ] 证书自动续期经过演练；
- [ ] 续期后 Nginx 自动 reload 已验证；
- [ ] 证书到期告警可用；
- [ ] PostgreSQL 自动备份可用；
- [ ] PostgreSQL 隔离恢复演练成功；
- [ ] 日志轮转和资源检查可用；
- [ ] 生产 runbook 与实际环境一致。

---

# 6. 基础设施闭环后再进入 M1

T0.7～T0.10 完成后，下一业务阶段才是：

1. `users`、`identities`、`roles`、`user_roles`；
2. 仅管理员登录，不开放公众注册；
3. 产品分类、产品、产品版本和下载资产元数据；
4. 管理后台 CRUD；
5. 产品、版本、下载中心的只读公开 API；
6. OSS 上传/发布流程；
7. 下载日志和计数的一致性策略；
8. Testcontainers 与 OpenAPI 类型生成；
9. 真实首页、产品中心和下载中心。

进入 M1 前，Claude 应另写一份数据库模型与管理员认证威胁模型供审查，不能只按页面倒推数据库。

---

# 7. 用户需要单独完成和提供的事项

这是用户个人待办，与 Claude 可自行编码的事项分开。

## 7.1 现在立即需要

- [ ] 重启 Windows；
- [ ] 启动 Docker Desktop 并等待 Engine 就绪；
- [ ] 在 `I:\onenovalab.com` 执行 WSL、Docker 和验证脚本命令；
- [ ] 把完整输出交给 Claude。

## 7.2 ACR

- [ ] 在阿里云确认或创建 `cn-shanghai` 的 ACR；
- [ ] 确认 Namespace：`onenovalab`；
- [ ] 确认 Repository：`portal-web`、`api`；
- [ ] 复制控制台显示的真实 Registry Host；
- [ ] 确认 ACR 登录用户名；
- [ ] 自己在 GitHub Secrets 中填写 ACR 密码，不在聊天中发送。

## 7.3 OSS

- [ ] 创建或确认私有 Bucket；
- [ ] 提供 Region、浏览器可访问的 Endpoint、Bucket 名称；
- [ ] 确认阻止公共访问；
- [ ] 确认 Object Key 前缀；
- [ ] 上传一个无敏感内容的私有测试对象并提供 Object Key；
- [ ] 创建最小权限 RAM 身份；
- [ ] 在 Claude 指导下把凭据安全放到本机/服务器环境文件，不发到聊天。

## 7.4 Git 远端

- [ ] 决定使用 GitHub 或其他平台；
- [ ] 建议创建私有仓库；
- [ ] 提供远端 URL；
- [ ] 明确是否授权 Claude 添加 `origin` 并首次 push；
- [ ] 在远端配置 ACR Secrets。

## 7.5 到生产部署时再需要

- [ ] 确认允许部署的时间窗口；
- [ ] 确认 Claude 是否获得执行服务器命令的授权；
- [ ] 确认生产环境 Secret 已由用户安全放置；
- [ ] 部署前确认备份位置和回滚方案；
- [ ] 部署、回滚、数据库或 DNS 操作分别明确授权。

---

# 8. 用户回传信息模板

可以把下面模板中的非敏感值填写后交给 Claude。所有密码、Token、AccessKey Secret、SSH 私钥保持空白，不要发到聊天。

```text
[Docker]
wsl --version:
wsl --status:
wsl -l -v:
docker version:
docker compose version:
verify-local-docker.ps1:

[Git Remote]
Platform:
Repository visibility:
Remote URL:
允许 Claude 添加 origin 并首次 push: 是/否

[ACR]
Instance type:
Region: cn-shanghai
Registry Host:
Namespace: onenovalab
Repository 1: portal-web
Repository 2: api
ACR username 已可用: 是/否
GitHub Secrets 已配置: 是/否

[OSS]
Region:
Browser-accessible Endpoint:
Bucket:
Private bucket: 是/否
Block public access: 是/否
Object Key prefix:
Verification object key:
Custom download domain: 无/有（只填域名）
RAM 最小权限凭据已安全放置: 是/否
```

---

# 9. 下一次 Claude 回复必须采用的格式

Claude 收到用户信息后，先只处理当前阶段，并按以下结构回复：

```text
1. 当前阶段
2. 已收到的真实输入
3. 仍缺少的输入
4. 本次将执行的操作
5. 实际执行结果（命令、退出码、关键输出）
6. 发现的问题与修复
7. Git diff 与测试结果
8. 当前阶段验收清单
9. 下一次只需要用户做什么
10. 明确未验证项
```

如果 T0.7 失败，继续修复 T0.7，不得把 ACR、OSS 或生产部署混在同一轮里制造进度假象。

---

# 10. 当前一句话决策

> 先重启并完成本机 Docker 全链路实证；然后建立 Git 远端并让 CI 真正运行；再用真实 ACR 和私有 OSS 完成镜像与下载链路验证；最后在有备份、有维护页、有回滚演练的前提下部署生产，随后立即补齐证书续期和 PostgreSQL 恢复能力。
