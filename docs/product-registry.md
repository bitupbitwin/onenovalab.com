# OneNova Lab 产品注册表

> **状态**：按产品负责人决策维护。2026-12-31 核对目录和模块，未更改正式名称。
> **权威性**：本文件是**产品正式名称的唯一真源**。任何代码、数据库、页面、文档中的产品名必须与本表"正式名称"列**逐字符一致**。
> **上游**：蓝图《OneNova Lab 产品生态规划书 V1.0》附录 A
> **slug 规则**：全小写 kebab-case，已于 2026-07-26 由产品负责人确认（见 [naming-dictionary.md §4](./naming-dictionary.md)）

---

## 0. 修改规程

| 操作 | 允许方 | 前置条件 |
|---|---|---|
| 修改**正式名称** | 仅产品负责人 | 必须新增 ADR，说明影响面（slug、301、应用商店、已发布安装包） |
| 修改 **slug** | 仅产品负责人 | 上线后原则上禁止；必须变更时保留 301 ≥12 个月 |
| 新增产品 | 产品负责人 | 先登记本表，再建数据库记录 |
| 归档产品 | 产品负责人 | 状态改 `Archive`，页面保留并标注，不删除 |

> **开发方（AI/工程）无权修改正式名称列。** 发现疑似错误只能提出，不得自行更正。

---

## 0.1 状态分类（唯一权威定义）

每条产品记录必须且只能属于以下五类之一：

| 分类 | 含义 | 允许进入公开产品目录 | 允许写入种子数据 |
|---|---|---|---|
| `confirmed` | 产品负责人已确认名称、定位与归属 | ✅ | ✅ |
| `pending-confirmation` | 名称已知，来源或定位待确认 | ❌ | ❌ |
| `possible-alias` | 疑似为其他产品的别名或重复条目 | ❌ | ❌（**不得创建独立记录**） |
| `archived` | 已停止维护 | 仅保留说明页 | ❌ |
| `lab-reserved` | Labs 模块占位，当前无实验产品 | ❌ | ❌ |

**硬性规则**：
- **只有 `confirmed` 允许进入公开产品目录与官网种子数据。**
- 不得根据文件夹名称自动新增正式产品。
- 完整产品清单**尚未最终冻结** —— 本表不是完整清单，是当前已确认部分。

---

## 1. 产品注册表

图例：`◎` MVP 需录入内容 · `○` MVP 可占位 · `✕` 不进入公开目录

### 1.0 品牌官网（confirmed）

| 英文名 | 中文名 | slug | 类型 | 状态 | 分类 |
|---|---|---|---|---|---|
| `OneNova Lab` | `一新实验室` | `onenova-lab` | 品牌 / 官网 | 已上线 | `confirmed` |

> 这是平台自身的品牌官网记录，也是 ICP 备案的网站名称来源。它不是一个"可下载的产品"，在产品中心中不作为普通产品卡片展示。

### 1.1 软件产品

