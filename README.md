# OneNova Lab · 一新实验室

> 记录自己的生活，借鉴别人的人生，让每一个人少走一些弯路。

OneNova Lab 从真实生活中的问题出发，把个人经历、可复用的清单和工具放在同一个主题下。现阶段以公开访问和传播为主，已有站长账号和访客本机空间。面向大众的注册、公开投稿与付费会员仍在规划中。

[正式站](https://www.onenovalab.com/) · [主题广场](https://www.onenovalab.com/topics) · [学做爸妈](https://www.onenovalab.com/topics/family) · [迎接宝宝](https://www.onenovalab.com/tools/fresh-parents) · [我的](https://www.onenovalab.com/my)

## 接手项目

所有人和 Agent 共用 [GitHub main](https://github.com/bitupbitwin/onenovalab.com/tree/main) 作为开发基准。在仓库根运行 `node docs/check-baseline.mjs`，无需安装项目依赖。脚本只读。旧副本没有脚本时先看 [GitHub 最新交接手册](https://github.com/bitupbitwin/onenovalab.com/blob/main/docs/HANDOFF.md)。

| 你要做什么 | 从这里开始 |
| --- | --- |
| 第一次接手或更换 Agent | [协作规则](AGENTS.md) → [开发总纲](docs/DEVELOPMENT.md) → [交接手册](docs/HANDOFF.md) |
| 决定产品方向 | [用户、增长和商业化边界](docs/product-direction-and-commercialization.md) · [当前进度及待定项](docs/PROGRESS.md) |
| 增加主题、模块或产品 | [接入步骤](docs/product-integration-plan.md) · [产品注册表](docs/product-registry.md) · [命名词典](docs/naming-dictionary.md) |
| 修改育儿和家庭功能 | [学做爸妈规格与验收](docs/prd/family.md) · [家庭存储与恢复](docs/adr/0023-private-family-planner.md) |
| 修改生活分享、问答或虚拟彩排 | [社区规格](docs/prd/community.md) · [ADR-0026](docs/adr/0026-community-models-and-browser-rehearsal.md) |
| 查运行手册与历史决策 | [文档索引](docs/README.md) · [ADR](docs/adr/README.md) · [归档](docs/archive/README.md) |

## 开始开发

从仓库根目录执行。Node 版本见 [.node-version](.node-version)，pnpm 版本见 [packageManager](package.json)。先切换到项目指定的 Node 版本。

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

打开 <http://localhost:3000/topics> 浏览公开模块。需要登录、服务端同步或完整验收时，按[开发总纲](docs/DEVELOPMENT.md)启动 API 和独立的 PostgreSQL。不要用生产资料做开发样本。

## 项目分区

新增文件和清理前先查[仓库目录与清理指南](docs/REPOSITORY.md)。

| 路径 | 职责 |
| --- | --- |
| [apps/portal-web](apps/portal-web/) | Next.js 页面、主题目录、本机记录、工具、学习、PWA |
| [apps/api](apps/api/) | ASP.NET Core、站长会话、数据读写、迁移和测试 |
| [services](services/) · [integrations](integrations/) | 独立工作器、第三方来源与许可 |
| [scripts](scripts/) | CI 护栏、资产校验、维护脚本 |
| [deployment](deployment/) · [工作流](.github/workflows/) | 容器、网关、发布和回退 |
| [docs](docs/) | 当前规范、进度、操作手册与历史资料 |

**合并前先看发布影响。** 主分支的应用变更通常会自动部署。仅改 `docs/**` 或 Markdown 时，通常只跑 CI。以 [Release 触发条件](.github/workflows/release.yml)和实际运行记录为准。

私有项目，保留所有权利。第三方作品遵循各自的许可与署名要求。
