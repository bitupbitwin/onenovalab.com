# OneNova Lab 协作规则

适用于本仓库所有目录。进入子目录前也检查更具体的指引。用户只要求分析时先讨论，授权开发、同步或发布时按相应范围执行。不要把产品愿景当作本次变更清单。

## 接手先核对 GitHub main

所有 Agent 和开发者以 [bitupbitwin/onenovalab.com 的 main](https://github.com/bitupbitwin/onenovalab.com/tree/main) 作为共享开发基准。每台电脑、云端工作区和 worktree 都是独立工作副本。缓存的 `origin/main`、旧交接消息和某台机器的 HEAD 都不能证明当前基准。

1. 接手、继续跨会话任务或合并前，从仓库根运行 `node docs/check-baseline.mjs`。先确认实时 main SHA、当前分支、HEAD 和工作区状态，再解释项目。仅要求只读时不执行 fetch 或写操作。
2. 脚本缺失、工作区有改动、落后、分叉或远端不可达时，按[交接手册](docs/HANDOFF.md)处理。可直接查 [GitHub 根规则](https://github.com/bitupbitwin/onenovalab.com/blob/main/AGENTS.md)并按同一 SHA 阅读文档。无法核实时标记“基准未核实”，只做不依赖最新版本的工作，不宣称缺档、已同步或可合并。
3. 新任务从已核实的 main 建独立分支。延续任务保留原分支与本地工作，核对新增提交后再整合。交付时复查实时 main，分开报告本工作副本、PR 和部署状态。不要为追求一致覆盖其他人的修改。

## 先找准任务

1. 读 [开发总纲](docs/DEVELOPMENT.md)、[当前进度](docs/PROGRESS.md)、[交接手册](docs/HANDOFF.md)。涉及产品取舍时读[产品方向](docs/product-direction-and-commercialization.md)。历史方案只能用于追溯。
2. 运行 `git status -sb`、`git branch -vv`、`git log -3 --oneline`。核对已有分支、未提交工作与近期提交。
3. 先看相关 ADR、当前路由、代码和测试。说明会影响哪些用户、数据和发布流程。发现文档与线上不一致时记录证据，分开写现状与建议。

## 产品边界

- 大主题由产品负责人确定。统一 ID 聚合搜索，用户按需添加模块。保留空空间以及只添加「徐州半马」的路径。移除常用入口必须保留原记录。
- 「迎接宝宝」与「小家计划」在有权限时并列。保持旧链接和阶段顺序，按[家庭规格](docs/prd/family.md)验收。不要添加第二套家庭口令。
- 访客本机数据、站长私有数据、公开内容各自独立。禁止把示例当真实投稿、把个人手记直接公开，或把站长默认资料复制给其他人。
- 先传播和复用，再评估收入。新账号、家庭邀请、对外投稿、埋点、付费或扩大数据可见范围需明确产品决策和验证方案。预留设计不代表本次可以启用。
- 正式产品名、slug、品牌和主题命名遵循[注册表](docs/product-registry.md)及[词典](docs/naming-dictionary.md)。新增正式产品或改名由负责人决定。偏离既定架构、修改命名规则时先写 ADR，保留被替代决策。

## 工程和数据

- 用仓库锁定的版本和冻结锁文件。变更保持聚焦，避免全仓格式化、无关升级、删除未知代码、重写历史或覆盖别人的未提交改动。使用临时分支与可回退的小提交。
- 业务 API 在 ASP.NET Core 的 `/api`。不得创建 Next.js 的 `app/api`。沿用现有路由和服务端鉴权。前端隐藏、站点地图排除、收藏或会员状态都不能替代访问校验。
- 私密数据不得进入 Git、公开静态目录、客户端构建变量、PWA 缓存、索引、日志、截图、PR 或测试夹具。特别保护 `shared/family`、密钥卷、明文备份、真实账单、儿童资料、Cookie 与云凭据。只用虚构样本测试写入。
- 改持久化时同时核对读写双方、迁移、旧备份、版本冲突和恢复。读取失败不得用空状态回写。生产验证默认只读。不要删除数据卷、共享目录或历史迁移。
- 清理前核对 Git 跟踪、构建引用、动态路由、外部消费者、部署和许可。第三方资源即使哈希相同也可能由不同 URL、NOTICE 或清单引用。保留必要授权与版本锁。
- 不在生产机编译，不绕过 TLS、鉴权、依赖告警或 CI。部署、密钥和数据操作按[运行手册](docs/runbook/README.md)执行。

## 完成条件

- 文档变更跑 `node docs/check.mjs`。每次运行 `bash scripts/ci/guardrails.sh` 和 `bash scripts/ci/self-test.sh`，按[开发总纲](docs/DEVELOPMENT.md)补对应测试。区分通过、未跑、跳过和失败。
- 路由、权限、数据归属、产品方向、发布步骤变更时同一 PR 更新对应文档。重要里程碑只写 [PROGRESS](docs/PROGRESS.md)，交接使用[模板](docs/templates/handoff.md)。
- 逐项审查暂存文件并运行 `git diff --cached --check`。提交使用 Conventional Commits。优先 PR。推送前核对是否触发生产，不能把本地提交、PR、合并、构建、部署混称为上线。
- 交付写明实际分支、提交、验证、遗留风险。同步时比较远端真实 SHA、本地 HEAD 和工作树。不得声称已同步无法访问的其他电脑。
