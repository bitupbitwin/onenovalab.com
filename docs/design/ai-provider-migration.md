# AI Provider 配置与迁移说明

> 统一迁移到**火山方舟 Agent Plan**。
> 更新于 2026-08-02。代码位置：`apps/portal-web/src/lib/ai/`

---

## 0. 一句话

站点里真正调用 AI 的只有**两个功能**，都已迁到 Agent Plan 专用接口 `/api/plan/`；
视频能力**未迁移，标记 BLOCKED**；TTS / ASR **当前项目没有接入点**，只登记了配置位。

---

## 1. 全站 AI 使用盘点

| 产品 / 功能 | 代码路径 | AI 能力 | 迁移前 | 迁移后 | 配置变量 | 调用端 | 状态 |
|---|---|---|---|---|---|---|---|
| 深度提问 | `features/tools/deep-question/actions.ts` | 文字生成 | DeepSeek `api.deepseek.com`，`deepseek-chat` | Ark Agent Plan，`doubao-seed-2.1-turbo` | `ARK_PLAN_TEXT_*` | **Next.js 服务端**（Server Action） | ✅ 已迁移 |
| 桌面宠物工坊 | `features/tools/pet-forge/actions.ts` | 图片生成 | 未指定厂商（`PET_FORGE_BASE_URL` 默认空，从未配置） | Ark Agent Plan，`doubao-seedream-5.0-lite` | `ARK_PLAN_IMAGE_*` | **Next.js 服务端**（Server Action） | ✅ 已迁移 |
| AI 模型中心 | `features/tools/ai-model-hub/providers.ts` | — | — | — | — | 静态数据 | **未接入**。是资料索引页，正文列各厂商链接但不发任何请求 |
| 房贷计算器 | `features/tools/mortgage-planner/` | — | — | — | — | 浏览器内纯计算 | **未接入** |
| 新手父母 | `features/tools/fresh-parents/` | — | — | — | — | 服务端取题，无 AI | **未接入** |
| Learn PID / FRA | `public/learn-modules/` | — | — | — | — | 静态 HTML | **未接入** |
| ASP.NET API | `apps/api/` | — | — | — | — | — | **未接入**。全项目搜索无任何 AI 调用 |
| 下载 / 产品 / 法务等页面 | `app/(site)/**` | — | — | — | — | — | **未接入** |

### 不在本次范围内

`source/` 目录下的产品源码（`Idea2Video`、`StockPilot`、`DailyPulse`、
`BatchVisionStudio`、`GPTSubtitleStudio` 等）确实调用多家 AI，但：

- `source/` 已在 `.gitignore`，**不属于本仓库的构建与部署链路**
- 各自是独立代码库，有独立的发布流程
- 其中 `Idea2Video/apps/web/src/providerPresets.ts` 已自带 Agent Plan 预设

它们的迁移是**独立工程**，需要产品负责人单独排期。本次不动。

---

## 2. 最终模型映射

| 能力 | 模型 | 端点 | 状态 |
|---|---|---|---|
| 文字生成 | `doubao-seed-2.1-turbo` | `https://ark.cn-beijing.volces.com/api/plan/v3/chat/completions` | ✅ |
| 图片生成 | `doubao-seedream-5.0-lite` | `https://ark.cn-beijing.volces.com/api/plan/v3/images/generations` | ✅ |
| 视频生成 | 未设定 | `.../api/plan/v3/contents/generations/tasks` | ⛔ **BLOCKED** |
| TTS | `doubao-seed-tts-2.0` / `seed-tts-2.0` | `openspeech.bytedance.com/api/v3/plan/tts/*` | 无接入点 |
| ASR | `doubao-seed-asr-2.0` / `volc.seedasr.sauc.duration` | — | 无接入点 |

