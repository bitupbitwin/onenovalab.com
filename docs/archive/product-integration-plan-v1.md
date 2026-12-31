> 历史归档 · 仅供追溯。现行指引见[文档索引](../README.md)。

# 产品接入计划 —— source/ 如何绑定到官网

> **状态**：待产品负责人确认。**确认前不动代码、不改产品注册表。**
> **上游**：[产品注册表](../product-registry.md)（正式名唯一真源）、[技术实施方案](OneNova_Lab_Platform_技术实施方案_V1.0-Final.md)、ADR-0001/0002/0010
> **本文件不做的事**：不修改产品正式名、不新增产品记录、不改 slug。发现问题只提出，不自行更正（注册表 §0）。

---

## 0. 先说结论

**「绑定到网站」不是一件事，是三件成本差一个数量级的事。**

| 方式 | 含义 | 服务器成本 | 适用 |
|---|---|---|---|
| **A 目录绑定** | 产品只是**数据**：名称、简介、截图、下载链接。站点展示，不运行产品 | 零 | 全部 Mobile / Desktop / Extension |
| **B 静态嵌入** | 产品是**纯前端**，构建产物是静态文件，直接进 Next.js 路由 | 零 | Learn(FRA/PID)、DatingWithMe、重写后的 MortgagePlanner |
| **C 独立服务** | 产品需要**自己的后端进程** | **每个 100–300 MB 内存** | PetForgeWeb、StockPilot、DailyPulse、DeepQuestion |

**C 类是硬约束区。** 服务器实测内存 **1.6 GiB**，现在四个容器（portal-web / api / nginx / postgres）已经占掉大部分。ADR-0001 之所以定「单个 Next.js 应用」，就是这个原因。**C 类产品不能简单地"加一个服务"上去。**

另一个前提：**目前 catalog 表还没建**（数据库只有 `ops.site_settings`）。所以 A 类的任何产品今天都无法真正上站 —— 必须先做 M1 的 catalog schema。

**唯一今天就能推进、不依赖后端的两条线是 B 类：Learn 的 FRA/PID，和重写版 MortgagePlanner。** 建议从这两个开始。

---

## 1. source/ 实际盘点

全部实测，非推断。

| 目录 | 技术形态 | 判断依据 |
|---|---|---|
| `MobilePhoneTools/BumpGuide` | **Flutter** | `pubspec.yaml` + `lib/` + `android/` + `ios/` |
| `MobilePhoneTools/HotPotTimer` | **Flutter** | 同上 |
| `MobilePhoneTools/MortgagePlanner` | **Flutter** | 同上，19 个 dart 文件 / 5155 行 |
| `MobilePhoneTools/RoadListen` | **Flutter** | 同上 |
| `MobilePhoneTools/SubView` | **Flutter** | 同上 |
| `MobilePhoneTools/FreshParents` | **原生 Android** | `build.gradle.kts` + `gradlew`，Kotlin |
| `Learning/FRA` | **纯 HTML** | `index.html` + 4 个动画 HTML |
| `Learning/PID` | **纯 HTML** | `pid-tutorial.html` |
| `ImageHarvester` | **Chrome 扩展** | `manifest.json` + `background.js` |
| `DatingWithMe` | **纯前端 Web** | `index.html`，无后端目录 |
| `DeepQuestion` | **Web + 少量 API** | `index.html` + `api/generate.js` |
| `PetForgeWeb` | **Web + 后端** | `client/` + `server/` + `docker-compose.yml` |
| `StockPilot` | **Web + 后端** | `backend/` + `docker-compose.yml` |
| `DailyPulse` | **后端 + 安卓 + 原型** | `backend/` + `android/` + `prototype/` |
| `AIUsage` | **Python 桌面** | `config.example.json` + `dist/` |
| `BatchVisionStudio` | **Python 桌面** | `app.py` + `build_macos.sh` |
| `XComPlus` | **Python 桌面** | `X-COM+.spec`（PyInstaller） |
| `XComPlusNative` | **原生桌面** | `src/` + `build.bat` |
| `GPTSubtitleStudio` | **Python 桌面** | 内层 `OneNova_Subtitle_Studio_MVP/` + `.spec` |
| `AIModelHub` | **Python 脚本** | `ai_model_tracing.py` + `reports/` |
| `Idea2Video` | **三端齐全** | `apps/desktop/` + `apps/server/` + `apps/web/` |

