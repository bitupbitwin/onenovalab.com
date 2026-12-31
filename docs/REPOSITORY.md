# 仓库目录与清理指南

范围为 Git 仓库本身。仓库外的工作区、外部产品源码、私有备份和服务器运行目录有独立生命周期，不要一起清理。根目录中的工作区清单、锁文件、版本文件、编辑器约定、原始产品蓝图、README 和 AGENTS 保留原位。

## 按职责定位

| 区域 | 放什么 | 依赖与边界 |
| --- | --- | --- |
| [apps/portal-web/src/app](../apps/portal-web/src/app/) | App Router 页面、路由、元数据 | URL、深链、静态生成、访问控制。括号分组不进入 URL |
| [features](../apps/portal-web/src/features/) | 按业务组织组件、模型、存储与就近测试 | `space` 管主题和常用，`community` 管分享与问答，`demo` 管隔离虚拟彩排，`pwa` 管真实本机手记，`tools` 管工具 |
| [messages](../apps/portal-web/src/messages/) · [lib](../apps/portal-web/src/lib/) · [styles](../apps/portal-web/src/styles/) | 公共文案、客户端与服务端基础能力、样式 | 配置按运行环境隔离，敏感变量仅服务端读取 |
| [public](../apps/portal-web/public/) · [private](../apps/portal-web/private/) · [pwa](../apps/portal-web/pwa/) | 公开资源、受保护课程资源、离线白名单与构建 | `private` 下是仓库内受控课程，家庭资料永远不能放这里。公开文件可直接访问 |
| [apps/api/src](../apps/api/src/) · [tests](../apps/api/tests/) | API、Application、Domain、Infrastructure，单元与集成测试 | 注意 Docker 构建上下文、EF 迁移与旧数据 |
| [services/stock-worker](../services/stock-worker/) · [tool-worker](../services/tool-worker/) | 分析任务与文档、音视频处理 | 独立的运行依赖和资源限额。引擎内的提示词与第三方说明应随来源保留 |
| [integrations](../integrations/) | 来源、版本锁与授权材料 | 跟随上游更新同时核对公开 NOTICE、资源清单和许可证 |
| [scripts](../scripts/) | `ci`、`integrations`、`media`、`model-hub`、`reviews`、`stock` | 构建、素材、复核与检查脚本。部分脚本会改写文件或访问外部服务，先读用途再执行 |
| [deployment](../deployment/) | `compose`、`env`、`nginx` 和服务器脚本 | 相对挂载、镜像上下文、环境模板与服务器路径配套维护 |
| [.github](../.github/) | PR 模板、CI、主站发布、模型检测和股票镜像工作流 | 各工作流触发条件不同，避免将维护任务误当主站发布 |
| [packages](../packages/) | 共享包预留位置 | 目前只有占位，尚无可导入的共享包。工作区配置匹配 `packages/*` |
| [docs](README.md) | 开发、决策、功能规格、交接、操作和历史 | 全站只有一份进度和一份现行交接。项目根目录不再追加日期版报告 |

## 哪些可以清理

- 可再生成的本地缓存，例如 `apps/portal-web/.next/cache`、`*.tsbuildinfo` 和 Python 的 `__pycache__`，可在停止相关任务、确认未跟踪后清理。保留仍在使用的构建和离线依赖。
- 过期方案归档到 [archive](archive/README.md)。移动 Markdown 后修正相对链接，也要搜索旧文件名的纯文本引用。审计探针和评审快照有代码引用，保留原位。
- 目录占位文件先检查 Docker COPY、工作区通配符或部署脚本。非文档路径删除也可能触发主站自动发布，和应用改动一起评审。
- 不按体积或同名文件批量去重。公开资源可能由配置、URL、许可清单或上游 bundle 动态加载。安装包、密钥、数据库、外部源码、个人备份及 `shared/` 不在清理范围内。

## 变动前后

```bash
git status --short --ignored
git ls-files
git grep -n -F '待移动的文件名'
git diff --cached --name-status
git diff --cached --check
node docs/check.mjs
```

无文本命中时还需查工作流、动态路由、脚本和外部链接。若变动涉及公开路径，先保留兼容方式再做回归。不要对整个仓库执行无差别清理。
