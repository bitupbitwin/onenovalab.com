# ADR-0013: 产品分类定案与 SubtitleStudio 更名

- 状态：已接受（第 3 节的展示部分被 ADR-0017 取代：产品中心改按人生场景分类，形态降为标签与次级筛选）
- 日期：2026-07-29
- 决策者：产品负责人

## 背景

`source/` 下 15 个产品源码库长期未与[产品注册表](../product-registry.md)对齐，导致：

1. 注册表对 `SubView` 的定位描述与实际源码不符；
2. 字幕产品线的三方关系（N-02）悬置，`OneNovaSubtitleStudio` 长期停在 `possible-alias`；
3. `BatchVisionStudio` 停在 `pending-confirmation`，无法进入公开目录；
4. 多个产品的交付形态（在线 / 桌面 / 移动）没有定论，产品中心无法分类展示。

配合[产品接入计划](../archive/product-integration-plan-v1.md)的实测盘点，产品负责人对以上各项做出定案。

## 决策

### 1. `SubView` 的定位更正

原描述「字幕查看、管理或辅助学习工具」**错误**，正确定位是**订阅会员统计工具**：统计自己订阅了多少平台的会员。

依据不只是产品负责人的说明，源码依赖也独立证实了这一点：

```
supabase_flutter            云端数据库
flutter_local_notifications 到期提醒
flutter_timezone / timezone 跨时区
fl_chart                    消费图表
```

这套依赖是订阅管理工具的标准配置，与字幕工具无关。

**`SubView` 暂不开发、不进入公开目录。**

### 2. `GPTSubtitleStudio` → `SubtitleStudio`（更名）

| 项 | 原值 | 新值 |
|---|---|---|
| 正式名 | `GPTSubtitleStudio` | **`SubtitleStudio`** |
| slug | `gpt-subtitle-studio` | **`subtitle-studio`** |
| 交付形态 | Windows | **Web + Windows** |

`OneNovaSubtitleStudio` 确认为同一产品的历史别名，**不建独立记录**，`possible-alias` 分类就此关闭。

源码侧的实证：`source/GPTSubtitleStudio/` 的内层目录名为 `OneNova_Subtitle_Studio_MVP/`，打包配置为 `OneNovaSubtitleStudio.spec`。

**N-02（字幕产品线三方关系）就此定案关闭**：`SubView` 不属于字幕线，字幕线只有一个产品。

### 3. 交付形态定案

一个产品只有一条记录，跨形态用 `platforms` 表达（注册表 §7），**不建两条记录**。

| 交付形态 | 产品 |
|---|---|
| **在线工具** | `MortgagePlanner`(已上线) · `DeepQuestion` · `PetForgeWeb` · `StockPilot` · `DailyPulse` · `AIModelHub` · `FreshParents` · `SubtitleStudio` |
| **桌面软件** | `Idea2Video` · `BatchVisionStudio` · `XComPlus` · `XComPlusNative` · `AIUsage` · `SubtitleStudio` |
| **浏览器扩展** | `ImageHarvester` |
| **移动应用** | `HotPotTimer` · `RoadListen` · `BumpGuide` · `MortgagePlanner` · `FreshParents` |

`SubtitleStudio` 与 `MortgagePlanner` 同时出现在两类形态下 —— 这正是 `platforms` 位标志要解决的问题。

### 4. `BatchVisionStudio` 转为 `confirmed`，中文定位更正

定位确认为**桌面软件**，供用户下载到本机使用。分类由 `pending-confirmation` 改为 `confirmed`，可进入公开产品目录。

**中文定位由「批量视觉处理」更正为「批量视频生成」**（2026-07-29 产品负责人确认，非笔误：产品做的是视频而非图像）。

⚠ **正式名 `BatchVisionStudio` 与 slug `batch-vision-studio` 均不变。** 此处只改中文定位描述，
不触发注册表 §0 的正式名变更流程 —— 英文名里的 `Vision` 与中文的「视频」不完全对应，
但更名的迁移成本（301、安装包、商店）不值得为此付出，产品负责人已知悉并接受。

### 5. 暂不开发 / 暂不公开

| 产品 | 处理 | 原因 |
|---|---|---|
| `SubView` | 暂不开发 | 另见下方风险 |
| `CodeMatePet` | 暂不开发 | 产品负责人决定 |
| `DatingWithMe` | **暂不公开** | 维持 N-07：合规评估完成前 `status = draft` |

### 6. `RoadListen` 不做 Web 版

它依赖 `flutter_tts` + `audio_service`，产品价值是「开车时听」。移动浏览器在切后台或锁屏时会挂起音频，Web 版会丢掉核心场景。**只做移动端 + 官网展示与 APK 下载。**

## 理由

- 定位描述错误会一路传染到产品页文案、分类、SEO 与数据库记录，越晚改成本越高。
- 字幕线三方关系悬置阻塞了整个下载中心的排期，而源码目录名提供了决定性证据。
- 「一个产品一条记录 + 形态位标志」避免同一产品在站内出现两条互相打架的条目（slug 冲突、SEO 自我竞争、下载入口分裂）。

## 放弃的方案

- **保留 `GPTSubtitleStudio` 原名**：`GPT` 前缀把产品绑死在特定技术实现上，且与内部已在使用的 `OneNova_Subtitle_Studio` 目录名不一致。
- **为 Web 版与桌面版各建一条产品记录**：违反注册表 §7，且会产生两个互相竞争的产品页。
- **`RoadListen` 一并做 Web 版**：技术上可行，但会交付一个在核心场景下不可用的产品。

## 后果

**需要跟进的迁移工作**（更名的影响面）：

| 项 | 状态 |
|---|---|
| slug `gpt-subtitle-studio` → `subtitle-studio` 的 301 重定向 | ⏳ 该产品尚未上线，**无历史 slug 需要重定向**，成本为零 |
| 已发布安装包内的产品名 | ⏳ 尚无对外发布版本，无需处理 |
| 应用商店 / 分发渠道名称 | ⏳ 尚未上架 |
| `source/GPTSubtitleStudio/` 目录名 | ⏳ 建议一并改名，但不阻塞 |

**更名成本之所以为零，是因为这个产品还没有对外发布过任何版本。** 一旦上线，slug 变更就必须保留 301 ≥12 个月（注册表 §0）。

**遗留风险**：`SubView` 依赖 Supabase（境外 SaaS）。若将来接入官网体系，需先评估备案主体下的数据存放合规要求。此项在该产品重启开发前不需处理。

## 推翻条件

- `SubtitleStudio` 的 Web 版与桌面版出现功能上的实质分叉，且用户认知上已是两个产品 → 届时才考虑拆成两条记录，并按注册表 §0 重新走流程。
- 移动浏览器普遍支持可靠的后台音频（Media Session + 唤醒锁）→ 重新评估 `RoadListen` 的 Web 版。