---

## 2. 归类结果

按你给的分类，加上技术形态与绑定方式。**「需要做什么」一列是真实工作量，不是乐观估计。**

### 2.1 Web / 在线工具

| 产品 | 源码形态 | 绑定方式 | 需要做什么 |
|---|---|---|---|
| `DeepQuestion` | Web + `api/generate.js` | B（前端）+ C（生成接口） | 前端可直接嵌；`generate.js` 需改写为 Next.js Route Handler 并入现有进程，**不新起服务** |
| `PetForgeWeb` | client + server + compose | **C** | 后端需评估内存；先做 A 类展示，Web 上线待定 |
| `StockPilot` | backend + compose | **C** | 同上。另注册表标注**需合规说明**（股票分析） |
| `DailyPulse` | backend + android + prototype | **C** | 后端 + 定时抓取，内存与带宽都要评估 |
| `AIModelHub` | Python 脚本 + reports | **待定义** | 现在是「跑脚本产出报告」，不是 Web 应用。需先决定：静态报告页（B，便宜）还是实时查询（C，贵） |
| `MortgagePlanner` | Flutter | **B（重写）** | 见 §4 试点方案 |
| `FreshParents` | **原生 Android Kotlin** | **B（重写）** | ⚠ 没有任何自动路径可以把 Kotlin 安卓应用变成网页。要做刷题/考试 Web 版**等于重写**，只有题库数据可复用 |
| `GPTSubtitleStudio` | Python 桌面 | **C** | 字幕识别/翻译需要跑模型或调 API，Web 化是重活 |

### 2.2 Desktop / 桌面端

| 产品 | 源码形态 | 绑定方式 | 需要做什么 |
|---|---|---|---|
| `AIUsage` | Python 桌面 | **A** | 打包 + SHA-256 + 传 OSS |
| `XComPlus` | Python 桌面 | **A** | 同上 |
| `XComPlusNative` | 原生桌面 | **A** | 同上；另 N-03 待定：与 XComPlus 是否合并为一个产品的两条版本线 |
| `Idea2Video` | 三端齐全 | **A**（桌面）+ 后续 B/C（web） | 已有 `apps/web/`，值得单独评估能否走 B |
| `BatchVisionStudio` | Python 桌面 | **A** | ⚠ 注册表状态是 `pending-confirmation`，**当前不允许进公开目录**（见 §3） |
| `DatingWithMe` | 纯前端 Web | **B**（技术上） | ⚠ 注册表 N-07：**默认不公开**，合规评估前 `status = draft`（见 §3） |
| `GPTSubtitleStudio` | Python 桌面 | **A** | 桌面版直接走 A，比 Web 版现实得多 |

### 2.3 浏览器扩展

| 产品 | 源码形态 | 绑定方式 | 需要做什么 |
|---|---|---|---|
| `ImageHarvester` | Chrome 扩展 | **A** | 展示需按设计规范 §7.4：**逐条列出权限 + 为什么需要**，不可折叠。需从 `manifest.json` 提取权限清单 |

### 2.4 Learn / 互动学习

| 模块 | 源码形态 | 绑定方式 | 需要做什么 |
|---|---|---|---|
| `PID` | 纯 HTML | **B** | 按注册表 §2 三阶段：先原样移植挂路由，再统一令牌，最后组件化 |
| `FRA` | 纯 HTML（1 主页 + 4 动画） | **B** | 同上。⚠ 你写的是「FIA」，实际目录与注册表都是 **FRA**（Frequency Response Analysis） |

