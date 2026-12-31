# 文档导航

先按[交接手册](HANDOFF.md)确认 GitHub main 的实时提交。以该提交为准读[规则](../AGENTS.md)、[开发总纲](DEVELOPMENT.md)、[进度](PROGRESS.md)、[交接](HANDOFF.md)。下面按问题划分资料，避免多个文档同时维护同一结论。

| 问题 | 维护位置 | 什么时候更新 |
| --- | --- | --- |
| 平台服务谁，为什么做 | [产品方向](product-direction-and-commercialization.md) | 产品负责人确认方向或优先级改变 |
| 现在能用什么，哪里还没确定 | [进度](PROGRESS.md) | 合并重要功能、获得证据、关闭风险 |
| 代码和数据怎么组织 | [开发总纲](DEVELOPMENT.md) | 新边界、入口、存储或验证步骤落地 |
| 新文件放哪、旧文件怎么清理 | [仓库目录](REPOSITORY.md) | 目录、运行依赖或维护边界发生变化 |
| 新人如何复现、排错和交接 | [交接手册](HANDOFF.md) · [任务模板](templates/handoff.md) | 交付方式或故障处理改变 |
| 产品叫什么，如何接入 | [注册表](product-registry.md) · [词典](naming-dictionary.md) · [接入步骤](product-integration-plan.md) | 名称、slug、主题、入口或交付方式变更 |
| 学做爸妈怎么验收 | [家庭功能规格](prd/family.md) | 计算口径、数据、交互、权限调整 |
| 分享与问答如何分模、彩排 | [社区规格](prd/community.md) · [ADR-0026](adr/0026-community-models-and-browser-rehearsal.md) · [二次复核](reviews/community-recheck-summary-2026-12-31.md) | 内容模型、演示开关、人物或浏览器存储变化 |
| 为什么这样选 | [架构决策](adr/README.md) | 重大取舍写新 ADR，旧记录标明替代范围 |
| 版本和发布怎么核对 | [技术版本](technology-version-matrix.md) · [运行手册](runbook/README.md) | 依赖、环境、CI、回滚方式变更 |
| 旧方案、审查和历史证据在哪里 | [归档索引](archive/README.md) · [审计](audit/) · [评审](reviews/) · [设计稿](design/) | 历史资料标日期，避免当成当前计划 |

## 冲突怎么处理

1. **目标**看产品负责人最新确认的范围。提案、旧任务书、示例和远期愿景不自动授权实施。
2. **约定**看正式名称、稳定 ID、适用的 ADR 与产品规格。名称和业务含义冲突时记录差异，不能擅自改名或把现状写成已批准决定。
3. **实现**看目标提交的代码、锁文件、迁移与测试。**线上状态**另查部署记录、实际配置及页面。测试通过、镜像已推送和用户可见分别登记。
4. **历史**只帮助追溯原因。发生矛盾时在[进度](PROGRESS.md)列出待确认项，修正相应主文档，保留历史证据。

## 文档维护

新功能规格放 `prd/`，工程选择放 `adr/`，设计评审稿放 `design/`，操作步骤放 `runbook/`，一次性历史方案放 `archive/`。根目录保留导航、统一规则和项目原始蓝图。不要把第三方资源中的 README 当成全站规则。

提交前运行 `node docs/check.mjs` 检查本地文档链接、ADR 索引、主题名称及副标题和关键配置版本。检查不访问外网，不验证页面实时状态或 Markdown 锚点。
