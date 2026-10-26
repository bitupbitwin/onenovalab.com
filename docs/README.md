# 文档索引 —— 该看哪一份

> 项目里文档不少，但**权威性不一样**。这一页说明每份文档管什么、冲突时听谁的。
> 更新于 2026-07-29。

---

## 0. 三十秒版本

| 你想知道 | 看这份 |
|---|---|
| **现在做到哪了、接下来做什么** | [PROGRESS.md](./PROGRESS.md) ← **唯一现行进度文档** |
| 产品初衷、准爸妈优先方向与商业化讨论 | [product-direction-and-commercialization.md](./product-direction-and-commercialization.md) ← 区分已确认方向、待验证方案与复核快照 |
| 按现有人生场景扩展哪些开源产品 | [GitHub 候选与移植评估（2026-10-26）](./reviews/github-product-candidates-2026-10-26.md) ← 24 个仓库的热度、成熟度、许可与建议；已选十项的实现见 ADR-0022 |
| 十项开源工具如何启用、备份与回滚 | [开源项目接入运行手册](./runbook/open-source-integrations.md) ← 本地工具、转换 worker、Actual / Mealie 的部署边界 |
| 产品叫什么名字、有哪些产品 | [product-registry.md](./product-registry.md) ← **最高权威** |
| 变量/表/文件怎么命名 | [naming-dictionary.md](./naming-dictionary.md) ← **最高权威** |
| 为什么当初那样决定 | [adr/](./adr/) ← 22 条 |
| 怎么部署、服务器什么情况 | [HANDOFF.md](./HANDOFF.md) |
| 界面怎么做 | [design/ui-design-spec-v1.md](./design/ui-design-spec-v1.md) |

---

## 1. 权威层级

冲突时，**上层压下层**。

### 第 1 层：唯一真源（改它要先走流程）

| 文档 | 管什么 | 改动要求 |
|---|---|---|
| [product-registry.md](./product-registry.md) | **产品正式名、slug、产品线、状态** | 开发方无权改正式名；改动需产品负责人 + ADR |
| [naming-dictionary.md](./naming-dictionary.md) | 代码/数据库/URL/令牌的命名规范 | 改动需先改本文件再写 ADR |

> 这两份是「宪法」。代码、数据库、页面文案与它们冲突时，**一律以它们为准**。

### 第 2 层：决策记录（只增不改）

[adr/](./adr/) —— 14 条。记录**不容易从代码反推出来**的决定：为什么这么选、放弃了什么、什么条件下该推翻。

编号连续、不复用、不删除。废弃的改状态并注明被谁取代。

任何**偏离蓝图**或**变更命名规则**的决策都必须有 ADR。

### 第 3 层：现行工作文档

| 文档 | 管什么 |
|---|---|
| [PROGRESS.md](./PROGRESS.md) | **进度唯一真源**：完成了什么、卡在哪、下一步 |
| [HANDOFF.md](./HANDOFF.md) | 部署与服务器状态的冷启动说明 |
| [design/ui-design-spec-v1.md](./design/ui-design-spec-v1.md) | 设计令牌、动效、组件规范 |
| [design/pet-forge-server-flow.md](./design/pet-forge-server-flow.md) | 桌面宠物工坊的服务端流程设计 |
| [product-integration-plan.md](./product-integration-plan.md) | source/ 各产品如何接入官网 |
| [technology-version-matrix.md](./technology-version-matrix.md) | 依赖版本矩阵 |
| [runbook/](./runbook/) | 操作手册：部署、发版、上架安装包、镜像 |

### 第 4 层：总纲（背景，不是操作指南）

[OneNova_Lab_Platform_技术实施方案_V1.0-Final.md](./OneNova_Lab_Platform_技术实施方案_V1.0-Final.md) —— 64 KB 的总体设计。范围、架构、数据库、API 契约。

它写在实施之前，**部分内容已被后续 ADR 修正**。读它是为了理解整体设计意图，具体做法以 ADR 与 runbook 为准。

### 第 5 层：历史文档（仅供追溯，不要当作现行依据）

仓库根目录这几份写于项目早期，**已被上面的文档取代**：

| 文档 | 已被谁取代 |
|---|---|
| `OneNova_Lab_Project_Status_and_Next_Steps_V1.0.md` | **PROGRESS.md** |
| `OneNova_Lab_Next_Execution_Plan_T0.7_to_T0.10_V1.1.md` | **PROGRESS.md** |
| `OneNova_Lab_Business_Logic_and_UI_Vision_V1.0.md` | **ADR-0012 + design/ui-design-spec-v1.md** |
| `OneNovaLab_从零部署到生产上线完整说明书.md` | **HANDOFF.md + runbook/** |
| `OneNova_Lab_Product_Ecosystem_Blueprint_v1.0.docx` | product-registry.md（产品部分） |

> ⚠ **这几份里的进度、产品名与技术选型都是过时的。** 例如它们不知道
> `GPTSubtitleStudio` 已更名为 `SubtitleStudio`（ADR-0013），也不知道
> 视觉方向已从「Future Digital Lab」收窄为「Precision in Motion」（ADR-0012）。
> 引用它们之前先对照第 1–3 层确认。

---

## 2. 常见问题走哪条路

**「这个产品到底叫什么？」**
→ product-registry.md。代码里出现的正式名必须与它逐字符一致。

**「现在能上线了吗？还差什么？」**
→ PROGRESS.md 的「未完成」与「需要产品负责人决定的」两节。

**「为什么不直接把 X 搬到网站上？」**
→ 先看 product-integration-plan.md 的三类绑定方式，再看相关 ADR。

**「服务器是什么配置？为什么有这么多内存限制？」**
→ HANDOFF.md §2。核心事实：内存 1.6 GiB 可用、带宽 3 Mbps。很多设计决定都由这两个数字推出。

**「我要上架一个安装包」**
→ runbook/publish-a-release.md。

**「界面为什么是这个颜色/间距？」**
→ design/ui-design-spec-v1.md，颜色部分附了实测对比度。

---

## 3. 维护约定

- **进度只更新 PROGRESS.md 一处。** 不要再新建「XX 进度 V2」这类文档 —— 多份进度文档必然互相矛盾，而且没人知道该信哪份。
- **部署与服务器事实只更新 HANDOFF.md 一处。**
- 决策进 ADR，操作步骤进 runbook，两者不要混。
- 第 5 层的历史文档**不再更新**，保留是为了追溯当初怎么想的。
