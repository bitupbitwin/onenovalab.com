# OneNova Lab 交接手册

接手者先读[根规则](../AGENTS.md)，再用[进度](PROGRESS.md)确认已落地范围。遇到链接或环境口径冲突时看[文档索引](README.md)。目标是接手者离开原聊天也能验证、修改和交付。

## 前十五分钟

1. 在 [bitupbitwin/onenovalab.com](https://github.com/bitupbitwin/onenovalab.com) 核实默认分支、未合并 PR 和最近的 [Actions](https://github.com/bitupbitwin/onenovalab.com/actions)。本机检查下列命令。保留未提交修改，遇到分叉先看双方提交。
2. 从[开发总纲](DEVELOPMENT.md)找到相应页面、API、数据归属与测试。把需求翻译成一个用户操作、一条预期结果和一条不能破坏的旧行为。
3. 访问公开入口核对最新部署。家庭相关任务先读[功能规格](prd/family.md)。确认改动仅涉及文档、应用代码还是运行配置，再选择验证范围。

```bash
git status -sb
git branch -vv
git log -3 --oneline
git fetch origin
git rev-parse HEAD origin/main
git rev-list --left-right --count HEAD...origin/main
```

最后一行左为本地独有提交，右为远端独有提交。只有工作区干净、本地在 main、无独有提交且仅落后时才考虑 `git merge --ff-only origin/main`。若证书校验失败，保留校验并通过已授权的 GitHub 接口核对远端 SHA 和文件树，修复信任链后再正常拉取。不要用强推、硬重置或全仓清理解决分叉。

## 去哪里复现

| 现象 | 第一处检查 | 继续定位 |
| --- | --- | --- |
| 搜不到主题或模块 | `features/space/catalog.ts` 的 ID、别名与 `matchModules` | 产品场景、专用分组、用户身份、旧 ID |
| 常用入口消失 | 浏览器域名、会话、`usePins.ts` 的读错误 | 本机与站长常用分开存储。不要回写空数组 |
| 手机换设备后手记不见 | 是否同源、同一浏览器配置，是否有手记备份 | 本机手记不随站长登录迁移，禁止先清缓存 |
| 私有页跳登录 | 站长会话、SSR 的内部 API 地址、反代 | 区分未授权、超时、API 配置与家庭数据问题 |
| 家庭保存返回 409 | 停止覆盖，保留当前编辑，私下导出备份 | 重载最新版本、核对差异，包含手册后再保存 |
| 家庭读取返回 503 | 核对文件存在性、挂载、UID、密钥卷和版本 | 不重置库、不重建密钥、不以初始资料覆盖 |
| 域名能打开但功能失败 | `/api/health` 只查存活，`/api/health/ready` 另查数据库 | 再查对应业务接口和可选服务开关 |
| main 已变，站点未变 | 对照触发路径、Release SHA 和实际 deploy 步骤 | 仅文档、发布被跳过、构建失败或缓存应分别判断 |

## 交付与生产

- 生产核验入口为 [www.onenovalab.com](https://www.onenovalab.com/)。主站 Nginx、portal-web、api、postgres 配置在[生产 Compose](../deployment/compose/docker-compose.prod.yml)。运维基准路径为 `/opt/onenovalab`。过往内存、磁盘、证书日期仅是历史快照，容量变更前重新采集。
- 合并前按 [CI](../.github/workflows/ci.yml) 和[本地检查](DEVELOPMENT.md)验证。`docs/**` 与 `**/*.md` 之外的主分支提交可能自动部署，包含删除的路径。PR 合并和手动发布分开判断，不要额外触发重复部署。
- 需要上线时按[发布手册](runbook/release-workflow.md)核对主分支 SHA、镜像 tag 与 digest、实际执行的部署步骤以及公网检查。仅有绿色构建或镜像上传不足以证明已部署。
- [服务器脚本](../deployment/scripts/ci-deploy.sh)按变更目标拉取镜像，API 变化时独立运行迁移。工作流不自动复制 Compose、Nginx 配置、私有文件或密钥卷。目录改变时安排对应运维步骤。
- 上线后依次检查首页、目标路径、旧链接和访问边界。育儿验收路径为 `/topics` → `/topics/family` → `/tools/fresh-parents`。等待会话初始化结束，再判断私人入口。访客与站长应分别验收。不要在正式站写入测试数据。
- 本地回到 main 后，核对远端真实提交与工作树。同步仅指本次访问的仓库副本。交接记录沿用[任务模板](templates/handoff.md)。

## 回退边界

| 变更 | 恢复方法 |
| --- | --- |
| 文档 | 经正常提交或 PR 还原对应文档与引用，避免重写历史 |
| 应用镜像 | 对照历史记录确认上一个可用且未禁用的 digest 和数据兼容性。启动或健康检查失败后先查脚本回滚结果 |
| 迁移 | 迁移失败可能只恢复环境文件。先核实数据库状态，再选择兼容修复、专门的回退迁移或已验证的备份恢复 |
| 服务器配置 | 先审阅 [备份脚本](../deployment/scripts/backup-deployment.sh)覆盖范围，再审阅[恢复脚本](../deployment/scripts/rollback-deployment.sh)的 dry-run。配置备份不能替代业务备份 |
| 家庭数据 | 数据库、匹配的 Data Protection 密钥及私有源文件需单独保护。先隔离恢复并校验可读性与版本，禁止将明文发进 PR 或工单 |
| 本机记录 | 先导出本人数据。旧客户端可能忽略新版字段，切勿通过重写浏览器存储来验证回退 |

## 未决事项

优先核对[待办清单](PROGRESS.md)与负责人本次要求。多人接入、家庭共享、投稿治理和会员是独立设计议题，均需按当前授权逐步推进。
