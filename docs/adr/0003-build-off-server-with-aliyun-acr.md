# ADR-0003: 镜像在开发机/CI 构建，经阿里云 ACR 分发

- 状态：已接受
- 日期：2026-07-26
- 决策者：产品负责人

## 背景

生产服务器 2 核 / 2 GiB 内存 / 3 Mbps 带宽。Next.js 生产构建峰值内存通常在 1.5–2.5 GB，`dotnet publish` 也在 GB 级。在该机型上执行完整构建极可能 OOM，并会与线上服务争抢 CPU 与内存。

若服务器为突发性能实例（t5/t6 系列），持续高 CPU 还会耗尽 CPU 积分并被限速，使构建更慢、影响面更大。

服务器位于中国大陆，从 GHCR 等境外镜像仓库拉取速度不稳定。

## 决策

**构建与运行分离**：

```
Windows 开发机 / GitHub Actions
   └─ docker build --platform linux/amd64
        ├─ onenovalab-portal-web:<version>
        └─ onenovalab-api:<version>
              │ docker push
              ▼
        阿里云 ACR（registry.cn-<region>.aliyuncs.com/onenovalab/*）
              │ 服务器 docker pull
              ▼
        阿里云 ECS —— 只负责拉取与运行
```

明确要求：

1. 生产服务器**不长期保存完整开发环境**（不装 Node.js、.NET SDK、源码工作区）。
2. 日常更新**不在服务器执行前端构建**。
3. **构建与运行时不得混在同一生产容器**：两个 Dockerfile 均为多阶段，运行镜像只含产物 —— 前端用 Next.js `output: 'standalone'` + `node:22-alpine`，后端用 `mcr.microsoft.com/dotnet/aspnet:10.0-alpine`（非 SDK 镜像）。
4. 镜像仓库选**阿里云 ACR**（与 ECS 同地域，可走内网端点，拉取快且不计公网流量）。
5. 过渡期允许服务器执行**一次性**构建（见下方应急流程），但不作为常态方案。

## 应急流程（仅限一次性，且强烈不推荐用于前端）

若必须在服务器构建：

1. 临时把 Swap 提升到 4 GB；
2. `docker compose stop` 停掉 api 与 web 容器，释放约 600 MB；
3. 构建时限制内存：`NODE_OPTIONS=--max-old-space-size=1024`；
4. 构建完成后立刻恢复 Swap 与服务，并 `docker image prune`。

即便如此，Next.js 构建仍有 OOM 风险。**后端 `dotnet publish` 的风险显著低于前端**，如需妥协，优先只在服务器构建后端。

## 理由

- 服务器内存无法支撑构建，这是物理约束，不是偏好。
- ACR 与 ECS 同地域内网拉取，速度与稳定性远优于境外仓库。
- 运行镜像不含 SDK 与源码，体积更小、攻击面更小、启动更快。
- 构建产物可复现、可回滚 —— 回滚只需 `docker pull` 上一个 tag。

## 放弃的方案

| 方案 | 放弃原因 |
|---|---|
| 服务器 `git pull` + 本地构建（常见小项目做法） | 内存不足；构建期间服务不可用；无法回滚 |
| GHCR / Docker Hub | 大陆拉取不稳定 |
| 服务器直接跑源码（无容器） | 与蓝图 §11 容器化要求冲突；依赖管理混乱 |

## 后果

**正面**：服务器职责单一；部署快且可回滚；生产环境无 SDK 与源码。

**负面**：
- 需要维护 CI 流水线与 ACR 凭据（`docker login` 凭据存服务器 `~/.docker/config.json`，需纳入备份与轮换）。
- 首次发布前必须先跑通镜像构建与推送，M0 阶段不能省略这一步。
- Windows 构建必须显式指定 `--platform linux/amd64`。

## 推翻条件

服务器内存升级到 8 GB 以上后，可考虑在服务器构建后端以简化流程；**前端构建在任何情况下都建议保持在 CI**。