| # | 产品线 | **正式名称（不可改）** | URL slug | 中文定位 | 当前形态 | **分类** | 规划阶段 | MVP |
|---|---|---|---|---|---|---|---|---|
| 01 | Mobile | `BumpGuide` | `bump-guide` | 孕期阶段指导与家庭任务助手 | Android App | `confirmed` | V2 网站化 | ○ |
| 02 | Mobile | `FreshParents` | `fresh-parents` | 新手父母工具与知识自测 | Web 已上线，保留原移动端归属 | `confirmed` | 迎接宝宝、小家计划等为内部模块 | ○ |
| 03 | Mobile | `HotPotTimer` | `hot-pot-timer` | 火锅食材分类计时与提醒工具 | Android App | `confirmed` | V2 / PWA | ○ |
| 04 | Mobile | `MortgagePlanner` | `mortgage-planner` | 房贷、提前还款与购房成本规划 | **Web（已上线）+ Android App** | `confirmed` | **V1 首个在线产品 —— Web 版已上线** | ◎ |
| 05 | Mobile | `RoadListen` | `road-listen` | 驾车或通勤场景的听学/内容播放工具 | Android App | `confirmed` | **不做 Web 版**（后台音频受限，ADR-0013） | ○ |
| 06 | Mobile | `SubView` | `sub-view` | **订阅会员统计工具**（统计已订阅的平台与费用） | Android App | `confirmed` | **暂不开发**（ADR-0013） | — |
| 07 | Desktop | `AIUsage` | `ai-usage` | AI 平台使用量监控 | Windows | `confirmed` | 正式产品 | ◎ |
| 08 | Desktop | `XComPlus` | `xcom-plus` | 开发者串口工具（定制升级版） | Windows EXE | `confirmed` | 正式产品 | ◎ |
| 09 | Desktop | `XComPlusNative` | `xcom-plus-native` | 原生版串口工具 | Windows 原生 | `confirmed` | 待定版本关系 | ○ |
| 10 | Extension | `ImageHarvester` | `image-harvester` | 浏览器图片批量抓取 | Chrome 插件 | `confirmed` | 正式产品 | ◎ |
| 11 | AI/Desktop | `Idea2Video` | `idea-2-video` | 从想法生成脚本、画面、配音与标题 | 桌面 / 本地 Web | `confirmed` | V2 creator 子域名 | ○ |
| 12 | AI/Desktop | `DeepQuestion` | `deep-question` | 问题与思考生成 | 桌面 / 本地 Web | `confirmed` | Web 优先 | ○ |
| 13 | Desktop | `BatchVisionStudio` | `batch-vision-studio` | **批量视频生成** | **Windows 桌面** | `confirmed` | ADR-0013 确认为桌面下载软件；中文定位由「批量视觉处理」更正为「批量视频生成」，正式名不变。2026-09-26 起安装包内容换为基于开源 LocalMiniDrama（MIT，© xuanyustudio）的本地 AI 短剧生成，安装后程序名为 LocalMiniDrama，页面须保留来源与协议说明 | ○ |
| 14 | AI | `AIModelHub` | `ai-model-hub` | AI 模型信息与能力中心 | 桌面 / 本地 Web | `confirmed` | Web 优先 | ○ |
| 15 | Finance | `StockPilot` | `stock-pilot` | 股票分析 | **Web（已上线：介绍页 + 历史样例报告）** | `confirmed` | 需合规说明（ADR-0013 确认做 Web 版）。2026-09-26 定案：不做在线实时分析，只发布三种方法的说明与历史样例报告（网页阅读 + 原文件下载），每页带免责声明 | ○ |
| 16 | Pet | `PetForgeWeb` | `pet-forge-web` | 桌面宠物生成/定制 | 本地 Web | `confirmed` | 待明确与客户端关系 | ○ |
| 17 | AI/Desktop | `SubtitleStudio` | `subtitle-studio` | 字幕识别与翻译 | **Windows 桌面** | `confirmed` | 原名 `GPTSubtitleStudio`（ADR-0013）；**不做 Web 版**（ADR-0014） | ◎ |
| 18 | Pet | `CodeMatePet` | `code-mate-pet` | 编程主题桌面宠物 | Windows | `pending-confirmation` | **暂不开发**（ADR-0013） | ✕ |
| 19 | Content | `DailyPulse` | `daily-pulse` | 每日资讯与信息摘要 | 桌面 / 本地 Web | `confirmed` | 待补 PRD | ○ |
| 20 | Social | `DatingWithMe` | `dating-with-me` | 互动陪伴或关系体验产品 | 桌面 / 本地 Web | `confirmed` | **需定位与合规评估后决定是否公开** | — |
| 21 | Web | `ShanghaiMap` | `shanghai-map` | 上海关键地点地图（方向与直线距离） | **Web（已上线）** | `confirmed` | 2026-09-26 新增。底图用天地图（国家地理信息公共服务平台），Key 仅限本站域名 | ◎ |
| 22 | Web/开源改编 | `Baby Buddy` | `baby-buddy` | 宝宝日常记录 | Web 本地轻量版 | `confirmed` | ADR-0022；喂养、睡眠、尿布与 JSON 备份 | ◎ |
| 23 | Web/开源接入 | `MarkItDown` | `markitdown` | 文档转 Markdown | Web + 私有转换 worker | `confirmed` | ADR-0022；服务部署验证后启用 | ○ |
| 24 | Web/开源接入 | `Squoosh` | `squoosh` | 图片压缩与格式转换 | 自托管静态 Web | `confirmed` | ADR-0022；原作编解码器，移除统计 | ◎ |
| 25 | Web/开源接入 | `Auto-Editor` | `auto-editor` | 口播自动去静音 | Web + 私有转换 worker | `confirmed` | ADR-0022；服务部署验证后启用 | ○ |
| 26 | Web/开源接入 | `Excalidraw` | `excalidraw` | 随手画图 | Web 本地画布 | `confirmed` | ADR-0022；官方组件，无协作 | ◎ |
| 27 | Web/开源改编 | `OmniTools` | `omni-tools` | 文件小工具 | Web 精简版 | `confirmed` | ADR-0022；PDF、图片、JSON、CSV | ◎ |
| 28 | Web/开源改编 | `Spliit` | `spliit` | 一起分账 | Web 本地版 | `confirmed` | ADR-0022；均分/份数结算与备份 | ◎ |
| 29 | Web/开源接入 | `Actual Budget` | `actual-budget` | 家庭预算 | 独立服务 | `confirmed` | ADR-0022；部署并验收后启用 | ○ |
| 30 | Web/开源改编 | `Mealie` | `mealie` | 一周菜单与购物清单 | Web 本地版 | `confirmed` | 2026-12-12 免登录，按人数汇总食材，本地备份。独立服务可选 | ◎ |
| 31 | Web/开源改编 | `IT-Tools` | `it-tools` | 开发者转换工具 | Web 本地版 | `confirmed` | 搞定工作，整数进制、文本编码和 UUID v4 | ◎ |
| 32 | Web/开源改编 | `Anki` | `anki` | 自制记忆卡片 | Web 本地版 | `confirmed` | 边玩边学，自建问答、间隔复习、文本交换与本机备份 | ◎ |

