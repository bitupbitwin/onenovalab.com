# 运行手册导航

按操作选择手册。日常主站发布、独立服务启用、安装包上架是不同任务。当前生产证据见[进度](../PROGRESS.md)，故障入口见[交接](../HANDOFF.md)。

| 操作 | 指引 | 核对点 |
| --- | --- | --- |
| 同步 GitHub | [协作规则](../../AGENTS.md) · [CI](../../.github/workflows/ci.yml) | PR 检查、合并 SHA、工作区和远端一致 |
| 主站发布 | [发布流程](release-workflow.md) · [自动部署](auto-deploy.md) · [实际工作流](../../.github/workflows/release.yml) | 主分支触发条件、真实 deploy 步骤、镜像 digest、目标页面 |
| 配置和恢复 | [生产环境变量](production-env-vars.md) · [生产 Compose](../../deployment/compose/docker-compose.prod.yml) · [家庭资料](../adr/0023-private-family-planner.md) | 变更前核对挂载、独立备份和恢复能力。不能公开环境文件 |
| 版本和构建 | [版本固定](version-pinning-policy.md) · [本地 Docker](local-docker-build.md) · [版本矩阵](../technology-version-matrix.md) | 锁文件、构建上下文、实际版本 |
| 镜像仓库 | [ACR](acr-image-registry.md) · [基础镜像镜像化](mirror-base-images-to-acr.md) | 区分历史首次初始化与当前环境 |
| 运维 | [TLS](tls-certificates.md) · [容量与 Swap](server-memory-and-swap.md) | 先读实际证书与资源状态，再判断是否需要变更 |
| 发布安装包 | [上架流程](publish-a-release.md) | OSS、SHA-256 与下载跳转 |
| 工具集成 | [第三方工具](open-source-integrations.md) · [AI 模型中心](model-hub-update.md) | 许可、配置开关、独立服务状态 |
| 股票工作器 | [接入](stock-pilot-integration.md) · [容量](stock-pilot-capacity.md) · [部署](stock-pilot-deploy.md) | 单独的[工作流](../../.github/workflows/stock-worker.yml)与凭据范围 |
| 事故复盘 | [批量替换](incident-2026-07-26-bulk-replace.md) · [门户事故](incident-2026-09-portal-web.md) | 历史案例，先核实当前状态，不能照抄旧命令 |

过往的首次部署任务书和清单见[历史发布](../archive/releases/)。首次部署步骤不适用于正在服务的站点。
