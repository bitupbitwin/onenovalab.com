# 项目进度总结

> **本文是进度的唯一真源。** 不要再新建其他进度文档 —— 多份必然互相矛盾。
> 更新于 2026-09-25。部署与服务器状态见 [HANDOFF.md](./HANDOFF.md)；文档权威层级见 [README.md](./README.md)。

---

## 一句话现状

**基础设施已上线，官网前台从骨架变成了有真实内容的站点：5 个在线工具可用、2 个学习模块可用、下载通道已建好等安装包。**
仍未完成的核心是 **M1 后端**（catalog 数据库、管理后台、账号体系）与 **P0 证书自动续期**。

---

## 一、已完成

### 1.1 基础设施与部署

| 项 | 状态 |
|---|---|
| 域名、HTTPS、四容器栈上线 | ✅ 线上可访问 |
| CI（3 job）+ Release 流水线 | ✅ 全绿 |
| 镜像经 ACR 分发，digest 钉死 | ✅ |
| ICP 备案 | ✅ 已通过（沪ICP备2026037572号-1），已显示在页脚 |

### 1.2 设计系统（ADR-0012）

| 项 | 状态 |
|---|---|
| 视觉方向 Precision in Motion / Clean Future Lab | ✅ 已定案 |
| 设计令牌：冷青 + 落点橙双色、两级边框、间距/时长/缓动 | ✅ 全部色值经脚本验证在 sRGB 内且满足 WCAG AA |
| 动效基础设施：击球反馈、轨道、卡片抬升 | ✅ 零 JavaScript，全 CSS |
| 深浅双主题 + 三态切换 + 防闪烁 | ✅ |
| 首页首屏产品轨道 | ✅ 光点延迟由椭圆弧长数值积分解出 |
| 完整规范文档 | ✅ [docs/design/ui-design-spec-v1.md](./design/ui-design-spec-v1.md) |

### 1.3 前台页面

| 页面 | 状态 |
|---|---|
| 首页（Hero + 六类形态入口 + 精选产品 + 真实统计） | ✅ |
| 产品中心 `/products`（按交付形态筛选） | ✅ |
| 产品详情 `/products/[slug]`（17 个静态预渲染） | ✅ |
| 下载中心 `/downloads` + `/downloads/[slug]` | ✅ 通道已建好，等安装包 |
| 学习 `/learn` + `/learn/[module]` | ✅ |
| 在线工具 `/tools/[slug]` | ✅ |
| 关于 `/about` | ✅ 含设计规范 §7 的个人化模块 |
| 联系 `/contact` | ✅ 反馈表单待 M1，当前指向 GitHub Issues |
| 隐私政策 / 用户协议 `/legal/*` | ✅ 依据站点实际行为逐条写出，**待产品负责人确认** |
| Labs `/labs` | ⬜ 仍是占位（当前 0 个实验产品，符合预期） |

### 1.4 已上线的在线工具（5 个）

| 工具 | 路径 | 说明 |
|---|---|---|
| 房贷计算器 | `/tools/mortgage-planner` | 移植自 Flutter 的 539 行纯计算；组合贷、提前还款、月冲年冲。**43 项单元测试**，期望值用教科书公式独立算出 |
| 深度提问 | `/tools/deep-question` | 10 个出题分类、220 条题库原样移植；接 AI 生成，未配密钥时降级本地题库 |
| AI 模型中心 | `/tools/ai-model-hub` | 33 家厂商模型对照，每条附官方来源 |
| 新手父母 | `/tools/fresh-parents` | 167 道题，练习 + 考试两种模式 |
| 桌面宠物工坊 | `/tools/pet-forge-web` | 阶段 A 免费预览闭环。**未接图像生成 API，当前显示「筹备中」** |

### 1.5 学习模块（2 个）

`/learn/pid`、`/learn/fra` —— 原样移植，6 个文件内容逐字符一致，用 iframe 隔离以免主站将来上 CSP 时被迫开 `unsafe-inline`。

### 1.6 产品分类定案（ADR-0013 / ADR-0014）

- **N-02 关闭**：`GPTSubtitleStudio` → `SubtitleStudio`，`OneNovaSubtitleStudio` 为历史别名。更名成本为零（尚未发布过版本）
- **N-04 关闭**：`BatchVisionStudio` 转 `confirmed`，中文定位改为「批量视频生成」
- `SubView` 定位更正为订阅统计工具（原注册表写错），暂不开发
- `SubtitleStudio` 只做桌面版（ADR-0014）
- `RoadListen` 不做 Web 版（后台音频受限）

---

## 二、未完成

### 2.1 阻塞性的

