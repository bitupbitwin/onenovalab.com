# 股票服务器运行包

运行形态：网站/API（ASP.NET Core）负责私有登录与 PostgreSQL 队列；本目录的 Python 工作者通过内部 HTTP 领取任务。三种引擎串行运行，不启动上游 Web/Streamlit 服务，不开放公网端口。

## 来源

- structure-scanner：产品负责人本地项目快照；来源提交见 sources.json。本地源码未附独立 LICENSE，不声称它采用 MIT。
- trading-agents：simonlin1212/TradingAgents-astock，本地 0.5.14 快照，Apache-2.0；LICENSE 保留在 engines/trading-agents。
- stock-analysis：AdvancingTitans/stock-analysis，本地 5.0.0 快照，MIT；LICENSE 保留在 engines/stock-analysis。

只复制执行需要的代码和配置；不复制 .env、虚拟环境、日志、行情缓存或个人报告。版本来源见 sources.json；Linux 依赖固定在 requirements-*.lock.txt，基础镜像固定 digest。每次发布还应以最终镜像 digest 锁定部署。

## 构建

```powershell
docker build --platform linux/amd64 --provenance=false -f services/stock-worker/Dockerfile -t onenovalab-stock-worker:release .
```

也可运行 GitHub Actions 的 Stock worker image；此流程只构建和推送工作镜像，不自动操作生产服务器。

## 限制与费用

- 初期 512 MiB 内存、0.5 CPU、64 PID、128 MiB 临时目录；内存不足可能终止任务，必须在问题清单中记录真实结果。
- 全局单任务；最多 3 个未完成任务、每天 10 个任务，其中大模型最多 5 个（UTC 日期）。
- 15 分钟执行时限，90 秒租约；断线/崩溃不自动重新运行付费模型。
- 单份报告最多 512 KiB，保留 15 天；只显示纯文本，下载 Markdown。
- 大模型设置 2048 输出 token / 步与 48 层图递归上限；这不是精确金额上限。供应商费用限制由负责人在供应商控制台另行配置。
- STEM / 本地大模型 / GPU 推理均未引入。STOCK_LLM_ENABLED=true 且显式填写供应商和模型后才开放大模型方法；相应密钥仅填写服务器 env/stock-worker.env。
- 工作器 API 密钥与网页登录密码分开，用户密码是 PBKDF2-HMAC-SHA256 / 600000 次；Cookie 为 HttpOnly、SameSite=Strict，生产 Secure。API 容器重建后可能需要重新登录。

生产初始化和启动步骤见[部署手册](../../docs/runbook/stock-pilot-deploy.md)。历史问题见[9 月快照](../../docs/archive/reviews/remaining-work-2026-09-27.md)，当前状态见[项目进度](../../docs/PROGRESS.md)。