### 1.2 待确认产品（不计入正式公开产品数量）

以下产品**保留名称与 slug 占位，但不进入公开产品目录**，待产品负责人确认来源与定位：

| 正式名称 | slug | status | public | 处理方式 |
|---|---|---|---|---|
| `CodeMatePet` | `code-mate-pet` | `pending-confirmation` | `false` | 同上 |

**产品数量口径**（2026-12-31 按本表与站点配置分别统计）

| 口径 | 数量 |
|---|---|
| 软件登记总数（不含品牌） | 32 |
| 待确认（`pending-confirmation`） | 1（CodeMatePet，**暂不开发**） |
| 需合规评估后决定是否公开（DatingWithMe） | 1 |
| 暂不开发且未出现在目录 | 1（SubView）。RoadListen 保留产品条目，不做 Web 播放器 |
| 注册表与代码目录重合 | 29 个软件 slug |
| 前端产品目录 | 30 项，含准备中与子站入口 |

**待核对** [站点配置](../apps/portal-web/src/messages/zh-CN.ts) 含已存在的 `AIModelWorld`（`ai-model-world`）子站入口，尚无对应正式登记行。与 `AIModelHub` 分开。由负责人确认是否单独登记，暂不改变名称、公开状态或入口。

> 2026-07-29（ADR-0013）：`BatchVisionStudio` 由 `pending-confirmation` 转 `confirmed`，公开产品数 17 → 18。
>
> 2026-09-26：新增 `ShanghaiMap`（Web），公开产品数 18 → 19。

