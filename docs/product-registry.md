# OneNova Lab 产品注册表

> **状态**：V1.0-Final 冻结版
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

## 1. 正式产品注册表

图例：`◎` MVP 需录入内容 · `○` MVP 可占位 · `—` MVP 不上线 · `✕` 待确认，不进入公开产品目录

| # | 产品线 | **正式名称（不可改）** | URL slug | 中文定位 | 当前形态 | 命名状态 | 规划阶段 | MVP |
|---|---|---|---|---|---|---|---|---|
| 01 | Mobile | `BumpGuide` | `bump-guide` | 孕期阶段指导与家庭任务助手 | Android App | 已确定 | V2 网站化 | ○ |
| 02 | Mobile | `FreshParents` | `fresh-parents` | 新手父母知识、题库与考试平台 | Android App | 已确定 | V2 网站化 | ○ |
| 03 | Mobile | `HotPotTimer` | `hot-pot-timer` | 火锅食材分类计时与提醒工具 | Android App | 已确定 | V2 / PWA | ○ |
| 04 | Mobile | `MortgagePlanner` | `mortgage-planner` | 房贷、提前还款与购房成本规划 | Android App | 已确定 | **V1 首个在线产品** | ◎ |
| 05 | Mobile | `RoadListen` | `road-listen` | 驾车或通勤场景的听学/内容播放工具 | Android App | 已确定 | 待补 PRD | ○ |
| 06 | Mobile | `SubView` | `sub-view` | 字幕查看、管理或辅助学习工具 | Android App | 已确定 | 待明确与字幕线关系 | ○ |
| 07 | Desktop | `AIUsage` | `ai-usage` | AI 平台使用量监控 | Windows | 已确定 | 正式产品 | ◎ |
| 08 | Desktop | `XComPlus` | `xcom-plus` | 开发者串口工具（定制升级版） | Windows EXE | 已确定 | 正式产品 | ◎ |
| 09 | Desktop | `XComPlusNative` | `xcom-plus-native` | 原生版串口工具 | Windows 原生 | 已确定 | 待定版本关系 | ○ |
| 10 | Extension | `ImageHarvester` | `image-harvester` | 浏览器图片批量抓取 | Chrome 插件 | 已确定 | 正式产品 | ◎ |
| 11 | AI/Desktop | `Idea2Video` | `idea-2-video` | 从想法生成脚本、画面、配音与标题 | 桌面 / 本地 Web | 已确定 | V2 creator 子域名 | ○ |
| 12 | AI/Desktop | `DeepQuestion` | `deep-question` | 问题与思考生成 | 桌面 / 本地 Web | 已确定 | Web 优先 | ○ |
| 13 | Desktop | `BatchVisionStudio` | `batch-vision-studio` | 批量视觉处理 | 桌面 / 本地 Web | **pending-confirmation** | 见 §1.1 | ✕ |
| 14 | AI | `AIModelHub` | `ai-model-hub` | AI 模型信息与能力中心 | 桌面 / 本地 Web | 已确定 | Web 优先 | ○ |
| 15 | Finance | `StockPilot` | `stock-pilot` | 股票分析 | 桌面 / Web | 已确定 | 需合规说明 | ○ |
| 16 | Pet | `PetForgeWeb` | `pet-forge-web` | 桌面宠物生成/定制 | 本地 Web | 已确定 | 待明确与客户端关系 | ○ |
| 17 | AI/Desktop | `GPTSubtitleStudio` | `gpt-subtitle-studio` | 字幕识别与翻译 | Windows / 在线轻量版 | 已确定 | V2 subtitle 子域名 | ◎ |
| 18 | Pet | `CodeMatePet` | `code-mate-pet` | 编程主题桌面宠物 | Windows | **pending-confirmation** | 见 §1.1 | ✕ |
| 19 | Content | `DailyPulse` | `daily-pulse` | 每日资讯与信息摘要 | 桌面 / 本地 Web | 已确定 | 待补 PRD | ○ |
| 20 | Social | `DatingWithMe` | `dating-with-me` | 互动陪伴或关系体验产品 | 桌面 / 本地 Web | 已确定 | **需定位与合规评估后决定是否公开** | — |

### 1.1 待确认产品（不计入正式公开产品数量）

