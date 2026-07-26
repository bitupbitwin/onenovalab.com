# ADR-0011: 基础镜像镜像化到 ACR，不从 Docker Hub 拉取

- 状态：已接受
- 日期：2026-07-26
- 决策者：产品负责人

## 背景

首次部署的阶段 7（启动 PostgreSQL）**连续失败 4 次**：

```
failed to resolve reference "docker.io/library/postgres@sha256:742f40ea…"
HEAD https://yz4nyvxr.mirror.aliyuncs.com/… : 500 Internal Server Error
```

排查结论：

- **不是** env、权限或 PostgreSQL 配置问题
- 服务器 Docker 配置了阿里云 Docker Hub 镜像加速器（`*.mirror.aliyuncs.com`）
- **加速器无法解析 Docker Hub 镜像的 digest 引用** —— 对 `@sha256:` 形式的 manifest HEAD 请求返回 500

这不是偶发故障，是加速器的固有限制：它本质是拉取代理，对按 digest 寻址的 manifest 支持不完整。

同时存在两条不可动的约束：

- **不得重启 Docker daemon** —— 线上 nginx 正运行在 Docker 中，重启会中断公网服务
- **不得去掉 digest 改用浮动标签** —— 那会丢掉「生产跑的就是验证过的那个字节镜像」这一保证

## 决策

把生产所需的基础镜像**镜像化到已有的 ACR 命名空间 `onenovalab`**，服务器只从 ACR 拉取：

| 新增私有仓库 | 内容 | 用于 |
|---|---|---|
| `onenovalab/postgres` | PostgreSQL 17.10（linux/amd64） | 阶段 7 |
| `onenovalab/nginx` | nginx 1.31.3（linux/amd64） | 阶段 13 |

**nginx 一并处理**，否则阶段 13 会撞上同一个问题 —— 而那时正处在流量切换窗口，失败代价远高于现在。

### 镜像化方式：复制，不重建

用 `docker buildx imagetools create` 做 registry 间复制，或本地 `docker tag` + `docker push`。两者都**只搬运既有层，不触发任何构建**，内容与 Docker Hub 上验证过的完全一致。

### digest 必然改变，且必须重新采集

Docker Hub 上 `postgres:17.10-alpine` 与 `nginx:1.31.3` 的现有 digest 是**多架构索引**的 digest（各含 **16 个子清单**）。镜像化到 ACR 后只保留 `linux/amd64` 单平台 manifest，**digest 必然不同**。

> 这不是"内容变了"，是 manifest 结构从索引变成单平台。层内容逐字节一致。

因此：

- 生产 compose 用 `${NGINX_DIGEST}` / `${POSTGRES_DIGEST}` 变量承载 digest（与 `portal-web` / `api` 一致）
- 实际值在推送后用 `docker buildx imagetools inspect` 采集并写入 `.env`
- **绝不能沿用 Docker Hub 的 `sha256:742f40ea…` / `sha256:5a88c9c4…`**，那样 ACR 上根本不存在该 digest，拉取会直接失败

## 理由

- **不需要改动服务器 Docker 配置**，因而不需要重启 daemon，线上 nginx 不受影响
- ACR 与 ECS 同在 `cn-shanghai`，拉取走内网，比 Docker Hub 更快更稳
- 与 ADR-0003「服务器只拉取不构建」一致，只是把基础镜像也纳入同一分发渠道
- 基础镜像不再受 Docker Hub 可用性、限流与加速器实现质量影响
- digest 钉死的保证完整保留

## 放弃的方案

| 方案 | 放弃原因 |
|---|---|
| 移除加速器配置并重启 Docker | **必须重启 daemon**，会中断正在服务的 nginx |
| 改用浮动标签 `postgres:17.10-alpine` | 丢掉不可变保证；且加速器对 tag 的解析同样可能返回旧内容 |
| 在服务器上 `docker load` 离线镜像包 | 需经 3 Mbps 带宽上传约 400 MB，且每次升级都要重来 |
| 换用其他公共加速器 | 引入新的不可控外部依赖，问题性质不变 |
| 只镜像化 postgres，nginx 到阶段 13 再说 | 把同一个已知故障推迟到流量切换窗口，代价更高 |

## 后果

**正面**：不重启 daemon；拉取走同地域内网；基础镜像与应用镜像同一分发渠道、同一套凭据；digest 保证不变。

**负面**：
- ACR 个人版存储配额需容纳两个基础镜像（约 240 MB + 424 MB），需关注配额与自动清理策略
- 基础镜像升级多一步「镜像化」操作，必须同步更新 `.env` 中的 digest
- **ACR 成为单点**：ACR 不可用时服务器无法拉取任何镜像。缓解：镜像一旦拉到本地就会缓存，仅影响首次部署与升级
- 上游安全更新不会自动流入，需主动重新镜像化（已列入运维待办）

## 推翻条件

- 服务器改为不使用 Docker Hub 加速器（需重启 daemon，应在维护窗口进行），且 Docker Hub 直连稳定
- 迁移到支持 digest 解析的镜像源

即便如此，**继续从 ACR 拉取仍是更优解** —— 同地域内网、可控、与应用镜像一致。本 ADR 大概率长期有效。