> 2026-10-26：产品负责人选定九项开源产品，新增 22–30；信任的进化仅计入 Learn，不重复计数。目录 `live/planned` 表示部署可用性，与本表 `confirmed` 的产品确认状态不同。
>
> 2026-12-12：按产品负责人委托，从 10 月 26 日候选快照按 Star 排序的前十中选取第 7 和第 9 项。两项均为独立静态轻量改编。IT-Tools 不收录既有文件小工具的功能，Anki 使用自建题卡，不重复发布 Learn 主题题库。
>
> 加上品牌官网记录 `onenova-lab`（`confirmed`），注册表共 33 条。
> `OneNovaSubtitleStudio` 为 `possible-alias`，**不计入任何数量口径**，也不建记录。

> slug 占位由已确认规则机械推导（PascalCase → kebab-case，数字与单词间加连字符），确认时可调整，尚未落库，改动成本为零。

---

## 2. Learn 模块注册表

Learn 模块不是独立产品，是 `OneNova Learn` 下的知识模块。

| # | 模块名 | slug | 路由（MVP） | 路由（拆分后） | 内容现状 | 阶段 |
|---|---|---|---|---|---|---|
| L1 | `PID` | `pid` | `/learn/pid` | `learn.onenovalab.com/pid` | 站长专属，资源受保护 | 已实现 |
| L2 | `FRA` | `fra` | `/learn/fra` | `learn.onenovalab.com/fra` | 站长专属，资源受保护 | 已实现 |
| L9 | `多帕速算` | `dopa-drill` | `/learn/dopa-drill` | — | **第三方作品原样收录**（非官方中文版，原作 gear_machine，中文化 yuanyang749；代码 MIT，角色与名称仅限非商用），见 ADR-0017 | 已上线 |
| L10 | `信任的进化` | `evolution-of-trust` | `/learn/evolution-of-trust` | — | Nicky Case 原作 + 吴桐、唐鳳中文翻译（CC0）；字体与音效调整，见 ADR-0022 | 已上线（2026-10-26 首批） |

> L3–L8（名著故事馆、百花谱、全国地名速记、全国车牌字母速记、全国名牌速记、省份名牌连连看）已上线，清单以 `messages.learnModules` 为准。

公开 Learn 以 `messages.learnModules` 筛选结果为准，站长额外可见的模块见 [private-modules.ts](../apps/portal-web/src/features/learn/private-modules.ts)。

**V1 历史移植路线**
1. **阶段一**：原样移植现有 HTML/JS/CSS，接入 OneNova Learn 导航壳。
2. **阶段二**：统一样式、导航、字体与配色令牌。
3. **阶段三**：逐步组件化，接入学习进度与测验。

前置检查（收到源码后执行）：能否独立运行、有无不明外部依赖（CDN/远程接口）、有无内联脚本导致 CSP 冲突。

---

## 3. Labs 注册表

| 状态 | 内容 |
|---|---|
| 分类 | `lab-reserved` |
| 当前实验产品数量 | **0** |
| MVP 处理方式 | 仅 `/labs` 预留入口页，说明准入标准与 6 级状态标签 |

**明确排除**：`七张罚单海报`、`testgrokvideo` 等临时文件夹**不是产品**，不得录入。任何目录在未通过 §3.1 准入标准前，不进入产品体系。

### 3.1 Labs 准入标准（蓝图 §6.1，全部满足才可录入）
- [ ] 有明确问题定义和目标用户
- [ ] 至少有可演示的原型或概念验证
- [ ] 页面明确标注实验状态
- [ ] 不影响主品牌稳定产品体验