**移植前必须检查**（注册表 §2 已列）：能否独立运行、有无 CDN/远程接口依赖、有无内联脚本导致将来加 CSP 时冲突。

### 2.5 Mobile / 手机应用

你已明确这些将来都要转成网页形态。**两条线并行，不冲突**：A 类先让它们在站点上"可见可下载"，Web 化按 §4 的实测结论分批做。

| 产品 | 源码形态 | 目录绑定 | Web 化（见 §4） | 需要做什么 |
|---|---|---|---|---|
| `HotPotTimer` | Flutter | **A** | 低–中 | 打 APK + SHA-256 + 传 OSS；Web 版受后台计时限制，需用通知补 |
| `BumpGuide` | Flutter | **A** | **低** | 同上打包流程（对应你说的「怀孕指导」）；内容型，数据即资产 |
| `SubView` | Flutter | **A** | 中 | ⚠ 定位与注册表冲突（见 §3、§4.2）；依赖 Supabase，需评估数据存放 |
| `RoadListen` | Flutter | **A** | **高 —— 不建议做** | ⚠ Web 化会丢掉「开车时听」这个核心场景（见 §4.1）；另 N-01 待定：功能边界未定，产品页写不出具体文案 |

---

## 3. 必须你来决定的（我无权改）

### 3.1 名称与定位问题

| # | 问题 | 说明 |
|---|---|---|
| **P-1** | **`SubView` 到底是什么？** | 注册表写的是「**字幕**查看、管理或辅助学习工具」，你说是「用来统计**订阅**的工具」。这是两个完全不同的产品。定位不同，产品线归属、页面文案、和字幕产品线的关系全都不同 |
| **P-2** | **`FIA` 应为 `FRA`** | 源码目录与注册表均为 FRA。确认后按 FRA 走 |
| **P-3** | **`StockPilot` 你列了两次** | Web 组和"玩具软件"Web 组各一次。按一个处理 |
| **P-4** | **`CodeMatePet` 你没提** | 注册表里是 `pending-confirmation`。是漏了，还是不做了？ |
| **P-5** | **`GPTSubtitleStudio` 同时归 Web + Desktop** | 按注册表规则，一个产品只归**一条主产品线**，跨形态用 `platforms` 位标志表达，不建两条记录。建议主线 = Desktop，Web 版作为 platform 标志 |

### 3.2 一个可能已经解决的老问题

**N-02（字幕产品线三方关系）现在有了实证。**

`source/GPTSubtitleStudio/` 里面：
- 内层目录叫 `OneNova_Subtitle_Studio_MVP/`
- 打包配置叫 `OneNovaSubtitleStudio.spec`

这强烈指向：**`OneNovaSubtitleStudio` 就是 `GPTSubtitleStudio` 的新名字，不是独立产品** —— 与注册表把它标为 `possible-alias` 的判断一致。

再加上 P-1：如果 `SubView` 确实是订阅统计工具而非字幕工具，那它根本不属于字幕产品线，**N-02 就从"三方关系"塌缩成"一个产品的两个名字"**，可以直接定案。

需要你确认两件事：① SubView 的真实定位；② 字幕产品的正式名取 `GPTSubtitleStudio` 还是 `OneNovaSubtitleStudio`，另一个走 `slug_redirects` 归档。

### 3.3 需要注册表变更 / 合规评估的

| 产品 | 当前注册表状态 | 你的分类 | 需要的动作 |
|---|---|---|---|
| `BatchVisionStudio` | `pending-confirmation`，✕ 不进公开目录 | Desktop | 你确认来源与定位 → 改为 `confirmed` → 按注册表 §0 需新增 ADR |
| `DatingWithMe` | N-07「**默认不公开**，合规评估前 `status = draft`」 | Desktop | **先做合规评估**。这条我不能替你判断，也不建议在评估完成前上线 |

---

## 4. Flutter → Web：五个应用的实测可移植性

你要把手机应用改成网页形态，所以问题不是"能不能"，而是"每个多贵、哪个会掉价值"。