**为什么文字统一用 `doubao-seed-2.1-turbo` 而不是 `auto`**：当前唯一的文字场景是
「按分类原则生成 6 条问题」，输出是纯文本行、上下文很短、无结构化约束、对延迟敏感。
固定模型便于复现与排障；`auto` 的自动路由会让同样的输入在不同时间得到不同风格，
排查「为什么今天生成质量变差」时无从下手。需要时可用 `ARK_PLAN_TEXT_MODEL` 覆盖。

---

## 3. 视频为什么是 BLOCKED

控制台列出了 `doubao-seedance-1.5-pro`，但**「出现在套餐列表里」不等于
「当前账号能经 `/api/plan/` 调用成功」**。

我尝试核对官方文档：`docs.volcengine.com` 的相关页面是 JS 渲染的，抓取到的正文为空，
**无法从官方文档确认**该模型在 Agent Plan Medium 下的调用权限。

因此按既定原则处理：

- `resolveVideoConfig()` **恒返回不可用**，不发任何请求
- `ARK_PLAN_VIDEO_MODEL` 默认留空，填了也不生效
- **绝不退到 `/api/v3`** —— 那条路能跑通，但会按量计费
- 未删除任何现有视频相关代码

**解除阻塞需要**：产品负责人用真实账号对 `/api/plan/v3/contents/generations/tasks`
发一次最小请求，确认返回不是 401/403/模型不可用，并把实际响应状态（不含密钥）反馈回来。

---

## 4. 安全设计

### 4.1 端点硬校验

`validatePlanEndpoint()` 对每次配置解析执行：

1. 命中 `/api/v3` 或 `/api/coding/` → 判为 `paid_endpoint`，**请求发不出去**
2. 不含 `/api/plan/` → 判为 `not_plan_endpoint`

顺序有意为之：误配成按量付费时，报错直接说「这是按量付费路径」，而不是含糊的
「不是套餐接口」，排障少绕一圈。

### 4.2 不做付费回退

额度耗尽、订阅过期、模型下线、鉴权失败时**一律安全失败**：

| 功能 | 失败后的行为 |
|---|---|
| 深度提问 | 降级到内置 220 条**本地题库**（免费、离线），并把不可用原因回传界面 |
| 桌面宠物工坊 | 返回可读错误，不生成 |

深度提问的本地题库降级**不是付费回退** —— 它不调用任何外部服务、不产生费用。
且返回值带 `reason` 字段，界面能如实告诉用户「AI 暂不可用」，
而不是假装一切正常 —— 静默降级会让额度耗尽这类问题永远没人发现。

### 4.3 重试策略

| 情况 | 是否重试 |
|---|---|
| 网络超时、连接中断 | ✅ 最多 3 次，指数退避 |
| 429 限流 | ✅ |
| 5xx | ✅ |
| **401 / 403 鉴权失败** | ❌ 重试改变不了结果，只会放大失败次数并可能触发风控 |
| **404 模型不存在** | ❌ |
| **400 / 422 参数错误** | ❌ |
| 响应无法解析 | ❌ |

### 4.4 密钥不出服务端

- 密钥只经 `process.env.ARK_PLAN_API_KEY` 在服务端读取
- **禁止 `NEXT_PUBLIC_` 前缀**
- `lib/ai/providers.ts` 有运行时守卫：在浏览器中被求值立即抛错
- 构建后实测：客户端 chunk 中 `ARK_PLAN_API_KEY` / `ark.cn-beijing.volces.com` /
  `Bearer` **命中数均为 0**

### 4.5 日志

失败日志只记录：**脱敏后的端点**（去查询串）、尝试次数、错误类别、HTTP 状态码。
不记录 Authorization、密钥、请求体、完整 URL。

---

## 5. 环境变量