### 3.2 状态标签（蓝图 §6.2）
| 标签 | 含义 | 用户预期 |
|---|---|---|
| `Concept` | 只有概念、设计或演示 | 不承诺可用性 |
| `Alpha` | 核心功能可演示，变化较大 | 允许错误与数据丢失 |
| `Beta` | 主要功能可用，正在验证 | 鼓励反馈，不保证稳定 |
| `Candidate` | 接近正式发布 | 进行最后验证和迁移 |
| `Graduated` | 已从 Labs 毕业 | 进入正式 Products |
| `Archived` | 暂停或终止 | 保留说明，不再维护 |

> 数据库层已用 `CHECK (lab_stage IS NULL OR lifecycle = 2)` 强制：Labs 状态只能挂在 `lifecycle = Lab` 的产品上，防止误标到正式产品。

---

## 4. 待确认关系（蓝图 §4.1 + 附录 A）

这些**不阻塞 MVP 骨架开发**，但在产品内容正式录入后台前必须定案。

| # | 待确认项 | 影响 | 建议方案 | 状态 |
|---|---|---|---|---|
| N-01 | `RoadListen` 最终功能边界 | 产品页文案、分类 | 补一页简版 PRD | 待定 |
| N-02 | ~~字幕产品线三方关系~~ | — | — | **✅ 已定案（ADR-0013）**：`SubView` 是订阅统计工具、不属字幕线；`GPTSubtitleStudio` 更名 `SubtitleStudio`；`OneNovaSubtitleStudio` 为历史别名不建记录 |
| N-03 | `XComPlus` / `XComPlusNative` 版本策略 | 是否合并为一个产品的两个版本线 | 建议 `Standard / Native / Pro`，对外不暴露工程目录名 | 待定 |
| N-04 | ~~`BatchVisionStudio` 来源与定位~~ | — | — | **✅ 已定案（ADR-0013）**：确认为 Windows 桌面下载软件，转 `confirmed` |
| N-05 | `CodeMatePet` 来源与定位，及与 `PetForgeWeb` 关系 | 同产品 Web 端 vs 两个独立产品 | 建议归入"桌面宠物系列" | 待定 |
| N-06 | `DailyPulse` 功能定义 | 产品页无法写具体功能 | 补 PRD | 待定 |
| N-07 | `DatingWithMe` 是否公开 | 是否出现在产品中心 | **默认不公开**，完成合规评估前 `status = draft` | 待定 |

### 4.1 字幕产品线三方关系（N-02）—— ✅ 已定案

**2026-07-29 由 ADR-0013 定案关闭。** 结论：

```
SubtitleStudio           正式名（原 GPTSubtitleStudio），slug: subtitle-studio
                         交付形态按 ADR-0014 修订为 Windows 桌面版
OneNovaSubtitleStudio    历史别名，不建独立记录
SubView                  订阅会员统计工具，不属于字幕产品线
```

定案依据：`source/GPTSubtitleStudio/` 的内层目录名为 `OneNova_Subtitle_Studio_MVP/`、
打包配置为 `OneNovaSubtitleStudio.spec`，证实两者为同一产品的新旧名；
`SubView` 的源码依赖（Supabase + 本地通知 + 时区 + 图表）证实其为订阅管理工具。

**更名成本为零** —— 该产品尚未对外发布任何版本，无历史 slug 需要 301 重定向。

## 5. 产品素材状态

已确认：**素材缺失不阻塞平台骨架开发**。缺素材的产品使用统一占位方案。

| 素材 | 缺失时的处理 |
|---|---|
| 产品图标 | 默认品牌图标（首字母 + 品牌色圆角方形） |
| 封面图 | 统一渐变占位图 + 产品名 |
| 截图 / 演示 | 统一截图边框占位，标注"演示素材即将补充" |
| 更新日志 | 至少录入当前版本号与发布日期 |
| **SHA256** | **不可占位**。无哈希的安装包不允许上架下载中心（蓝图 §16 硬性要求） |

---

## 6. 安装包管理原则

已确认：**安装包不进 Git 仓库、不进 Docker 镜像。**

