# OneNova Lab：GitHub 新产品候选与移植评估

> 核查日期：2026-10-26（北京时间）。用途：产品选型与下一步原型范围讨论。
> 本轮为研究评估，未安装候选依赖、修改应用、登记新产品、提交代码或部署。
> 所有中文产品名均为工作名称建议，不构成正式命名或上线决定。
> 可复核数据：[GitHub 元数据与议题快照](./github-product-candidates-2026-10-26.snapshot.json)。

## 1. 结论与建议顺序

**首批适合接入的是 Excalidraw 单人画图、OmniTools 精简文件工具；最贴合既定产品方向的是基于 Baby Buddy 做轻量育儿记录。** Squoosh 适合作为独立图片压缩工具。Spliit、MarkItDown 和 Mealie 值得进入第二阶段。

这几个选择有不同目的：

- **增加立即可用的工具**：Excalidraw、OmniTools 精简版、Squoosh。优先浏览器本地处理，尽量不增加后端常驻服务。
- **延续准爸妈主线**：Baby Buddy 的记录模型可以补上“孕期准备 → 育儿学习 → 日常照护记录”的出生后环节；这属于方向契合判断，实际需求仍需家庭试用验证。
- **扩展完整产品**：Spliit 分账、Mealie 菜单与购物清单、MarkItDown 文档转换。需要另行处理数据、后台和运行资源。
- **暂缓高热度但当前不合适的整套平台**：OpenCut 主仓库正在重写；Stirling PDF 存在目录级不同许可；Open Notebook/AnythingLLM 引入模型调用、存储与鉴权成本。

不建议为了每个分类都补齐数量，同时上七个完整系统。OmniTools、Squoosh、BentoPDF 有功能交叉，应明确各自范围；Open Notebook 与 AnythingLLM 也应二选一。

## 2. 评估所依据的当前网站

本轮直接核对了本地代码与现行文档：

- 场景、目录与学习模块：apps/portal-web/src/messages/zh-CN.ts、features/product/catalog.ts。
- [ADR-0017：人生场景分类与第三方标记](../adr/0017-life-scene-classification-and-dopa-drill.md)。
- [ADR-0019：站长登录与学习进度同步](../adr/0019-owner-login-and-learn-progress-sync.md)。
- [产品方向与商业化讨论纪要](../product-direction-and-commercialization.md)、[产品注册表](../product-registry.md)与 [PROGRESS](../PROGRESS.md)。
- 根 README、.node-version、portal-web/package.json 与 Learn 模块页面的 iframe 权限实现。

网站是 Next.js 15 + React 19 + TypeScript，后端 ASP.NET Core 10，数据库 PostgreSQL 17；Node 固定为 22.22.3。仓库 README 记载服务器为 **2 核、2 GiB、3 Mbps**，本轮没有登录服务器核验当前配置或剩余资源。这个资源前提不支持未经压测就在主站堆叠视频渲染、OCR、向量数据库和本地大模型。

当前仅开放站长登录，没有可直接复用的公众家庭账号体系。浏览器本地保存可以用于首轮原型，但不等于跨设备同步或多人实时协作。网站现有学习进度同步也不能直接给公众共用。

网页抓取工具未能取得主站页面内容，本轮没有完成线上交互或手机实测；网站分类与功能判断以当前工作区代码及现行文档为依据，不推断线上页面故障。

## 3. 筛选方法与证据边界

覆盖七个场景，使用 baby tracker、recipe manager、budget、browser tools、video editor、spaced repetition、AI notebook、interactive education 等 GitHub 查询，并补查具体仓库。

- 核对 **24 个仓库元数据、21 份 README、16 个仓库的 Release 列表、15 个仓库的近期议题检索**，另检查重点包依赖与许可证文件。
- 通用工具优先考察万星项目；育儿、分账、工程学习属于窄领域，保留数千星项目。小于 2,000 Star 的项目明确列为备选或组件，不包装成高热度独立产品。
- 热度看 Star/Fork 和具体讨论；成熟度看持续发布、实际功能边界、文档、构建方式、重写状态与已知问题。Star 不是用户数、稳定性或产品需求的证明。
- “近期议题数”指 **2026-07-28 起有更新、排除 PR 的 Issue 数**，包含旧议题再次更新，不是新增用户数或新增讨论数。
- 示例评论数为议题的**累计评论**，不能声称全部发生在近 90 天；未统计 Discord/Reddit 人数或 GitHub Star 增速。
- pushed_at 可能来自文档、机器人或非主分支推送，不能单独证明核心代码活跃。Release 和 README 状态单独核对。
- 本轮不属于完整源码审计、完整依赖许可审计、移植 PoC 或运行性能验证。许可标签只是初筛，不能覆盖素材、二进制和传递依赖。