| 优先级 | 项 | 说明 |
|---|---|---|
| **P0** | **portal-web 被入侵后的恢复** | Next.js 15.5.4 远程代码执行漏洞导致容器被植入挖矿程序、首页被劫持跳转。代码侧已修复，服务器恢复步骤见 [runbook/incident-2026-09-portal-web.md](./runbook/incident-2026-09-portal-web.md) |
| **P0** | **证书自动续期** | Let's Encrypt 证书 **2026-10-23 到期**，目前无自动续期。最晚 **2026-09-15** 前完成 dry-run |
| **P1** | 公安联网备案 | ICP 备案通过后 30 日内需在 beian.mps.gov.cn 办理，办完后页脚补公安备案号与图标。需产品负责人本人操作 |
| **P1** | 完成首次部署阶段 7–15 | 服务器上的 compose 与 `.env` 尚未更新到 ADR-0011 之后的版本 |
| **P1** | **M1 catalog 数据库** | 当前只有 `ops.site_settings`。产品/版本/安装包数据全靠前端临时表硬编码，后台无法录入 |
| **P1** | OSS RAM 子账号 + 签名算法真实验证 | 签名写错的表现是 403，本地无法验证。**下载中心真正可用的前提** |

> 部署分阶段任务书见 [runbook/deploy-brief-for-assistant.md](./runbook/deploy-brief-for-assistant.md)。

### 2.2 产品侧待办

| 项 | 卡在哪 |
|---|---|
| 安装包上架（移动应用 3 个 + 桌面 5 个 + 扩展 1 个） | 通道已建好，等你构建安装包并上传 OSS。流程见 [runbook/publish-a-release.md](./runbook/publish-a-release.md) |
| 桌面宠物工坊接图像生成 API | 需要选定服务商并配置密钥（P-1）。设计见 [design/pet-forge-server-flow.md](./design/pet-forge-server-flow.md) |
| 股票分析 Web 版 | 需 Python + akshare，服务器内存不足。当前「准备中」 |
| 新手父母题库内容审核 | **155/167 题标着「待审核」，41 题「高风险」**（新生儿护理、常见疾病、家庭急救）。正式对外前需完成审核，或把 `PUBLISH_UNREVIEWED` 改回 `false` |
| Labs 实验产品 | 当前 0 个，需满足准入标准后才录入 |

### 2.3 技术债

| 项 | 说明 |
|---|---|
| **自托管字体未落位** | `--font-sans` 声明了 Inter，但字体文件不在仓库，实际回落系统字体。视觉与设计稿有偏差 |
| 产品数据硬编码在 `messages.catalog` | M1 接 API 后整段删除 |
| 发布登记表硬编码在 `releases.ts` | 同上 |
| `packages/ui`、`packages/utils` 仍是空目录 | 只有一个消费方时不抽公共包，属有意为之 |
| actionlint / shellcheck 未安装 | 开发机与 CI 均未装 |

---

## 三、将来要做的

### 阶段一：让现有内容真正可用（最近）

1. **证书自动续期**（P0，有硬期限）
2. 完成首次部署剩余阶段，把当前前端发上线
3. OSS 签名验证 → 上架第一个安装包（建议从 `AIUsage` 或 `XComPlus` 开始）
4. 新手父母题库内容审核

### 阶段二：M1 后端

5. catalog schema（products / versions / assets）+ 管理后台录入
6. 前端的 `messages.catalog` 与 `releases.ts` 换成 API 驱动
7. 账号体系（当前 `/admin` 无管理员账号，无法登录属预期）

### 阶段三：商业化

8. 桌面宠物工坊阶段 B：订单、支付、高清交付
9. 配额从「按 IP」升级为「按账号」
10. 其余产品的付费策略

### 阶段四：内容扩展

11. Learn 移植第二、三阶段（统一令牌 → 组件化 → 接学习进度）
12. FreshParents / MortgagePlanner 的移动端上架
13. Labs 首个实验产品

---

## 四、需要产品负责人决定的

| # | 事项 |
|---|---|
| **D-1** | 桌面宠物工坊用哪家图像生成 API，单次成本上限，免费能看到什么程度 |
| **D-2** | 新手父母题库：先审核内容，还是先把 `PUBLISH_UNREVIEWED` 关掉只放 12 道已审核题 |
| **D-3** | 股票分析：接受加内存跑 Python，还是改成静态报告，还是长期「准备中」 |
| **D-4** | 支付渠道与商户资质（凭据只能由你输入） |
| **D-5** | 自托管字体是否落位（Inter + JetBrains Mono，合计 ≤90 KB） |
| **D-6** | 隐私政策与用户协议的措辞是否认可 —— 内容依据站点实际行为写出，但不是法律意见 |

---

## 五、验收口径

当前工作区状态：

```
lint / typecheck        通过
单元测试                43 项通过
guardrails              5 项全过
self-test               39 项全过
首页共享 JS             102 kB
```

页面全部返回 200，无横向溢出。