以下产品**保留名称与 slug 占位，但不进入公开产品目录**，待产品负责人确认来源与定位：

| 正式名称 | slug | status | public | 处理方式 |
|---|---|---|---|---|
| `BatchVisionStudio` | `batch-vision-studio` | `pending-confirmation` | `false` | 数据库 `status = draft`，不生成公开页面、不出现在产品中心与下载中心 |
| `CodeMatePet` | `code-mate-pet` | `pending-confirmation` | `false` | 同上 |

**产品数量口径**：

| 口径 | 数量 |
|---|---|
| 注册表登记总数 | 20 |
| 待确认（`pending-confirmation`） | 2（BatchVisionStudio、CodeMatePet） |
| 需合规评估后决定是否公开（DatingWithMe） | 1 |
| **正式公开产品** | **17** |

> slug 占位由已确认规则机械推导（PascalCase → kebab-case，数字与单词间加连字符），确认时可调整，尚未落库，改动成本为零。

---

## 2. Learn 模块注册表

Learn 模块不是独立产品，是 `OneNova Learn` 下的知识模块。

| # | 模块名 | slug | 路由（MVP） | 路由（拆分后） | 内容现状 | 阶段 |
|---|---|---|---|---|---|---|
| L1 | `PID` | `pid` | `/learn/pid` | `learn.onenovalab.com/pid` | 已有本地互动 HTML | V1 移植 |
| L2 | `FRA` | `fra` | `/learn/fra` | `learn.onenovalab.com/fra` | 已有本地互动 HTML | V1 移植 |

**V1 移植路线**（已确认，不重写）：
1. **阶段一**：原样移植现有 HTML/JS/CSS，接入 OneNova Learn 导航壳。
2. **阶段二**：统一样式、导航、字体与配色令牌。
3. **阶段三**：逐步组件化，接入学习进度与测验。

前置检查（收到源码后执行）：能否独立运行、有无不明外部依赖（CDN/远程接口）、有无内联脚本导致 CSP 冲突。

---

## 3. Labs 注册表

| 状态 | 内容 |
|---|---|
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
| N-02 | **字幕产品线三方关系** | 见下方 §4.1 | 三者一并定案 | **待定** |
| N-03 | `XComPlus` / `XComPlusNative` 版本策略 | 是否合并为一个产品的两个版本线 | 建议 `Standard / Native / Pro`，对外不暴露工程目录名 | 待定 |
| N-04 | `BatchVisionStudio` 来源与定位 | 是否为正式产品 | 确认前 `pending-confirmation` | 待定 |
| N-05 | `CodeMatePet` 来源与定位，及与 `PetForgeWeb` 关系 | 同产品 Web 端 vs 两个独立产品 | 建议归入"桌面宠物系列" | 待定 |
| N-06 | `DailyPulse` 功能定义 | 产品页无法写具体功能 | 补 PRD | 待定 |
| N-07 | `DatingWithMe` 是否公开 | 是否出现在产品中心 | **默认不公开**，完成合规评估前 `status = draft` | 待定 |

### 4.1 字幕产品线三方关系（N-02）

需一并确认下列三者的关系：

```
GPTSubtitleStudio        已登记，slug: gpt-subtitle-studio
SubView                  已登记，slug: sub-view
OneNovaSubtitleStudio    possible-alias-or-duplicate，未登记
```

`OneNovaSubtitleStudio` 当前标记为 **`possible-alias-or-duplicate`**（可能是别名或重复条目）。

**定案前的处理（硬性）**：

- ✕ 不生成三个公开产品页面
- ✕ 不创建重复数据库记录
- ✕ 不分配独立下载入口
- ✕ 不为 `OneNovaSubtitleStudio` 确定最终 slug

需要确认的问题：三者是同一产品的不同世代名称，还是不同产品？若为同一产品，正式名取哪一个、其余是否归档为历史别名（走 `slug_redirects`）？`SubView` 作为移动端字幕工具，是独立产品还是字幕产品线的移动端？

---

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

| 阶段 | 文件位置 | 元数据位置 |
|---|---|---|
| MVP | 服务器 `/opt/onenovalab/shared/downloads/<slug>/<version>/<file>` | `catalog.product_assets` |
| 后续 | 阿里云 OSS 或火山引擎 TOS | 同上，`storage_kind` 切换为 `oss` / `tos` |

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