我按「是否 import `package:flutter`」把每个应用的代码切成**纯逻辑**与 **UI 层** —— 纯逻辑是能直接翻译的资产，UI 层反正要按新设计系统重做。

| 应用 | 总行数 | 纯逻辑 | 逻辑占比 | 原型 | Web 化难度 |
|---|---|---|---|---|---|
| `MortgagePlanner` | 5155 | 539 | 10% | **计算型** | **低** |
| `HotPotTimer` | 3103 | 609 | 19% | **内容 + 计时** | **低–中** |
| `BumpGuide` | 5162 | 1730 | 33% | **内容型** | **低** |
| `SubView` | 2397 | 740 | 31% | **数据 + 云同步** | **中** |
| `RoadListen` | 1429 | 377 | 26% | **设备型** | **高（会掉价值）** |
| `FreshParents` | 原生 Kotlin | — | — | **题库型** | **中（等于重写）** |

### 4.1 三种原型，三种做法

**计算型 —— 逻辑就是产品。**
`MortgagePlanner`。核心是纯函数，翻译过来就行，结果可逐位比对验证。见 §5。

**内容型 —— 数据就是产品。**
`BumpGuide`（`standard_data.dart` 888 行孕期指导数据）、`HotPotTimer`（`default_items.dart` + `default_sauces.dart` 241 行食材/蘸料）、`FreshParents`（题库）。
这类应用真正值钱的是**内容**，代码只是它的展示壳。做法是：把数据抽成 JSON 或进数据库，UI 用站点设计系统重做。**`FreshParents` 是原生 Kotlin，代码一行都用不上，但题库数据完全可复用** —— 所以它虽然"等于重写"，实际成本远没有听起来那么高。

**设备型 —— Web 化会掉价值。**
`RoadListen`。它的依赖说明了一切：

```
flutter_tts            文字转语音
audio_service          后台音频
syncfusion_flutter_pdf PDF 解析
file_picker            本地文件
```

它是"把文档念给开车的你听"。Web 上：TTS 有 Web Speech API ✓，PDF 有 pdf.js ✓，文件有 File API ✓ —— 但**移动浏览器会在切到后台或锁屏时挂起音频**。而"开车时听"这个核心场景，恰恰全程都在后台。

**结论：`RoadListen` 不建议做 Web 版。** 它是这批里唯一一个 Web 形态会丢掉产品本身理由的。官网上按 A 类做展示 + APK 下载即可。

### 4.2 顺带确认了一个注册表错误

`SubView` 的依赖清单：

```
supabase_flutter            云端数据库
flutter_local_notifications 本地通知
flutter_timezone / timezone 时区
fl_chart                    图表
```

云同步 + 到期提醒 + 跨时区 + 消费图表 —— 这是**订阅管理工具**的标准配置，和"字幕查看工具"毫无关系。

**这实证了 §3 的 P-1：注册表对 `SubView` 的定位描述是错的**，你说的"统计订阅的工具"才对。按注册表 §0，定位描述的更正需要你来做，我只提出。

同时这让 **N-02 塌缩**：`SubView` 根本不在字幕产品线里，字幕线只剩 `GPTSubtitleStudio` 与它的旧名 `OneNovaSubtitleStudio` 之间取舍。

⚠ 另注意：`SubView` 依赖 **Supabase**（境外 SaaS）。它要接进官网体系的话，涉及数据存放位置，与 ICP 备案主体下的合规要求需要一并考虑 —— 这条我不能替你判断。

---

## 5. 试点方案：MortgagePlanner → 在线工具

你点名的例子，也是三种原型里最干净的一个。

### 5.1 代码构成

| 部分 | 行数 | 占比 |
|---|---|---|
| `lib/core/`（纯业务逻辑） | **539** | 10% |
| `lib/features/` + `providers/`（Flutter UI） | 4616 | 90% |

`lib/core/` 的全部 import 只有 `dart:math` 和它自己的 model 文件 —— **零 Flutter 依赖，是纯计算**。四个公开入口：

