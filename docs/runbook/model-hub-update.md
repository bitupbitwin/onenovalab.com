# AI 模型中心：每日来源检测与每周更新手册

## 每日检测的边界与原理

本方案只读取网站模型数据和官方公开来源，借助 GitHub Issues 保存检测状态及变化报告。检测工作流不安装 npm 依赖，不提交或推送文件，不创建 PR，不调用部署流程；权限只有 `contents: read` 和 `issues: write`。第三方 Action 使用仓库已有的两个固定 commit SHA。

`scripts/model-hub/watchlist.mjs` 安全解析 `apps/portal-web/src/features/tools/ai-model-hub/providers.ts` 的 `MODEL_ENTRIES` 字符串、数组和对象字面量，不执行 TypeScript 表达式。默认只检测每家厂商的 `sources`、`pricingSources` 和补充清单 `scripts/model-hub/extra-sources.json`，不加入 `officialUrl`。聊天产品首页通常需要登录或脚本渲染，且不含模型信息；如确有检测价值，必须在补充清单显式添加。相同 URL 去重并保留所有关联厂商。结构化来源优先抓取，并在同一家厂商的报告中优先展示；API 未变化不会掩盖价格页的变化。

Hugging Face 模型页 `https://huggingface.co/<org>/<repo>` 自动转换为 `https://huggingface.co/api/models/<org>/<repo>`，类型为 `hf-model`；组织页 `https://huggingface.co/<org>` 自动转换为按创建时间倒序的 `hf-models` 列表 API，并与补充清单去重。转换只匹配官方主机和普通组织/模型路径，集合（collections）、数据集、Space、文档路径不会被错误转换。接口依据见 [Hugging Face 官方 API 文档](https://huggingface.co/docs/hub/api)。实际来源数量见本文本轮验收记录，随数据与排除清单变化。

抓取并发最多 4，每次请求最多 20 秒（包含读取正文），失败最多重试 1 次，带正常 User-Agent。正文超过 5 MiB、JSON 返回错误对象、关键字段缺失、页面正文为空或返回明显人机验证都归入抓取失败。失败不作为模型变化；网络错误、HTTP 403/404、超时及仅脚本页面都应查看日志再决定是否更换官方来源。

为配合工作流 `timeout-minutes: 15`，脚本给全部抓取阶段 12 分钟，最后 3 分钟用于 Issue 操作；初次抓取、30 秒等待、确认抓取及重试都计入这 12 分钟。预算不足以等待并确认时记为抓取失败（变化未确认），不更新基线；预算用尽后不再发起请求。接近预算时单次超时缩短。来源抓取失败超过一半才返回非零，恰好一半仍完成；页面不稳定单独计数，不算抓取失败。配置、状态损坏或 GitHub 写入失败属于任务本身未完成，也会报错，不能假装成功。

| 来源类型 `kind`   | 纳入 SHA-256 的内容                                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `html`            | 去除 script、style、nav、footer、noscript、svg、注释及标签，解码常见实体，折叠空白；去除机器时间、csrf 等标识、UUID、长随机串；保留型号、价格、普通数字及发布日期 |
| `hf-model`        | 单个对象中的 `id`、`sha`、`lastModified`；忽略下载量、点赞数、模型卡统计等实时字段                                                                                |
| `hf-models`       | 过滤后的最新 5 个模型的 `id`、`createdAt`；忽略下载量、点赞数等动态字段                                                                                           |
| `github-releases` | 发布标签、发布时间、标题及前 1000 字发布正文                                                                                                                      |
| `github-tags`     | 标签名与提交 SHA                                                                                                                                                  |
| `rss`             | RSS/Atom 最新 10 条的标识、标题、发布时间及前 1000 字摘要；忽略订阅构建时间                                                                                       |
| `json`            | 配置中 `fields` 指定的字符串、数字或布尔字段，支持点分隔路径                                                                                                      |

普通结构化列表最多取返回的前 10 条，HF 列表最多保留 5 条，再按关键字段排序计算哈希，避免同一组条目返回顺序不同造成误报。配置 `idPattern` 的 HF 列表先请求并查看最新 30 条，再过滤、保留前 5 条；没有过滤配置则只请求 5 条。移出最新列表不意味着模型被删除；有限列表也无法保证发现两次运行之间曾短暂出现的每一个发布。单模型 API 的 SHA/最后修改时间变化也可能只是模型卡修改，须人工核实，不能直接认定模型升级。

长随机串归一化规则：删除含 a–f 字母的连续 24 位及以上十六进制标识；删除连续 32 位及以上、同时含字母和数字的 base64/base64url 标识（支持尾部填充）。纯数字即使很长也保留，可读型号的常见前缀、参数规模和 Instruct/Coder/Thinking 等标记也保留，避免误删型号。测试覆盖 Azure 的 32 位串、编码随机串、价格、日期、普通数字及长型号反例。仅凭字符串形态不能识别所有随机串；新误报应先查明内容，不要扩大到删除全部数字。

### 变化确认与页面不稳定

来源哈希与成功基线不同时，等待 30 秒后再次抓取。只有两次新哈希相同、且都不同于基线才计为「有变化」并更新基线。两次新哈希不同（包括第二次回到原基线）记为「页面不稳定」，不计为变化、不更新该来源基线。确认抓取失败或超出预算记为抓取失败，同样保留旧基线。初次建基线、配置修订建基线及未变化的来源不等待、不重复抓取；测试注入等待函数和时钟，全程不联网、无需真的等待 30 秒。

页面不稳定逐个写入日志；存在已确认变化时，也在变化报告的「本次页面不稳定」小节列出。仅有不稳定来源而无已确认变化时不创建 Issue。30 秒双重确认只能排除部分轮播/A/B 噪声，两次恰巧落到同一新版本的 A/B 页面仍可能通过确认；必须结合实际连续演练，必要时排除并注明损失的覆盖范围。

网页对完整归一化正文计算哈希，状态中只保存前 300 字节选，用于给出简短新增/替换摘要。节选之外的变化会明确要求人工核对。网页正则归一化不能替代浏览器渲染，也不能识别所有动态组件。

## 状态与报告为什么保存在 Issue

固定状态 Issue 使用标签 `model-hub-watch-state`，正文包含脚本标记和一个 JSON 代码块，记录各 URL 的 SHA-256、解析类型、关键字段及检测规则指纹 `policy`。首次运行没有状态时只建立成功来源的基线，不创建变化报告；首次失败的来源在以后第一次成功时也只建基线。新增 URL、改变 `kind` 或过滤配置、旧版状态升级同样先建基线，避免将配置变化当成模型变化。本轮规则版本为 2；升级后旧基线缺少规则指纹时，第一次成功抓取重新建立基线。

选择 Issue 是因为无需把状态提交进仓库，也无需新增缓存 Action；Issue 可人工查看、长期保存，不依赖缓存命中、分支缓存隔离或缓存淘汰。通过仓库自带的 `GITHUB_TOKEN` 调用 [GitHub 官方 Issues REST API](https://docs.github.com/en/rest/issues/issues)，不需要 PAT。标签缺失时脚本自动创建。仓库必须启用 Issues，并允许工作流使用 `issues: write`。

失败和页面不稳定的来源保留最近一次成功状态，移出清单的来源不再保留。状态正文限制在 60000 个字符以内，必要时缩短节选，完整哈希始终保留；超出容量时停止写入并提示缩减清单或分片，避免破坏旧基线。关闭状态 Issue 后下次运行会重新打开；请勿手工修改标记/JSON 或删除它。状态损坏或存在多个带状态标签的 Issue 时，脚本停止并要求人工处理，不会静默重建基线。

有变化时创建标签为 `model-hub-watch` 的报告 Issue，标题使用北京时间日期和去重厂商数，正文按厂商列出 URL、摘要及本次失败清单。无变化时只更新状态，不创建报告 Issue。只发生抓取失败而没有变化时，失败清单在 Actions 日志中。北京时间同一天重复运行更新同一个 Issue，并累计此前当天变化；报告即使被关闭也会复用并重新打开。请保留隐藏的累计记录标记。

报告中另有「本次页面不稳定」小节，与确认变化的厂商清单分开。仅页面不稳定时不创建报告 Issue，日志仍逐个列出。报告的变化厂商数不包含失败或不稳定厂商。

持久化顺序是先校验状态容量、写变化报告，再保存新基线。报告写入失败时旧基线不会前移，下次仍可发现相同变化；状态写入失败时下次可能再次报告同一变化，同日报告会合并而不会重复新建。来源抓取中使用令牌时，仅发给 `https://api.github.com/repos/`，不发给第三方网站或 Hugging Face。

状态 Issue 只代表上一次成功检测。每周审核必须读取报告 Issue 的历史，不能把状态 Issue 当成待处理变化清单。

## 定时和手动运行

`.github/workflows/model-hub-watch.yml` 使用 `0 1 * * *`，即北京时间每天 09:00。定时工作流须经审核后进入默认分支才会生效，GitHub 调度可能延迟，并非精确到分钟，参见 [GitHub 官方定时事件说明](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)。工作流没有 `push` 触发器，全仓库所有分支使用同一个 concurrency 组，排队执行且不中途取消。

审核发布后，进入仓库 **Actions → AI 模型中心每日官方来源检测 → Run workflow**，选择默认分支运行。仅做本地审核时不要操作此按钮或执行远程触发命令。

本地演练无需令牌，完全不读写 Issue。以下命令在独立 worktree 中执行：

```powershell
Set-Location I:\onenovalab-model-watch
node scripts/model-hub/watchlist.mjs
node scripts/model-hub/check-sources.mjs --dry-run
```

dry-run 使用系统临时目录中的固定 JSON 文件，路径在日志首行打印。同一个 worktree 二次运行会与本地基线比较；不与 GitHub 上的基线共享。若要模拟全新基线，指定一个尚不存在的临时文件：

```powershell
$watchStatePath = Join-Path $env:TEMP ("model-watch-" + [guid]::NewGuid() + ".json")
node scripts/model-hub/check-sources.mjs --dry-run --state-file $watchStatePath
```

`--state-file` 仅限 dry-run 且必须位于系统临时目录。失败超过半数时 dry-run 也返回非零，但仍打印摘要和保留成功基线。中国大陆开发机访问部分国外站点失败是预期可能性；GitHub 海外运行的实际可用性仍须审核发布后确认。

## 加入、移出来源及处理误报

网页来源自动跟随 `providers.ts` 的 `sources`、`pricingSources`；`officialUrl` 默认不检测，本次检测方案不得改模型数据文件。仅维护检测清单时，编辑 `extra-sources.json` 的 `sources` 加入补充来源，厂商名必须与数据中的 `provider` 完全一致，URL 必须使用无凭据的 HTTPS。同一 URL 的补充条目可以覆盖自动解析方式，`kind` 可取上表类型。通用 JSON 示例：

```json
{
  "provider": "厂商现有名称",
  "kind": "json",
  "label": "官方模型接口",
  "url": "https://官方域名/模型接口",
  "fields": ["id", "createdAt", "pricing.input"]
}
```

添加到顶层 `sources` 数组即可；示例地址和厂商名需换成已核实的官方值。通用 JSON/列表接口应返回数组，`hf-model` 必须返回对象。删除补充条目只移除补充来源；自动提取的来源须将完整 URL 放入顶层 `excludeUrls` 数组才会停止检测。HF 自动转换条目既可以排除原网页地址，也可以排除转换后的 API 地址；需要同时停用重复补充条目时应排除实际 API URL。排除按去掉 `#片段` 后的 URL 精确匹配，不合并不同路径、参数或尾部斜线。新增厂商、改网址等网站数据变更留给下述每周流程。

### HF 组织过滤：idPattern 与 flags

`hf-models` 可以配置 `idPattern` 和可选的 `flags`。查询会自动设为 `limit=30`，先按接口的创建时间倒序取 30 条，按正则过滤，再保留前 5 条参与哈希。不要先取 5 条再过滤，否则目标模型可能被无关上传挤出。示例：

```json
{
  "provider": "NVIDIA",
  "kind": "hf-models",
  "label": "官方核心模型家族",
  "url": "https://huggingface.co/api/models?author=nvidia&sort=createdAt&direction=-1&limit=30",
  "idPattern": "nemotron|cosmos",
  "flags": "i"
}
```

当前 Google 使用 `^google/gemma`，Qwen 使用 `^Qwen/Qwen3`，NVIDIA 使用 `nemotron|cosmos` 与 `flags: "i"`。JavaScript 不支持 `(?i)`，忽略大小写必须用 `flags`；禁止会带状态的 `g`/`y`。无效正则直接提示配置错误。过滤配置改变会重建该来源基线，不作为模型变化。匹配家族不等于正式发布，仍可能包含量化或研究版本；最新 30 条没有目标家族时列表可能为空，报告会明确说移出最新列表不代表删除模型。

优先使用官方组织模型 API、官方发布接口、RSS 或专门的 changelog，避免有登录状态、地域选择、轮播或推荐内容的主页。动态误报应先查看官方正文和变动位置，再缩小归一化规则或排除该 URL 并换用结构化来源；不要简单抹掉所有数字，否则价格与版本变动会被漏报。改变全局归一化规则时同步提升代码中的规则版本，旧规则基线下一次成功时重建；不要为消除少数误报清空整个状态。排除来源会损失该页的检测覆盖，必须在交接说明中写明证据、理由和可用替代来源。

Hugging Face 组织归属、GitHub 仓库归属及 RSS 地址应持续核对；组织最近上传的微调、量化或实验模型不等于厂商主力模型正式发布。结构化信号优先是审核顺序，不是自动认定网站模型信息必须更新。

## 本地验收

```powershell
Set-Location I:\onenovalab-model-watch
node --test scripts/model-hub/*.test.mjs
& 'C:\Program Files\Git\bin\bash.exe' scripts/ci/guardrails.sh
pnpm --filter portal-web test
git diff origin/main --stat
git diff origin/main -- apps/portal-web/src/features/tools/ai-model-hub/providers.ts apps/portal-web/src/messages/zh-CN.ts
```

测试全程注入网络替身，全局真实 fetch 被禁用，变化确认的等待与时钟可注入。已删除目录测试入口 `index.js`，本地与 CI 都显式匹配 `*.test.mjs`。依赖缺失时在该 worktree 使用 `pnpm install --frozen-lockfile`；不得新增依赖或更改锁文件。Windows 默认的 `bash` 可能是 WSL 入口，需选上面 Git Bash 路径；Linux 可直接执行 `bash scripts/ci/guardrails.sh`。

## 每周更新操作手册：给 AI Agent 的直接指令

1. 从当前 `origin/main` 创建独立 worktree 和新的每周更新分支，不占用正在使用的原工作目录。读取带 `model-hub-watch` 标签的最新报告 Issue 及上次更新以后尚未处理的报告，只处理报告中有变化的厂商；失败清单及页面不稳定清单不是变化依据，不扩大到其他厂商。排除带 `model-hub-watch-state` 标签的状态 Issue。同一厂商先看结构化信号，再查看其官方模型、价格和发布页面。
2. 逐家核验官方模型页、官方价格页和官方发布公告。搜索只能帮助找到官方入口，搜索摘要不能作为最终依据。核对页面发布时间、型号和适用地区；查不到的信息写「以官方为准」或「未确认」，不许猜测，不把 Issue 摘要当成事实。
3. 只在 `apps/portal-web/src/features/tools/ai-model-hub/providers.ts` 的对应厂商中更新已经确认的字段，并同步可靠的 `sources`、`pricingSources` 链接及标签。`openness` 只能取「开源 / 闭源 / 开源与闭源并存 / 未确认」；`multimodal` 只能取「是 / 部分型号支持 / 否 / 以官方模型页为准」。开放权重按项目约定记为开源，许可证限制写在 `features`。
4. API 价格统一写「每百万 token 输入 / 输出」，美元标 `$`，人民币写「元」；区分缓存、批量、长上下文、地区及临时优惠条件，不能混为同一价格。订阅按官方月付/年付口径单列，不能换算后冒充官方报价。
5. 更新 `DATA_AS_OF`，采用数据文件现行日期格式并与实际核验日期保持一致。新增或删除厂商必须有官方证据，并同步修改 `apps/portal-web/src/messages/zh-CN.ts` 中写死的「39 家」（当前共两处，改成实际厂商数量）；同时核对其他计数文案和检测来源映射。
6. 在新 worktree 依次执行 `pnpm --filter portal-web test`、`pnpm --filter portal-web typecheck`、`pnpm --filter portal-web lint`，全部通过后才继续。若调整补充清单或检测代码，再运行 `node --test scripts/model-hub/*.test.mjs` 与 `bash scripts/ci/guardrails.sh`。不得通过删测试、弱化断言或跳过检查掩盖失败。
7. 在每周更新分支提交，并在获得该周任务的发布授权后推送该分支、创建面向 `main` 的 PR。PR 说明逐家列出改了哪些字段、更新前后差异和官方来源链接，关联检测报告；尚未确认的内容明确说明。不得向 `main` 直接推送，不许自动合并，最后交给审核者。

## 本轮审核修订交接（2026-10-01）

本轮只在 `I:\onenovalab-model-watch` 的 `feat/model-hub-watch` 分支新增一个本地提交，保留原提交 `e78a049`，不改写历史。不推送、不创建 PR/Issue/Release、不合并、不触发工作流，也不修改 `I:\onenovalab.com` 的工作目录或 `providers.ts`。

### 修改与验收范围

| 文件                                       | 本轮改动                                                                     |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| `scripts/model-hub/watchlist.mjs`          | 默认移除 officialUrl；HF 模型/组织自动转 API；验证正则；转换后去重和排除     |
| `scripts/model-hub/extra-sources.json`     | Google、NVIDIA、Qwen 改为先取 30 条并按家族过滤                              |
| `scripts/model-hub/check-sources.mjs`      | 随机串去噪；hf-model 对象解析；30 秒二次确认；不稳定单列；等待和确认共享预算 |
| `scripts/model-hub/check-sources.test.mjs` | 不联网的 32 项回归，包括价格/型号反例、HF 转换、过滤顺序与确认预算           |
| `scripts/model-hub/index.js`               | 删除，改用显式测试文件通配符                                                 |
| `.github/workflows/ci.yml`                 | 仅在 guardrails job 增加一个来源检测测试步骤                                 |
| `docs/runbook/model-hub-update.md`         | 更新方案、Agent 指令、测试命令及本轮真实验收记录                             |

检测工作流 `.github/workflows/model-hub-watch.yml`、release 工作流、网站代码和锁文件均未改动。未新增 npm 依赖。已通过 `node --test scripts/model-hub/*.test.mjs` 的 32 项离线测试、Git Bash 下 `bash scripts/ci/guardrails.sh`，以及网站 8 个测试文件的 153 项测试。

### 两次连续 dry-run 的原始摘要

两次运行使用同一个系统临时文件：`C:\Users\17926\AppData\Local\Temp\model-hub-review-20261001-50d26642a7e9495fbb098de6e6d0aeb2\mhw.json`。第一次开始于北京时间 07:48:18，第二次在第一次完成后立即开始，结束于 07:49:31；两次退出码均为 0。未读写 GitHub Issue，临时状态和日志均不进仓库。

第一次：

```text
检测摘要：118 个来源；有变化 0；抓取失败 18；页面不稳定 0；无变化 100；新基线 100。
```

第二次：

```text
检测摘要：118 个来源；有变化 0；抓取失败 18；页面不稳定 2；无变化 98；新基线 0。
```

当前共 118 个来源，覆盖 39 家厂商：98 个网页、12 个 HF 组织列表、5 个 HF 单模型 API、1 个 GitHub tags、1 个 releases、1 个 RSS。结构化来源全部成功。相比旧版 156 个来源，默认不检测产品首页、HF 组织转换后去重减少了 38 个来源。

第二次有变化为 0，无需为了本次验收新增 excludeUrls。页面不稳定的两个来源已保留原基线，未计入变化：

- 页面不稳定：Google https://ai.google.dev/gemini-api/docs/models；间隔 30 秒的两次内容不一致，已保留原基线。
- 页面不稳定：Anthropic https://claude.com/pricing；间隔 30 秒的两次内容不一致，已保留原基线。

本轮没有超时或耗尽时间预算。两次稳定运行只能证明本次窗口没有确认变化，不能保证今后所有 A/B 页面都不会误报。

### 仍然抓取失败的 18 个来源

两次失败 URL 相同：9 个 HTTP 403，9 个纯脚本渲染/正文过短；超时 0，HTTP 404 为 0。部分首页仍存在是因为它们本来就在 pricingSources 中，例如 Midjourney；移除默认 officialUrl 不会删掉已有的价格来源。失败仅保留旧基线，不作为变化。

| 原因分类            | 厂商               | URL                                                                                | 实际日志原因                                 |
| ------------------- | ------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------- |
| HTTP 403            | Midjourney         | `https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version`             | HTTP 403                                     |
| 纯脚本渲染/正文过短 | SpaceXAI（原 xAI） | `https://grok.com/plans`                                                           | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| HTTP 403            | OpenAI             | `https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers`              | HTTP 403                                     |
| HTTP 403            | Runway             | `https://help.runwayml.com/hc/en-us/articles/46974685288467-Creating-with-Gen-4-5` | HTTP 403                                     |
| 纯脚本渲染/正文过短 | 腾讯               | `https://hy.tencent.com/model/hy-model`                                            | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| HTTP 403            | Ideogram           | `https://ideogram.ai/pricing`                                                      | HTTP 403                                     |
| 纯脚本渲染/正文过短 | 科大讯飞           | `https://maas.xfyun.cn/`                                                           | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| 纯脚本渲染/正文过短 | 智谱AI             | `https://open.bigmodel.cn/pricing`                                                 | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| HTTP 403            | OpenAI             | `https://openai.com/open-models/`                                                  | HTTP 403                                     |
| 纯脚本渲染/正文过短 | Stability AI       | `https://platform.stability.ai/docs/release-notes`                                 | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| 纯脚本渲染/正文过短 | 生数科技           | `https://platform.vidu.com/`                                                       | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| 纯脚本渲染/正文过短 | 阿里云             | `https://qwen.ai/blog?id=qwen3.6-35b-a3b`                                          | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| HTTP 403            | Midjourney         | `https://www.midjourney.com/`                                                      | HTTP 403                                     |
| HTTP 403            | Perplexity         | `https://www.perplexity.ai/api-platform`                                           | HTTP 403                                     |
| HTTP 403            | Perplexity         | `https://www.perplexity.ai/help-center/en/articles/11680686-perplexity-max`        | HTTP 403                                     |
| HTTP 403            | Perplexity         | `https://www.perplexity.ai/hub/pricing`                                            | HTTP 403                                     |
| 纯脚本渲染/正文过短 | 字节跳动           | `https://www.volcengine.com/product/doubao`                                        | 页面正文过短或仅包含脚本，无法建立可靠基线。 |
| 纯脚本渲染/正文过短 | 科大讯飞           | `https://xinghuo.xfyun.cn/sparkapi`                                                | 页面正文过短或仅包含脚本，无法建立可靠基线。 |

### 尚需后续审核决定

- 是否为上述 18 个来源核实更合适的官方 API、静态价格页或公告；本轮没有为降低失败数而随意排除它们。
- 是否继续收紧 HF 家族过滤以区别量化、研究检查点与正式发布；当前采用审核要求给出的家族模式。
- 对长期不稳定的官方价格页，是否改用可靠结构化信号或人工每周核对；30 秒确认不能完全排除固定窗口 A/B 内容。
- 升级线上状态时，旧版规则首次成功会重建基线；需确认第一次线上基线运行时机及 Issue 权限。

### 审核者复核命令

```powershell
Set-Location I:\onenovalab-model-watch
git branch --show-current
git status --short
git log -2 --oneline
git diff e78a049..HEAD --stat
git diff e78a049..HEAD -- .github/workflows/ci.yml
git diff e78a049..HEAD -- apps/portal-web pnpm-lock.yaml .github/workflows/release.yml
node --test scripts/model-hub/*.test.mjs
& 'C:\Program Files\Git\bin\bash.exe' scripts/ci/guardrails.sh
pnpm --filter portal-web test
$watchStatePath = Join-Path $env:TEMP ("mhw-" + [guid]::NewGuid() + ".json")
node scripts/model-hub/check-sources.mjs --dry-run --state-file $watchStatePath
node scripts/model-hub/check-sources.mjs --dry-run --state-file $watchStatePath
```

完整原始演练日志保存在同一临时目录的 `first.log`、`second.log`。临时目录清理后可用上面的命令重新演练。

推送、建 PR 和合并属于后续获得授权后的动作，本轮均不执行。合入 main 仍会触发现有 CI/release 及约 50 分钟生产发布流程，必须人工审核并确认部署时机；不得自动合并。
