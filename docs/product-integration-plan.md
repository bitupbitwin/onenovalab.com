# 新增主题、模块与产品

先确定需要的是一篇经历、一个入口、一项独立产品，还是一个新的大主题。站长个人使用的工具也应沿用同一目录与数据边界。原始接入盘点保存在[早期方案](archive/product-integration-plan-v1.md)。

## 选择改动范围

| 需求 | 应改的位置 | 验收要点 |
| --- | --- | --- |
| 新增一篇站内经历 | [公开故事](../apps/portal-web/src/features/community/stories.ts)、相关人生记录和链接 | 标记来源，删除不应公开的信息。社区、问题页与主题页使用相同 ID |
| 「跑半马」也能搜到既有入口 | [主题目录](../apps/portal-web/src/features/space/catalog.ts) 中主题或模块别名 | 搜索同义词和错误主题，不重复注册 |
| 新增一项手记或工具入口 | `spaceModules`，复用 `/my#module/<id>` 或已存在的工具路径 | 只加该项、排序、移除、旧记录恢复。专门分组的家庭页还需更新 `familyModules` 或 `arrivalStages` |
| 新的大主题 | 负责人确认后登记[产品注册表](product-registry.md)，再改 `topics` 或 `messages.scenes` | 至少一项可用内容。验证旧分类、直接访问、搜索、空态、静态生成与站点地图 |
| 独立产品或 Learn | 先确认正式名、slug、归属和许可，再改 `messages.catalog`、`messages.learnModules` 或集成配置 | 主次场景、介绍、使用/下载、返回、移动端与停用后旧链接 |
| 需要服务端状态 | [API](../apps/api/src/OneNovaLab.Api/Endpoints/)、存储、迁移与权限测试 | 先明确谁拥有哪些数据、能否同步、保存失败与恢复，再评估是否需要独立服务 |

## 做一次最小扩展

以「运动健身 → 徐州半马」为样本。先在 [catalog.ts](../apps/portal-web/src/features/space/catalog.ts) 查找 `xuzhou-half`，再追踪 [Notebook](../apps/portal-web/src/features/pwa/Notebook.tsx) 和 [notes](../apps/portal-web/src/features/pwa/notes.ts)。

1. 复用既有的 `sport` 主题。新增赛事时先判定能否复用原模块，把日期、届次和地点留在记录中。
2. 需要独立入口时，用稳定、唯一且符合 `decodeIds` 的 ID，填标题、简述、别名、访问范围和目标地址。手记入口加引导问题。访问范围指能否使用入口，公开入口下写的手记仍存本机。
3. 保持旧 ID 可解析。仅调整名称时不修改存储键。删除主题前先处理历史手记、导入校验及旧链接。当前手记会拒绝未知主题。
4. 在 [catalog.test.ts](../apps/portal-web/src/features/space/catalog.test.ts) 验证入口和别名，补对应的记录、备份、权限或兼容测试。再按[开发总纲](DEVELOPMENT.md)执行回归。

## 产品接入分工

- 普通产品使用 [messages](../apps/portal-web/src/messages/zh-CN.ts) 与 [产品目录](../apps/portal-web/src/features/product/catalog.ts)。系统根据场景派生模块。已有产品不要再复制一套模块数据。`fresh-parents` 有专门入口；房贷工具通过关联主题复用。
- 开源集成先查[来源锁](../integrations/upstreams.lock.json)、[集成配置](../apps/portal-web/src/features/integrations/catalog.ts)和[操作手册](runbook/open-source-integrations.md)。核对许可、归属、输入去向、资源清单和构建开关。准备中也可有介绍，不得把未启用服务标成可用。
- 下载由产品介绍引导至下载中心，依[上架手册](runbook/publish-a-release.md)校验版本、文件、哈希和签名跳转。不要提交安装包。
- 公开 Learn、暂时隐藏的 Learn 和站长专属 Learn 走不同路径。检查 [隐藏配置](../apps/portal-web/src/features/learn/hidden-modules.ts)、[私有配置](../apps/portal-web/src/features/learn/private-modules.ts) 和资源路由。隐藏列表不能替代私有资源鉴权。
- 工作器独立评估容量、超时、生命周期、恢复与服务降级。主站合并不等于可选服务已经配置并启动。