## 4. 按现有七个场景的候选

| 当前场景 | 建议补充的用户任务                             | 首选 / 备选                                    | 移植判断                                                                       |
| -------- | ---------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------ |
| 学做爸妈 | 记录喂养、睡眠、换尿布，回看一天发生了什么     | Baby Buddy；家庭任务可参考 Donetick            | **优先验证轻量记录**。原版是独立后端应用，不宜整套塞进主站                     |
| 跟上 AI  | 把文档整理成适合 AI 阅读的文本；带来源地读资料 | MarkItDown；Open Notebook / AnythingLLM 二选一 | **文档转换优先于整套 AI 平台**。本轮不建议公开无限额模型调用                   |
| 做个视频 | 压缩封面、调整图片；自动剪掉口播停顿           | Squoosh；Auto-Editor                           | 图片工具可先做 Web；去静音先评估桌面形态。OpenCut 暂缓                         |
| 搞定工作 | 画流程图、处理 PDF、格式化 JSON/CSV            | Excalidraw、OmniTools 精简版；IT-Tools 备选    | **最适合快速增加可用产品**，无需增加公众账号                                   |
| 管好钱包 | 聚餐/旅行 AA 分账；做家庭月度预算              | Spliit；Actual Budget                          | 分账先做小范围；完整预算可独立运行，不与现有房贷/股票工具重复                  |
| 过好日子 | 计划一周吃什么，生成购物清单                   | Mealie；KitchenOwl 备选                        | 功能成熟，但账号、后台与中文菜谱体验需评估，放第二阶段                         |
| 边玩边学 | 互动理解合作、反馈回路或电路                   | 信任的进化；LOOPY、CircuitJS1 备选             | 经典内容可以移植，但**热度、维护与素材许可不同时满足**，不为凑分类强行列为首批 |

同一条目只登记一份，多场景归属使用现有 scenes 数组。Excalidraw 可以同时用于工作与学习；Squoosh 主场景放“做个视频”，次场景挂“搞定工作”。这些是建议，不修改当前目录。

## 5. 最值得推进的五项

### 5.1 Excalidraw → 随手画图：首批推荐

