# 学做爸妈 · 功能规格与回归路径

## 入口和归属

从 [学做爸妈](https://www.onenovalab.com/topics/family) 进入。常用入口由用户自行选择。以下路径中的 `#` 片段相对 `/tools/fresh-parents`，`family#` 相对其 `/family` 子页。

| 层级 | 模块 ID | 入口 | 内容归属 |
| --- | --- | --- | --- |
| 迎接宝宝 | `welcome` | `/tools/fresh-parents` | 生产前后的一段经历，可整组加常用 |
| 待产准备 | `bag`、`prep` | `#bag`、`#prep` | 待产包清单与前期准备清单，勾选留在本机 |
| 住院期间 | `expenses`、`ward` | `family#expenses`、`/my#module/ward` | 住院账本仅站长，住院记录是本机手记 |
| 出院回家 | `guide`、`discharge` | `family#guide`、`/my#module/discharge` | 可编辑手册仅站长，出院总结是本机手记 |
| 小家计划 | `plan` | `/tools/fresh-parents/family` | 与迎接宝宝平级。仅站长，维护成长、落户、住房、入学、时间线及行动 |
| 照护与学习 | `faq`、`quiz` | `#faq`、`#quiz` | 新生儿问答和知识自测，可独立打开 |

「出院手册」用于核对参考资料、护理和复查提醒。「出院总结」用于记录个人经历。区分原始材料、个人说明与待核实信息。不能把个人情况、示例或未审核内容推广为通用结论。

## 保存与恢复

1. [家庭页面](../../apps/portal-web/src/app/%28site%29/tools/fresh-parents/family/page.tsx) 在服务端检查站长会话。未登录跳到站长登录页。登录后直接读取，已取消家庭口令。客户端 [FamilyGate](../../apps/portal-web/src/features/tools/fresh-parents/family/FamilyGate.tsx) 校验版本、规划、账本和手册。
2. [OwnerEndpoints](../../apps/api/src/OneNovaLab.Api/Endpoints/Owner/OwnerEndpoints.cs) 对 `/api/v1/me/family` 读写单独鉴权。GET 返回 `data`、`version`，缺手册时另读 `handbook.json`。PUT 提交版本和完整数据。文档校验见 [FamilyDocuments](../../apps/api/src/OneNovaLab.Api/Endpoints/Owner/FamilyDocuments.cs)，原始 JSON 上限 256 KiB。
3. [FamilyStore](../../apps/api/src/OneNovaLab.Infrastructure/Owner/FamilyStore.cs) 以事务锁保护版本。数据保存在 `content.learn_progress` 的 `owner:family:v2`。旧 `owner:family` 密文原样保留。只有新版记录不存在时才读取 `initial.json`。手册首次编辑后保存到同一文档。旧客户端不得覆盖新版手册。
4. 使用服务端 Data Protection。管理员具备接触明文的能力。恢复需数据库、相应的 `family-keys` 密钥卷和私有源文件。副本独立保管并验证可恢复性。生产挂载与文件权限见 [ADR-0023](../adr/0023-private-family-planner.md)。
5. 支持编辑、导出明文 JSON 备份、摘要和账本 CSV。当前家庭页面没有浏览器文件上传替换账本的入口。手记导入与家庭数据恢复各自独立。恢复文件导入属于待确认需求，不得用未经校验的旧备份静默覆盖现有文档。

## 费用计算

[ledger.ts](../../apps/portal-web/src/features/tools/fresh-parents/family/ledger.ts) 是计算与 CSV 的共同依据。金额按整数分保存。**计入总额 = 住院清单金额之和（含负数冲减）＋自行花费中标为 self 的金额。**

| 记录 | 处理 |
| --- | --- |
| 住院清单 `charges` | 按原始金额计入。保留冲减、原序号和未完整日的说明 |
| 自行花费 `self` | 计入。日常订餐按实际用途改为 `meal`，不可凭商户名一刀切 |
| 日常三餐 `meal` | 单列，保留原金额，不加进住院相关总额 |
| 已退货 `returned` | 原单改分类，保留原价，贡献为零。退款是否到账另行核对 |
| 医院付款 `payment` | 预缴、补缴及其他付款单列，避免与住院清单重复 |

例如住院清单 100 元、冲减 10 元、自购 20 元、三餐 15 元、退货 8 元、预缴 100 元，计入总额为 **110 元**。自购净额 `net` 含三餐，此例为 35 元，不能直接加进总额。出院最终自付以结算为准。

## 验收用例

在测试环境使用虚构资料。正式站只读检查，不导出或展示私人内容。

| 操作 | 应看到的结果 |
| --- | --- |
| 未登录访问主题、搜索手册、伪造本地收藏 | 不显示三个私有入口。直开家庭页跳转登录，直接读家庭接口返回 401 |
| 站长进入迎接宝宝 | 三阶段顺序正确。账本、手册直达原位置，无二次口令。退出后重新检查 |
| 勾选清单、写住院手记、移除常用 | 刷新本机仍有内容。另一浏览器不应自动出现这些手记 |
| 新增、编辑、改类、退货、删除 | 日小计、总计、CSV 一致。去重后不得再次扣减已退货金额 |
| 编辑手册并从旧页保存 | 新版本可读，过期写入返回 409。保留未同步内容，先备份再重载核对 |
| 私有文件缺失或密钥不可用 | 显示读取失败或服务不可用，不以空内容恢复。查挂载、权限和密钥 |
| 旧书签、移动端、后退和离线 | 公开片段可达，未保存离开有保护。私有响应不进入离线缓存 |

前端回归见 [家庭测试](../../apps/portal-web/src/features/tools/fresh-parents/family/family.test.ts) 与 [手册测试](../../apps/portal-web/src/features/tools/fresh-parents/family/GuideEditor.test.ts)。API 见 [文档校验](../../apps/api/tests/OneNovaLab.IntegrationTests/FamilyDocumentsTests.cs) 与 [并发写入](../../apps/api/tests/OneNovaLab.IntegrationTests/FamilyStoreTests.cs)。