| 变量 | 用途 | 是否已有配置入口 | 本地是否缺少 | 生产能否确认 | 由谁填写 |
|---|---|---|---|---|---|
| `ARK_PLAN_API_KEY` | **[SECRET]** Agent Plan 密钥 | ✅ `.env.example` + `portal-web.env` | 缺少（未配置） | **无法从本地仓库确认，需部署人员在服务器上检查** | **产品负责人** |
| `AI_QUOTA_INTERNAL_TOKEN` | **[SECRET]** 图片生成配额内部令牌 | ✅ `api.env` 与 `portal-web.env` 同值 | 缺少时宠物工坊关闭 | 同上 | **产品负责人在 Workbench 生成并写入** |
| `ARK_PLAN_TEXT_BASE_URL` | 文字端点 | ✅ | 有默认值 | 同上 | 可选，通常不需改 |
| `ARK_PLAN_TEXT_MODEL` | 文字模型 | ✅ | 有默认值 | 同上 | 可选 |
| `ARK_PLAN_IMAGE_ENDPOINT` | 图片端点 | ✅ | 有默认值 | 同上 | 可选 |
| `ARK_PLAN_IMAGE_MODEL` | 图片模型 | ✅ | 有默认值 | 同上 | 可选 |
| `ARK_PLAN_VIDEO_MODEL` | 视频模型 | ✅ | 留空 | 同上 | **待解除 BLOCKED 后** |
| `AI_PAID_FALLBACK_ENABLED` | 付费回退 | ✅ | 默认 false | 同上 | **保持 false** |

> 文字能力需要 `ARK_PLAN_API_KEY`；宠物工坊另外需要两个服务共享的 `AI_QUOTA_INTERNAL_TOKEN`，以便先预留持久额度再请求图片模型。令牌缺失时宠物工坊保持关闭。

### 本地开发

在 `apps/portal-web/.env.local` 写入 `ARK_PLAN_API_KEY=<你的密钥>`。
该文件已被 `.gitignore` 覆盖。不填也能跑 —— AI 功能会安全降级。

### 生产

`ARK_PLAN_API_KEY` 写入服务器上的 `/opt/onenovalab/env/portal-web.env`；`AI_QUOTA_INTERNAL_TOKEN` 在 Workbench 中生成后以同一个值写入 `env/api.env` 和 `env/portal-web.env`（compose 通过 `env_file` 注入）。具体命令与迁移前备份顺序见[历史修复记录](../archive/reviews/OneNovaLab_P1缺陷修复记录_2026-09-29.md)。
**不要**写进仓库、compose、镜像或日志。

---

## 6. 怎么确认没有调用按量付费接口

三层，都可复现：

1. **代码层**：`lib/ai/config.test.ts` 断言 `/api/v3`、`/api/coding/` 与各家
   第三方端点全部被拒绝
2. **全仓层**：`lib/ai/no-paid-endpoint.test.ts` 扫描 `src/**` 下所有 `.ts/.tsx`，
   断言不存在任何付费端点字面量。这条防的是「有人绕过 `lib/ai` 直接写 fetch」
3. **产物层**：构建后 grep `.next/static/`，确认客户端不含密钥与端点

账单侧的最终确认仍需你在火山方舟控制台核对：**按量付费用量应保持为 0**。

---

## 7. 如何恢复旧 Provider

**默认不得自动恢复。** 若确需回到 DeepSeek 等：

1. 这是一次**有成本的决策**，需要产品负责人明确同意
2. 在 `lib/ai/config.ts` 中新增该 Provider 的解析函数，
   **不要**把它塞进 `validatePlanEndpoint` 的例外
3. 同步更新 `no-paid-endpoint.test.ts` 的豁免名单，并说明补偿性检查
4. 更新本文档与 `.env.example`

不要用「临时改个环境变量」的方式绕过 —— 端点校验会直接拒绝。这是设计如此。

---

## 8. 仍待确认

| # | 事项 |
|---|---|
| V-1 | `doubao-seedance-1.5-pro` 在 Agent Plan Medium 下是否真的可调用 |
| V-2 | 三个模型名（text / image / video）是否与官方文档一致 —— 官方文档站 JS 渲染，本次无法核实 |
| V-3 | 是否需要为 `source/` 下的独立产品单独排期迁移 |
| V-4 | TTS / ASR 目前没有任何接入点，是否需要新建功能 |