- **实测元数据**：134,549 Star，15,836 Fork；MIT。
- **成熟度依据**：[v0.18.1](https://github.com/excalidraw/excalidraw/releases/tag/v0.18.1) 于 2026-04-21 发布，为安全修补版本；包的 React peerDependencies 明确覆盖 React 19。
- **与现有站点的关系**：补充流程图、示意图、家庭任务示意等能力，与现有串口调试、抓图、PID/FRA 不冲突。
- **最小范围**：单人画布、简体中文、PNG/SVG 导出、.excalidraw 导入导出；本地自动保存由本站封装实现。
- **接入方式**：单独客户端路由动态加载官方组件，按本站版本固定规则锁定版本；不把整个 excalidraw-app 及其服务一起搬入。
- **关键区别**：官方编辑器组件与 excalidraw.com 的完整应用不是一回事。实时协作、分享链接、应用级自动保存并非装入组件后全部自动具备。
- **原型验收重点**：中文字体、导入导出、刷新恢复、手机触控与大画布内存；关闭未使用的外部分享链路。

来源：[README](https://github.com/excalidraw/excalidraw/blob/master/README.md)、[v0.18.1 package.json](https://github.com/excalidraw/excalidraw/blob/v0.18.1/packages/excalidraw/package.json)、[自托管议题 #1772](https://github.com/excalidraw/excalidraw/issues/1772)。

### 5.2 OmniTools → 文件小工具：首批推荐精简版

- **实测元数据**：10,430 Star，736 Fork；主项目 MIT。
- **成熟度依据**：[v0.7.0](https://github.com/iib0011/omni-tools/releases/tag/v0.7.0) 于 2026-10-20 发布；有测试脚本与中文版，但 README 显示中文覆盖仅约 69%，不能视为完整汉化。
- **最小范围**：先挑 PDF 合并/拆分、图片转 PDF、图片尺寸调整、JSON 格式化、CSV/JSON 转换。每个功能进入构建前复核其依赖。
- **接入方式**：它是 React 18 + Vite + Material UI 的完整 SPA；与本站 React 19 技术接近，但不能直接假定所有组件兼容。可先独立静态构建，通过本站入口打开；若只抽取模块则逐个适配现有设计系统。
- **明确的许可发现**：package.json 引入了 @imgly/background-removal，后者 README 标注 AGPL；还引入 @ffmpeg/core，其许可随 FFmpeg 及编解码库而异。
- **首轮范围控制**：暂不移入抠图、大视频转码、完整 OCR 等模块。**仅隐藏按钮不等于移除了依赖和分发代码**；精简版需排除相关导入、资源与构建产物。
- **产品组织**：把少量高频能力做成一组清楚的工具入口，不把每个小按钮都包装成一个新产品。

来源：[README](https://github.com/iib0011/omni-tools/blob/main/README.md)、[package.json](https://github.com/iib0011/omni-tools/blob/main/package.json)、[背景移除依赖](https://github.com/imgly/background-removal-js)、[ffmpeg.wasm 许可说明](https://ffmpegwasm.netlify.app/docs/faq/)。

### 5.3 Baby Buddy → 宝宝日常记录：战略上最契合

- **实测元数据**：2,930 Star，412 Fork；BSD-2-Clause。窄领域热度低于通用工具，但项目始于 2017 年，具有长期积累。
- **成熟度依据**：[v2.11.0](https://github.com/babybuddy/babybuddy/releases/tag/v2.11.0) 于 2026-09-19 发布，8–9 月连续发布；官方已有简体中文。
- **实际补位**：当前孕期指导、待产包、新手父母自测主要解决“学什么、准备什么”，出生后记录可形成下一步任务入口。是否能带来复访仍需实际试用验证。
- **最小范围**：只记录喂养、睡眠、尿布三类事件；今日时间线、日汇总、本地保存、JSON/CSV 导入导出。保留记录更正与删除。
- **移植方式**：原版为 Python/Django 应用。建议参考/移植其事件字段和交互，再以本站 React/TypeScript 实现轻量端；估计数据模型可复用，不等于已有现成 React 组件。
- **首轮不包含**：公众注册、云端家庭协作、医学诊断、AI 喂养建议、基于记录推断健康。原版成熟不等于这些新增能力已被验证。
- **重点验收**：夜间跨日、Asia/Shanghai 时区、计时中断、误操作恢复与导出可读性。已有跨日时间线和夏令时议题说明日期边界值得专门验证。
- **限制**：浏览器本地版只能保证本设备使用；不能宣传为夫妻多机实时共享，清理浏览器可能丢数据。

来源：[README](https://github.com/babybuddy/babybuddy/blob/master/README.md)、[跨日时间线 #1059](https://github.com/babybuddy/babybuddy/issues/1059)、[时间变更 #174](https://github.com/babybuddy/babybuddy/issues/174)。

### 5.4 Squoosh → 图片压缩：适合独立小工具

- **实测元数据**：26,062 Star，2,189 Fork；主项目 Apache-2.0。
- **价值**：压缩封面、转换格式、调整尺寸与前后对比，补充“做个视频”的准备环节。
- **移植方式**：独立静态 Web 工具，图像在浏览器处理；首轮只保留常用格式及质量/尺寸控制。与 OmniTools 的图片压缩能力二选一或明确专业/基础分工。
- **成熟度限制**：有长期产品积累，当前未查到 GitHub Release；必须固定经验证的提交并自行确认构建可复现，不能凭最近推送就声称版本稳定。
- **明确的实现条件**：README 写明图像不上传，同时也写明使用 Google Analytics。自托管时应移除相关统计并验证网络请求，不能照搬后直接声称没有数据外发。
- **需验证**：HEIC/透明图/中文文件名、手机内存、所选编解码器的许可，以及 WASM 首次加载。浏览器运行仍会产生静态资源下载流量。

来源：[README](https://github.com/GoogleChromeLabs/squoosh/blob/dev/README.md)、[Android 分享问题 #1503](https://github.com/GoogleChromeLabs/squoosh/issues/1503)。

### 5.5 Spliit → 聚餐/旅行分账：第二阶段推荐

- **实测元数据**：3,019 Star，522 Fork；MIT。
- **成熟度依据**：[1.30.0](https://github.com/spliit-app/spliit/releases/tag/1.30.0) 于 2026-10-11 发布，近期连续发布，已有端到端测试。
- **最小范围**：参与人、谁付款、均分/按金额分摊、各人余额和建议结算、导出。本地版可先不建账号和分享链接。
- **技术匹配**：Next.js + TypeScript + PostgreSQL 与本站接近，但原项目用 Prisma，不能将其迁移直接混进现有 .NET 数据层。
- **重要区别**：原版需要 PostgreSQL，并非纯静态工具；分享链接的读写权限、数据保留和删除要单独设计。免注册不等于不存访客数据。
- **首轮不接入**：小票照片存储、AI 小票识别、OCR、外部对象存储。先验证分账算法、分钱舍入和不均分的边界。
- **与 Actual 的取舍**：Spliit 是一次活动内的人际结算；Actual 是持续的个人/家庭预算，二者目标不同，不应合成一个庞大财务系统。

来源：[README](https://github.com/spliit-app/spliit/blob/main/README.md)、[循环支出讨论 #5](https://github.com/spliit-app/spliit/issues/5)。

## 6. 其他值得保留的候选，以及暂缓原因

| 项目                                                                                    | 适合做什么                        | 评估与处理                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MarkItDown](https://github.com/microsoft/markitdown) · 192,201 Star · MIT              | 文档转 Markdown，给 AI 准备材料   | **第二阶段推荐**。是 Python 工具库，不是现成网页产品。单独 worker，首轮只接指定格式的本地上传文件，限制大小/超时，不开放任意 URL、插件和 ZIP 递归处理。README 明确提示进程权限下的 I/O 风险。OCR/视觉增强可能产生模型费用；不宣称版式保真 |
| [Actual Budget](https://github.com/actualbudget/actual) · 29,759 Star · MIT             | 家庭月度预算、信封预算            | **成熟但不是轻量新卡片**。优先考虑独立应用/桌面收录；财务导入、同步、密钥、备份是完整产品工作。海外银行对接不等于支持中国银行、支付宝和微信账单                                                                                           |
| [Mealie](https://github.com/mealie-recipes/mealie) · 13,686 Star · AGPL-3.0             | 一周菜单、食谱、购物清单          | **第二阶段**。Vue 前端 + 独立 API/数据库；适合家庭场景，但不能把普通食谱包装成孕婴医疗/营养建议。不在现有小服务器上直接公开部署完整多用户版本                                                                                             |
| [KitchenOwl](https://github.com/TomBursch/kitchenowl) · 3,772 Star · AGPL-3.0           | 购物清单、菜单、家庭同步          | Mealie 的备选，Flutter/Dart 技术栈增加适配成本；不建议同时维护两套                                                                                                                                                                        |
| [Open Notebook](https://github.com/lfnovo/open-notebook) · 40,582 Star · MIT            | 资料阅读、来源问答、播客          | 有 v1.15.0 等发布，具备中文 UI，但仍要处理后端、数据库、模型调用、资料隔离和配额。云端模型可避免自建大模型，不能消除费用和数据设计。多用户能力仍有公开总议题，不能假定可直接挂现有站长登录                                                |
| [AnythingLLM](https://github.com/Mintplex-Labs/anything-llm) · 67,559 Star · MIT        | 文档问答、知识库、代理            | 成熟候补，和 Open Notebook 二选一。本站已有模型中心和提问工具，应验证新增资料工作流的价值，避免再做泛聊天入口                                                                                                                             |
| [BentoPDF](https://github.com/alam00000/bentopdf) · 16,144 Star · AGPL/商业双许可       | 比基础文件工具更完整的 PDF 工作台 | 可浏览器运行，但不是“没后端就没有许可和资源成本”。商业许可不覆盖其第三方 AGPL WASM 组件；先与 OmniTools 的基础 PDF 做范围比较                                                                                                             |
| [IT-Tools](https://github.com/CorentinTh/it-tools) · 40,971 Star · GPL-3.0              | 开发工具集合                      | 功能成熟，但 Vue 与本站不同，最新核查 Release 仍为 2024-10-22，不能把 2026 年 pushed_at 当成近期正式发版。与 OmniTools 二选一；GPL 前端分发需要相应源码/声明安排                                                                          |
| [Donetick](https://github.com/donetick/donetick) · 2,674 Star · AGPL-3.0                | 家庭任务、轮值、定期家务          | 场景契合，但需要家庭身份、通知和后台，首轮更适合先增强现有准备清单，减少重复系统                                                                                                                                                          |
| [Auto-Editor](https://github.com/WyattBlue/auto-editor) · 5,631 Star · Unlicense        | 口播去静音、导出剪辑工程          | **桌面候选**，补足已有字幕/生成之后的粗剪步骤。当前主代码为 Nim，不能沿用旧印象称其 Python 库。官网 GUI 与 Release 二进制的许可需另核，README 明确区分；不直接把官网界面当可移植素材                                                      |
| [OpenCut](https://github.com/OpenCut-app/OpenCut) · 96,164 Star · MIT                   | 完整视频剪辑器                    | **暂缓**。README 明确整体重写，当前官网仍使用 classic 版本；新 API/插件/跨端属于正在建设的内容。若未来选 classic，须对独立仓库重新核查，不能沿用主仓库 Star 与状态替代评估                                                                |
| [Remotion](https://github.com/remotion-dev/remotion) · 67,487 Star · 特殊许可           | 模板化视频生成引擎                | 不是安装即用的新产品；自由许可对适用主体、用途有条件，不能等同 MIT。模板创作和渲染需要单独预算，先不增加公开渲染服务                                                                                                                      |
| [Stirling PDF](https://github.com/Stirling-Tools/Stirling-PDF) · 95,010 Star · 混合许可 | 全功能 PDF 系统                   | **暂缓整包接入**。根 LICENSE 明确列出 engine、proprietary、saas、processor 等不同许可目录，GitHub 标签 NOASSERTION 不等于没有许可，也不能全局归为 MIT                                                                                     |
| [信任的进化](https://github.com/ncase/trust) · 6,325 Star · 主项目 CC0                  | 合作/博弈论互动学习               | 经典静态内容，适合 Learn 形态；近期讨论有限，不能称为当前热门。README 列出 CC BY-NC 与 CC Sampling+ 音效，需替换/另获许可；中文翻译也单独核查                                                                                             |
| [LOOPY](https://github.com/ncase/loopy) · 1,754 Star · CC0                              | 反馈回路/系统思维实验             | 静态移植简单，但低热度且最后推送为 2024 年。作为系统思维教学备选，不作为热门成熟应用首选                                                                                                                                                  |
| [CircuitJS1](https://github.com/sharpie7/circuitjs1) · 2,982 Star · GPL-2.0             | 电路交互仿真，补充 PID/FRA        | 老牌浏览器工具，但所查仓库最后推送为 2024 年，GWT 构建老旧；必须核对维护中的上游。可做 Learn 备选，不推荐立即启动                                                                                                                         |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) · 835 Star · MIT           | 给已有题库加间隔复习              | **组件增强而非新产品**。README 的 v6 要求 Node >=24，本站是 Node 22；选兼容旧版或单独评估升级，不能为一个小功能顺手升级全站运行时                                                                                                         |
| [Anki](https://github.com/ankitects/anki) · 32,291 Star                                 | 成熟记忆卡片产品                  | 本轮仅元数据初筛；桌面完整架构不宜整套移植。若做记忆功能，应另外核对具体组件许可与接口                                                                                                                                                    |
| [Crowds](https://github.com/ncase/crowds) · 449 Star · CC0                              | 互动群体思维内容                  | 低热度、多年少更新，不进入高热度候选清单；仅保留查找过的事实                                                                                                                                                                              |

许可原文补充：[Stirling 根 LICENSE](https://github.com/Stirling-Tools/Stirling-PDF/blob/main/LICENSE)、[Remotion LICENSE](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md)、[BentoPDF 许可说明](https://github.com/alam00000/bentopdf/blob/main/docs/licensing.md)。

GPL/AGPL 不是“禁止商用”。需要按具体组合、修改和分发/网络提供方式履行对应义务；不能认为换子域名就自动没有义务。AGPL 修改后网络服务的源码提供要求见 [GNU 官方 FAQ](https://www.gnu.org/licenses/gpl-faq.en.html#UnreleasedModsAGPL)。本表用于标出需要进一步确认的接入条件，不把标签当成完整法律结论。

## 7. “讨论较多”的可复核例子

以下评论数是议题累计值，近期更新不代表这些评论全部产生于近 90 天，也不全是独立用户反馈。

| 项目          | 具体讨论                                                                                       | 累计评论 | 对移植的启示                                                     |
| ------------- | ---------------------------------------------------------------------------------------------- | -------: | ---------------------------------------------------------------- |
| Excalidraw    | [自托管 #1772](https://github.com/excalidraw/excalidraw/issues/1772)，2026-10-23 更新          |      148 | 社区对自托管关注持续；组件、协作服务与分享存储要区分             |
| Actual Budget | [银行同步提供商 #7799](https://github.com/actualbudget/actual/issues/7799)，2026-10-24 更新    |      182 | 有真实深度使用反馈，但海外银行生态不能直接搬到中国场景           |
| Baby Buddy    | [跨日时间线 #1059](https://github.com/babybuddy/babybuddy/issues/1059)，2026-09-12 更新        |       13 | 记录工具的日期边界值得专门验收                                   |
| Spliit        | [循环支出 #5](https://github.com/spliit-app/spliit/issues/5)，2026-08-12 更新                  |       22 | 需求存在不等于功能已上线，首轮不纳入复杂周期账目                 |
| Mealie        | [空闲内存 #5417](https://github.com/mealie-recipes/mealie/issues/5417)，2026-08-24 更新        |       23 | 不能只按 Docker 能启动就判断适合现有主机；该议题不是本站内存实测 |
| Open Notebook | [多用户总议题 #712](https://github.com/lfnovo/open-notebook/issues/712)，2026-09-18 更新       |       11 | 公开多人使用需要独立核查当前权限状态                             |
| OpenCut       | [整体重写 #811](https://github.com/OpenCut-app/OpenCut/issues/811)，2026-09-08 更新            |       15 | 直接影响维护和插件/API 稳定性                                    |
| BentoPDF      | [反向代理下 WASM 超时 #787](https://github.com/alam00000/bentopdf/issues/787)，2026-09-04 更新 |        9 | 浏览器本地处理仍需验证静态资源和代理配置                         |
| OmniTools     | [视频尺寸调整 #63](https://github.com/iib0011/omni-tools/issues/63)，2026-08-08 更新           |        6 | 社区规模比通用大项目小，不能把万星等同讨论密度极高               |

其中 Actual、Excalidraw 的公开讨论证据更强；Baby Buddy、Spliit 的价值主要是细分场景契合和持续维护。它们不应被一概描述为同等热门。

## 8. 具体接入路径与预计投入

以下为一名熟悉现有仓库的工程师的**工作量预估**，只用于比较；不含生产操作、公众账号、支付、完整安全审计和临床内容审核，未经移植实测。

| 方向              | 最小交付                                | 预估工程人日 | 初始部署形态                           |
| ----------------- | --------------------------------------- | -----------: | -------------------------------------- |
| Excalidraw        | 单人中文画布、本地保存、导入导出        |          2–4 | Next 客户端独立路由，按需加载          |
| OmniTools 精简版  | 约六项指定基础文件工具，中文及依赖裁剪  |          4–7 | 独立静态构建优先，逐项验证再考虑组件化 |
| Baby Buddy 轻量化 | 三类事件、时间线、日汇总、本地导入导出  |         8–15 | React 本地数据版，不新增云端家庭账户   |
| Squoosh           | 常用压缩格式、质量与尺寸、比较、去统计  |          3–5 | 固定提交的独立静态应用                 |
| Spliit 本地版     | 参与人、分摊、余额、结算与导出          |          5–8 | 本地数据；原版共享数据库方案另估       |
| MarkItDown 封装   | 选定文档类型、转换、下载、大小/超时限制 |          5–9 | 独立 Python worker，不开放任意 URL     |

建议执行顺序：

1. 先做 Excalidraw 小原型，验证 React 19 集成与中文手机体验。
2. 再做 OmniTools 的“基础 PDF + 文本/数据”精简范围，先明确依赖清单；不要一次引入全套。
3. 同时把 Baby Buddy 轻量记录做成可试用方案，邀请目标家庭验证夜间记录和回看流程，再决定是否增加家庭同步。
4. 有明确图片压缩需求时上 Squoosh；不要与 OmniTools 建两套相同入口。
5. 依据实际使用反馈，再挑 Spliit、MarkItDown 或 Mealie 中的一项。

## 9. 进入正式产品前的验收门槛

- 先由产品负责人确定名称、定位和范围，按产品注册表登记；第三方来源分别标为“收录”或“开源改编”，不能当原创。
- 固定上游 tag/commit、依赖锁文件和对应许可证；单独列清素材、模型、字体、WASM/二进制与翻译来源。
- 用真实文件/事件完成输入、输出、刷新恢复、导入导出与失败处理，不以“页面打开”替代可用性。
- 在 375/390/412px 和真实手机上验证触控、文件选择、下载、内存与横向溢出。
- 对“本地处理/不上传”用网络请求验证，删除未选的遥测和外部请求；WASM/字体/大资源按需加载，评估对象存储/CDN。
- 不给新第三方 Learn 模块自动沿用 allow-same-origin 例外。现有实现已经注明该权限与 allow-scripts 组合可访问主站同源内容，应审查后决定隔离方式。
- 公众账号、家庭同步、付费和持久化访客数据不借用站长会话，另作设计；不在本轮研究中默认授权这些能力。
- 发布前执行项目要求的类型、构建、功能与移动端检查；当前没有安装候选，所以这些检查尚未执行。

## 10. 全量元数据快照表

下表日期按 GitHub 原始 UTC 日期截取；客户端评估日期为北京时间 2026-10-26。细节与原始 API 来源见配套 JSON。“近期议题”定义见第 3 节；“未核查”不是 0。NOASSERTION 表示 GitHub 未归并成单一标准标签，必须阅读具体许可证。

| 仓库                                                                                |    Star |   Fork | GitHub 许可标签 | 最近推送 UTC | 所取列表中最新非预发布 Release / UTC 日期                                                                   | 近期议题 |
| ----------------------------------------------------------------------------------- | ------: | -----: | --------------- | ------------ | ----------------------------------------------------------------------------------------------------------- | -------: |
| [babybuddy/babybuddy](https://github.com/babybuddy/babybuddy)                       |   2,930 |    412 | BSD-2-Clause    | 2026-10-12   | [v2.11.0](https://github.com/babybuddy/babybuddy/releases/tag/v2.11.0) · 2026-09-19                         |       33 |
| [donetick/donetick](https://github.com/donetick/donetick)                           |   2,674 |    223 | AGPL-3.0        | 2026-10-25   | [v0.1.83](https://github.com/donetick/donetick/releases/tag/v0.1.83) · 2026-10-18                           |   未核查 |
| [actualbudget/actual](https://github.com/actualbudget/actual)                       |  29,759 |  3,204 | MIT             | 2026-10-25   | [v26.10.0](https://github.com/actualbudget/actual/releases/tag/v26.10.0) · 2026-10-02                       |      402 |
| [mealie-recipes/mealie](https://github.com/mealie-recipes/mealie)                   |  13,686 |  1,606 | AGPL-3.0        | 2026-10-26   | [v3.29.0](https://github.com/mealie-recipes/mealie/releases/tag/v3.29.0) · 2026-10-17                       |      263 |
| [TomBursch/kitchenowl](https://github.com/TomBursch/kitchenowl)                     |   3,772 |    256 | AGPL-3.0        | 2026-10-18   | 未核查                                                                                                      |   未核查 |
| [GoogleChromeLabs/squoosh](https://github.com/GoogleChromeLabs/squoosh)             |  26,062 |  2,189 | Apache-2.0      | 2026-10-22   | 无 Release 记录                                                                                             |       10 |
| [excalidraw/excalidraw](https://github.com/excalidraw/excalidraw)                   | 134,549 | 15,836 | MIT             | 2026-10-25   | [v0.18.1](https://github.com/excalidraw/excalidraw/releases/tag/v0.18.1) · 2026-04-21                       |      486 |
| [CorentinTh/it-tools](https://github.com/CorentinTh/it-tools)                       |  40,971 |  5,519 | GPL-3.0         | 2026-10-24   | [v2024.10.22-7ca5933](https://github.com/CorentinTh/it-tools/releases/tag/v2024.10.22-7ca5933) · 2024-10-22 |       25 |
| [alam00000/bentopdf](https://github.com/alam00000/bentopdf)                         |  16,144 |  1,437 | AGPL-3.0        | 2026-10-25   | [v2.8.10](https://github.com/alam00000/bentopdf/releases/tag/v2.8.10) · 2026-10-19                          |       82 |
| [Stirling-Tools/Stirling-PDF](https://github.com/Stirling-Tools/Stirling-PDF)       |  95,010 | 10,616 | NOASSERTION     | 2026-10-25   | 未核查                                                                                                      |   未核查 |
| [OpenCut-app/OpenCut](https://github.com/OpenCut-app/OpenCut)                       |  96,164 |  9,519 | MIT             | 2026-09-24   | [v0.3.0](https://github.com/OpenCut-app/OpenCut/releases/tag/v0.3.0) · 2026-04-15                           |       62 |
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion)                   |  67,487 |  5,447 | NOASSERTION     | 2026-10-25   | 未核查                                                                                                      |   未核查 |
| [ncase/trust](https://github.com/ncase/trust)                                       |   6,325 |  1,006 | CC0-1.0         | 2025-12-29   | 无 Release 记录                                                                                             |        3 |
| [ncase/loopy](https://github.com/ncase/loopy)                                       |   1,754 |    250 | CC0-1.0         | 2024-07-08   | 无 Release 记录                                                                                             |        1 |
| [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) |     835 |     75 | MIT             | 2026-10-25   | 未核查                                                                                                      |   未核查 |
| [ankitects/anki](https://github.com/ankitects/anki)                                 |  32,291 |  3,378 | NOASSERTION     | 2026-10-23   | 未核查                                                                                                      |   未核查 |
| [lfnovo/open-notebook](https://github.com/lfnovo/open-notebook)                     |  40,582 |  4,663 | MIT             | 2026-10-25   | [v1.15.0](https://github.com/lfnovo/open-notebook/releases/tag/v1.15.0) · 2026-10-04                        |      126 |
| [Mintplex-Labs/anything-llm](https://github.com/Mintplex-Labs/anything-llm)         |  67,559 |  7,588 | MIT             | 2026-10-25   | 未核查                                                                                                      |   未核查 |
| [microsoft/markitdown](https://github.com/microsoft/markitdown)                     | 192,201 | 14,349 | MIT             | 2026-10-23   | [v0.1.9](https://github.com/microsoft/markitdown/releases/tag/v0.1.9) · 2026-10-21                          |      278 |
| [spliit-app/spliit](https://github.com/spliit-app/spliit)                           |   3,019 |    522 | MIT             | 2026-10-22   | [1.30.0](https://github.com/spliit-app/spliit/releases/tag/1.30.0) · 2026-10-11                             |       66 |
| [iib0011/omni-tools](https://github.com/iib0011/omni-tools)                         |  10,430 |    736 | MIT             | 2026-10-24   | [v0.7.0](https://github.com/iib0011/omni-tools/releases/tag/v0.7.0) · 2026-10-20                            |       28 |
| [sharpie7/circuitjs1](https://github.com/sharpie7/circuitjs1)                       |   2,982 |    859 | GPL-2.0         | 2024-01-22   | 未核查                                                                                                      |   未核查 |
| [WyattBlue/auto-editor](https://github.com/WyattBlue/auto-editor)                   |   5,631 |    700 | Unlicense       | 2026-10-26   | [31.7.2](https://github.com/WyattBlue/auto-editor/releases/tag/31.7.2) · 2026-10-03                         |        4 |
| [ncase/crowds](https://github.com/ncase/crowds)                                     |     449 |    100 | CC0-1.0         | 2021-09-30   | 未核查                                                                                                      |   未核查 |

---

本轮新增内容仅为本评估与配套研究快照；没有将候选写入正式产品注册表或修改网站目录。推荐等级、工作名称和工程人日均为本次评估判断。