```
simulate(LoanInput)              等额本息 / 等额本金
compareFlushModes(...)           提前还款：缩期 vs 减额
buildSnapshots(...)              逐年快照
simulateCombined(HouseInput)     组合贷（商贷 + 公积金）
```

### 5.2 两条路线

| | 路线 A：`flutter build web` | 路线 B：核心逻辑重写为 TypeScript |
|---|---|---|
| 工作量 | 小（启用 web 后基本能跑） | 中（翻译 539 行纯计算 + 重做 UI） |
| **首次加载体积** | **~1.5–2 MB**（CanvasKit）或 ~600 KB–1 MB（HTML renderer） | **~15 KB** |
| 3 Mbps 下的代价 | **一个访客要吃掉全站 4–5 秒带宽** | 可忽略 |
| 视觉一致性 | Flutter 自带 Material 风格，与站点设计系统**完全不一致** | 原生使用站点令牌 |
| 是否满足设计规范 §7.2 | ❌ 规范要求 Demo ≤ 30 KB gz | ✅ |
| SEO / 可访问性 | Canvas 渲染，基本没有 | 正常 DOM |

**建议路线 B。** 理由不是"重写更优雅"，是**带宽**：服务器 3 Mbps ≈ 375 KB/s，这是决定了安装包必须走 OSS 的同一条约束（ADR-0010）。往首页链路上挂一个 2 MB 的 Flutter bundle，和自己提供安装包下载是同一类错误。

而且 90% 的 Flutter 代码是 UI，本来就要按新设计系统重做 —— 真正要"移植"的只有那 539 行计算。

### 5.3 落地形态

按设计规范 §7.2，Web 容器是六类里**唯一允许内嵌交互**的：

```
/tools/mortgage-planner     ← 新路由，浏览器窗口容器 + 可直接运行的 Demo
/products/mortgage-planner  ← 产品页，讲清楚它解决什么问题，CTA「立即使用」指向上面
```

计算逻辑放 `packages/utils/`（现在是空目录，这是它第一个真实用途），纯函数 + 单元测试，用注册表里的真实还款场景做用例 —— 房贷计算错一分钱都是事故，必须有测试。

---

## 6. 建议实施顺序

| 阶段 | 内容 | 为什么排这个位置 |
|---|---|---|
| **0** | 你确认 §3 的 P-1～P-5 与两项注册表变更 | 名称定位不定，后面全是返工 |
| **1** | **Learn: PID + FRA 原样移植挂路由** | 纯静态，零后端，零内存成本，今天就能做 |
| **2** | **MortgagePlanner 核心逻辑 → TS + `/tools/` 路由** | 同样零后端；产出第一个"打开网页就能用"的产品，验证 Web 容器规范 |
| **3** | M1 catalog schema（products / versions / assets） | A 类产品全部卡在这里 —— 没有表就没有目录 |
| **4** | A 类批量接入：Desktop 4 个 + Mobile 4 个 + Extension 1 个 | 打包 → SHA-256 → OSS → 后台录入 |
| **5** | C 类逐个评估 | 要先量每个后端的常驻内存，再决定谁能上、谁改写成 Route Handler、谁暂时只做展示 |

**阶段 1 和 2 不依赖数据库、不占服务器内存、不需要等备案。** 这是当前唯一能立刻产生可见成果的路径。

---

## 7. 遗留待办

- `Idea2Video/apps/web/` 已存在，需单独评估能否走 B 类（如果是纯前端，可能是第二个低成本 Web 产品）
- `AIModelHub` 需先定义"Web 版是什么"，再谈绑定
- `ImageHarvester` 的权限清单需从 `manifest.json` 提取，作为产品页必填字段
- `source/` 已在 `.gitignore`；其中 5 个库无独立 `.git`，接入前需确定各自的版本来源与发布流程
- `AIUsage/config.json` 含 `token` 键 —— 打包发布流程必须确保它不进安装包