⚠ **带宽约束改变了存储策略。** 生产服务器公网带宽为 **3 Mbps（约 375 KB/s）**，本机直接提供安装包下载会占满全站带宽（50 MB 约需 2.3 分钟，期间网站基本不可用）。

| 阶段 | 文件位置 | 元数据位置 |
|---|---|---|
| 开发/验证 | 服务器 `/opt/onenovalab/shared/downloads/<slug>/<version>/<file>` | `catalog.product_assets` |
| **下载中心上线** | **阿里云 OSS 或火山引擎 TOS（前置条件，非后续优化）** | 同上，`storage_kind` = `oss` / `tos` |

**结论**：`storage_kind = local` 只用于开发与验证，不作为下载中心对外上线的方案。

**上传方式**：单个 ≤50 MB 可经后台上传；超过则 `scp` 至服务器目录后，在后台"登记本地文件"，由服务端计算 SHA256 并落库。

**待补充统计**（不阻塞开发）：单个安装包最大体积、全部安装包总体积 → 用于确定磁盘配额与 OSS 迁移时机。

---

## 7. 产品线定义

| code | 中文名 | 说明 |
|---|---|---|
| `mobile` | 移动应用 | Android / iOS App |
| `desktop` | 桌面软件 | Windows / macOS / Linux 客户端 |
| `extension` | 浏览器扩展 | Chrome / Edge 插件 |
| `online` | 在线工具 | 纯 Web 产品 |
| `ai` | AI 产品 | 以 AI 能力为核心 |
| `learn` | 互动学习 | OneNova Learn 模块 |
| `labs` | 实验产品 | OneNova Labs（当前为空） |

> 一个产品归属**一条主产品线**；跨形态（如同时有桌面版和 Web 版）通过 `platforms` 位标志表达，不重复建产品记录。

## 8. 人生场景（展示主分类）

2026-10-24 起，产品中心按**人生场景**分类，交付形态（§7）降为卡片标签与次级筛选（[ADR-0017](./adr/0017-life-scene-classification-and-dopa-drill.md)）。

| code | 场景名 | 副标题 |
|---|---|---|
| `family` | 学做爸妈 | 孕期、育儿、陪孩子学 |
| `ai` | 跟上 AI | 资讯、模型、用量、提问 |
| `video` | 做个视频 | 脚本、配音、字幕、成片 |
| `work` | 搞定工作 | 串口调试、批量抓图 |
| `money` | 管好钱包 | 房贷、投资、长期规划 |
| `life` | 过好日子 | 认路、吃饭、通勤、小乐趣 |
| `learning` | 边玩边学 | 名著、花草、地名、算术 |

- 场景名统一为 4 字动宾短语；新增场景先在此登记，再加到 `messages.scenes`。
- 每个产品与 Learn 模块必须有 1–3 个场景，第一个为主场景。
- 不是本站原创的条目必须标 `origin`：`curated`（收录 / 站外推荐）或 `adapted`（开源改编）。


## 9. 生活主题和个人模块

[ADR-0024](adr/0024-life-spaces-and-family-journey.md) 在产品场景之外增加以下主题。主题广场共用上面的七个场景 ID，另加三项。主题、具体模块、产品、学习条目分别统计。

| 主题 ID | 名称 | 副标题 | 现有入口示例 |
| --- | --- | --- | --- |
| `home` | 新房安家 | 选房、装修、置办家电 | 家电预算、房贷计算器 |
| `car` | 买车用车 | 选车、充电、用车开销 | Model Y 用车记 |
| `sport` | 运动健身 | 备赛、训练、完赛回顾 | 徐州半马 |

「学做爸妈」使用 `family`。迎接宝宝、小家计划、新生儿问答和知识自测共用新手父母产品，不增加产品数量。具体权限和入口见[家庭规格](prd/family.md)。主题和 ID 由平台统一维护，见[模块目录](../apps/portal-web/src/features/space/catalog.ts)。
