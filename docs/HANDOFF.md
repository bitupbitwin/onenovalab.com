# OneNova Lab 交接手册

## 先确定共同基准

开发与交接以 [GitHub main](https://github.com/bitupbitwin/onenovalab.com/tree/main) 为准。每次接手、跨会话继续、合并前和交付时都重新核实。记录本次核对时间和完整提交号，不要把某个 SHA 永久写成最新版。

**旧副本没有脚本或根规则时**，先确认 origin 指向 `bitupbitwin/onenovalab.com`，再运行 `git ls-remote --exit-code origin refs/heads/main`。也可在 GitHub 查看 [main 最近提交](https://github.com/bitupbitwin/onenovalab.com/commits/main/)，打开对应提交的文件树，按同一 SHA 读取 AGENTS.md、开发总纲、进度、产品方向及交接手册。只有本地缺文件不能判定主仓库缺文件。

在工作副本根目录使用 [.node-version](../.node-version) 指定的 Node，执行[只读检查](check-baseline.mjs)。不安装依赖，不自动 fetch、切换分支、合并或清理。

```bash
git status -sb
git branch -vv
git log -3 --oneline
node docs/check-baseline.mjs
```

| 结果 | 下一步 |
| --- | --- |
| 0，提交相同且工作区干净 | 可从已核实的提交建任务分支。若处于 detached HEAD，编辑前先建分支 |
| 0，任务分支已包含 main 且干净 | 可以继续该任务，独有提交仍需审阅。不能称为已合并 |
| 1，有本地改动或本地 main 领先 | 保留暂存、未暂存、未跟踪文件和独有提交。核对来源，分开处理。新任务可用独立 worktree |
| 1，落后或分叉 | 先核对双方差异。分叉时保留双方提交，在任务分支整合并复测 |
| 2，未核实或历史不足 | 核对仓库、证书、权限及历史。通过 GitHub 接口或网页核实实时 SHA，必要时用 GitHub Compare。无法核实时记录限制，不用缓存替代 |

### 需要更新工作副本时

仅在允许同步时执行以下命令。先在本机用 `git remote get-url origin` 确认仓库，勿把含凭据的地址贴入日志。推送前也检查 `git remote get-url --push origin`。严格只读任务跳过本节。

```bash
git fetch origin
git rev-parse HEAD origin/main
git rev-list --left-right --count HEAD...origin/main
node docs/check-baseline.mjs
```

fetch 失败时停止这组操作。左侧为本地独有提交数，右侧为远端独有提交数。先确认 origin/main 与刚核实的实时 main SHA 一致。浅克隆历史不足时补齐历史或用 GitHub 比较。按场景单选操作。

- 当前分支为 main，工作区干净、无本地独有提交且仅落后时，执行 `git merge --ff-only origin/main`，随后重跑检查。
- 需要保留旧现场时，可从已核实的提交另开目录。示例为 `git worktree add -b feat/new-task ../onenova-new-task origin/main`。使用未占用的分支名和新目录，在新目录复查后再工作。旧副本中的材料逐项比对，不自动搬运或删除。
- 已有任务分支时，用 `git log --oneline --left-right HEAD...origin/main` 核对双方变化。按任务范围整合，复测受影响部分。不要自动 pull、stash、强推、硬重置或清理。

合并前复查主分支，期间若有变化先审查新增差异。合并后以 GitHub 返回的实际提交重新核对工作副本，压缩合并可能生成新的 SHA。按[任务模板](templates/handoff.md)交接。单个工作区通过不代表其他机器同步或正式站已部署。

## 前十五分钟

1. 读[根规则](../AGENTS.md)、[进度](PROGRESS.md)和[产品方向](product-direction-and-commercialization.md)，核实未合并 PR 和最近的 [Actions](https://github.com/bitupbitwin/onenovalab.com/actions)。
2. 从[开发总纲](DEVELOPMENT.md)找到相应页面、API、数据归属与测试。把需求翻译成一个用户操作、一条预期结果和一条不能破坏的旧行为。
3. 涉及线上行为时访问公开入口核对最新部署。家庭相关任务先读[功能规格](prd/family.md)。确认改动仅涉及文档、应用代码还是运行配置，再选择验证范围。

### 当前本地社区彩排交接

- 分支 `feat/community-rehearsal` 建自核实的 `b7bccf4db78cfbb67b0c0c5b1b28a4fa4d3c58bd`；交付前仍须重新检查实时 main。提交和 CI 结果见 [PR #48](https://github.com/bitupbitwin/onenovalab.com/pull/48)。尚未合并或部署。
- 阅读[社区规格](prd/community.md)、[ADR-0026](adr/0026-community-models-and-browser-rehearsal.md)、[验收报告](reviews/community-rehearsal-2026-12-31.md)和[二次复核小结](reviews/community-recheck-summary-2026-12-31.md)。报告含 15 个场景、18 张截图、数据边界、搜索证据和推荐体验顺序；小结单独记录二次复核修正与保留差异。
- 演示预览使用 `NEXT_PUBLIC_SITE_ENV=development NEXT_PUBLIC_COMMUNITY_DEMO=true`；只读默认访客，四人物及动态数据存于 `onenova.community.demo.v2`。恢复演示不得触碰真实手记、收藏或常用模块。
- 阶段 0 已在隔离 Linux 使用 Node 22.22.3、pnpm 9.15.0 和冻结锁文件完成生产及演示完整构建：生产 107/107 页、演示 147/147 页，含 standalone 与 PWA。生产 standalone 冒烟确认官方内容正常、虚拟详情和人物页 404。Windows 本机 standalone 复制依赖链接仍失败。
- PR #48 已创建。负责人已批准主题广场统一搜索和本机正文编辑器后续完善，不阻碍本次 PR，验收标准记录在[进度待办](PROGRESS.md)。首版 `fb19460` 的三项 CI 通过。修订后按最新提交复查 CI，Docker 镜像和正式发布另行验证。

### PR #48 回归

在隔离的本机服务运行[浏览器检查](../scripts/reviews/community-smoke.py)。使用安装了 Playwright 和 Chromium 的 Python 环境，也可用 `CHROMIUM_PATH` 指定本机 Chromium。只连接本机端口，使用新的浏览器上下文和虚构文字。

1. 使用 `NEXT_PUBLIC_SITE_ENV=production` 构建并启动。执行 `python scripts/reviews/community-smoke.py production --port 3000`，核对首页入口、旧分享、收藏与虚拟路由 404。可在隔离构建额外将演示开关设为 true 检查误配置，勿修改生产模板。
2. 在另一工作副本或停服后切换为显式开发环境并开启演示，重新构建并启动。执行 `python scripts/reviews/community-smoke.py demo --port 3000`，核对换人和重置后的表单。不要复用另一配置的构建目录。
3. 真实收藏仍在 `onenova-stories-saved-v1`。读取失败不覆盖。彩排只写自己的 v2 状态，切换人物会放弃当前未提交的彩排表单。

## 去哪里复现

| 现象 | 第一处检查 | 继续定位 |
| --- | --- | --- |
| 搜不到主题或模块 | `features/space/catalog.ts` 的 ID、别名与 `matchModules`；社区搜索另查 `community/search.ts` | 产品场景、专用分组、用户身份、旧 ID |
| 虚拟人物或问答没有出现 | 核对 `NEXT_PUBLIC_COMMUNITY_DEMO=true` 且 `NEXT_PUBLIC_SITE_ENV` 明确为 `development` 或 `staging` | 虚拟详情不生成是关闭时的预期。不要写入生产数据库或改动站长权限来“修复” |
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
