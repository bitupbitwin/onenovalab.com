# AI 模型中心：每日来源检测与每周更新手册

## 每日检测的边界与原理

本方案只读取网站模型数据和官方公开来源，借助 GitHub Issues 保存检测状态及变化报告。检测工作流不安装 npm 依赖，不提交或推送文件，不创建 PR，不调用部署流程；权限只有 `contents: read` 和 `issues: write`。第三方 Action 使用仓库已有的两个固定 commit SHA。

`scripts/model-hub/watchlist.mjs` 安全解析 `apps/portal-web/src/features/tools/ai-model-hub/providers.ts` 的 `MODEL_ENTRIES` 字符串、数组和对象字面量，不执行 TypeScript 表达式。每家厂商的 `sources`、`pricingSources`、`officialUrl` 都进入清单，相同 URL 去重并保留所有关联厂商。补充清单 `scripts/model-hub/extra-sources.json` 提供更明确的信号；结构化来源优先抓取，并在同一家厂商的报告中优先展示。网页与 API 都参与比较，API 未变化不会掩盖价格页的变化。

首次制作时共 39 家厂商、156 个去重来源，其中补充了 12 个 Hugging Face 官方组织最新模型接口、1 个 GitHub releases 接口、1 个 tags 接口及 1 个官方 RSS。实际数量随模型数据和补充清单变化。

抓取并发最多 4，每次请求最多 20 秒（包含读取正文），失败最多重试 1 次，带正常 User-Agent。正文超过 5 MiB、JSON 返回错误对象、关键字段缺失、页面正文为空或返回明显人机验证都归入抓取失败。失败不作为模型变化；网络错误、HTTP 403/404、超时及仅脚本页面都应查看日志再决定是否更换官方来源。

156 个 URL 全部两次超时的最坏耗时约 26 分钟。为配合工作流 `timeout-minutes: 15`，脚本给抓取阶段 12 分钟，最后 3 分钟用于 Issue 操作。预算用尽后尚未抓取的 URL 记为失败，并保留旧状态；接近预算时单次超时会缩短。来源抓取失败超过一半才返回非零，恰好一半仍完成；少数失败继续检测其他站点。配置、状态损坏或 GitHub 写入失败属于任务本身未完成，也会报错，不能假装成功。

| 来源类型 `kind`   | 纳入 SHA-256 的内容                                                                                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `html`            | 去除 script、style、nav、footer、noscript、svg、注释及标签，解码常见实体，折叠空白；去除含秒的机器时间戳、明确命名的 csrf/nonce/request-id/session-id/timestamp 和 UUID；保留型号、价格、普通数字及发布日期 |
| `hf-models`       | 最新列表中每个模型的 `id`、`createdAt`；忽略下载量、点赞数等动态字段                                                                                                                                        |
| `github-releases` | 发布标签、发布时间、标题及前 1000 字发布正文                                                                                                                                                                |
| `github-tags`     | 标签名与提交 SHA                                                                                                                                                                                            |
| `rss`             | RSS/Atom 最新 10 条的标识、标题、发布时间及前 1000 字摘要；忽略订阅构建时间                                                                                                                                 |
| `json`            | 配置中 `fields` 指定的字符串、数字或布尔字段，支持点分隔路径                                                                                                                                                |

结构化列表最多取返回的前 10 条，再按关键字段排序计算哈希，避免同一组条目返回顺序不同造成误报。Hugging Face 与 GitHub 当前接口只请求 5 条。移出最新列表不意味着模型被删除；有限列表也无法保证发现两次运行之间曾短暂出现的每一个发布。

网页对完整归一化正文计算哈希，状态中只保存前 300 字节选，用于给出简短新增/替换摘要。节选之外的变化会明确要求人工核对。网页正则归一化不能替代浏览器渲染，也不能识别所有动态组件。

## 状态与报告为什么保存在 Issue

固定状态 Issue 使用标签 `model-hub-watch-state`，正文包含脚本标记和一个 JSON 代码块，记录各 URL 的 SHA-256、解析类型及关键字段。首次运行没有状态时只建立成功来源的基线，不创建变化报告；首次失败的来源在以后第一次成功时也只建基线。新增 URL 或改变 `kind` 同样先建基线。

选择 Issue 是因为无需把状态提交进仓库，也无需新增缓存 Action；Issue 可人工查看、长期保存，不依赖缓存命中、分支缓存隔离或缓存淘汰。通过仓库自带的 `GITHUB_TOKEN` 调用 [GitHub 官方 Issues REST API](https://docs.github.com/en/rest/issues/issues)，不需要 PAT。标签缺失时脚本自动创建。仓库必须启用 Issues，并允许工作流使用 `issues: write`。

失败的来源保留最近一次成功状态，移出清单的来源不再保留。状态正文限制在 60000 个字符以内，必要时缩短节选，完整哈希始终保留；超出容量时停止写入并提示缩减清单或分片，避免破坏旧基线。关闭状态 Issue 后下次运行会重新打开；请勿手工修改标记/JSON 或删除它。状态损坏或存在多个带状态标签的 Issue 时，脚本停止并要求人工处理，不会静默重建基线。

有变化时创建标签为 `model-hub-watch` 的报告 Issue，标题使用北京时间日期和去重厂商数，正文按厂商列出 URL、摘要及本次失败清单。无变化时只更新状态，不创建报告 Issue。只发生抓取失败而没有变化时，失败清单在 Actions 日志中。北京时间同一天重复运行更新同一个 Issue，并累计此前当天变化；报告即使被关闭也会复用并重新打开。请保留隐藏的累计记录标记。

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

网页来源自动跟随 `providers.ts`；本次检测方案不得改这个模型数据文件。仅维护检测清单时，编辑 `extra-sources.json` 的 `sources` 加入补充来源，厂商名必须与数据中的 `provider` 完全一致，URL 必须使用无凭据的 HTTPS。同一 URL 的补充条目可以覆盖自动网页解析方式，`kind` 可取上表类型。通用 JSON 示例：

```json
{
  "provider": "厂商现有名称",
  "kind": "json",
  "label": "官方模型接口",
  "url": "https://官方域名/模型接口",
  "fields": ["id", "createdAt", "pricing.input"]
}
```

添加到顶层 `sources` 数组即可；示例地址和厂商名需换成已核实的官方值。接口应返回数组。删除补充条目只移除补充来源；自动提取的来源须将完整 URL 放入顶层 `excludeUrls` 数组才会停止检测。排除按去掉 `#片段` 后的 URL 精确匹配，不合并不同路径、参数或尾部斜线。新增厂商、改网址等网站数据变更留给下述每周流程。

优先使用官方组织模型 API、官方发布接口、RSS 或专门的 changelog，避免有登录状态、地域选择、轮播或推荐内容的主页。动态误报应先查看官方正文和变动位置，再缩小归一化规则或排除该 URL 并换用结构化来源；不要简单抹掉所有数字，否则价格与版本变动会被漏报。改动全局归一化规则可能导致网页普遍变化，需单独审核，必要时在状态 Issue 中按 URL 移除受影响基线，使下次只重建这些来源。不要为消除少数误报清空整个状态。

Hugging Face 组织归属、GitHub 仓库归属及 RSS 地址应持续核对；组织最近上传的微调、量化或实验模型不等于厂商主力模型正式发布。结构化信号优先是审核顺序，不是自动认定网站模型信息必须更新。

## 本地验收

```powershell
Set-Location I:\onenovalab-model-watch
node --test scripts/model-hub/
& 'C:\Program Files\Git\bin\bash.exe' scripts/ci/guardrails.sh
pnpm --filter portal-web test
git diff origin/main --stat
git diff origin/main -- apps/portal-web/src/features/tools/ai-model-hub/providers.ts apps/portal-web/src/messages/zh-CN.ts
```

测试全程注入网络替身，全局真实 fetch 被禁用。`scripts/model-hub/index.js` 是额外的两行兼容入口：Node 22 会把显式目录参数当作模块入口，借此保证 `node --test scripts/model-hub/` 原样可用；也可直接执行 `node --test scripts/model-hub/check-sources.test.mjs`。依赖缺失时在该 worktree 使用 `pnpm install --frozen-lockfile`；不得新增依赖或更改锁文件。Windows 默认的 `bash` 可能是 WSL 入口，需选上面 Git Bash 路径；Linux 可直接执行 `bash scripts/ci/guardrails.sh`。

## 每周更新操作手册：给 AI Agent 的直接指令

1. 从当前 `origin/main` 创建独立 worktree 和新的每周更新分支，不占用正在使用的原工作目录。读取带 `model-hub-watch` 标签的最新报告 Issue 及上次更新以后尚未处理的报告，只处理报告中有变化的厂商；失败清单不是变化依据，不扩大到其他厂商。排除带 `model-hub-watch-state` 标签的状态 Issue。同一厂商先看结构化信号，再查看其官方模型、价格和发布页面。
2. 逐家核验官方模型页、官方价格页和官方发布公告。搜索只能帮助找到官方入口，搜索摘要不能作为最终依据。核对页面发布时间、型号和适用地区；查不到的信息写「以官方为准」或「未确认」，不许猜测，不把 Issue 摘要当成事实。
3. 只在 `apps/portal-web/src/features/tools/ai-model-hub/providers.ts` 的对应厂商中更新已经确认的字段，并同步可靠的 `sources`、`pricingSources` 链接及标签。`openness` 只能取「开源 / 闭源 / 开源与闭源并存 / 未确认」；`multimodal` 只能取「是 / 部分型号支持 / 否 / 以官方模型页为准」。开放权重按项目约定记为开源，许可证限制写在 `features`。
4. API 价格统一写「每百万 token 输入 / 输出」，美元标 `$`，人民币写「元」；区分缓存、批量、长上下文、地区及临时优惠条件，不能混为同一价格。订阅按官方月付/年付口径单列，不能换算后冒充官方报价。
5. 更新 `DATA_AS_OF`，采用数据文件现行日期格式并与实际核验日期保持一致。新增或删除厂商必须有官方证据，并同步修改 `apps/portal-web/src/messages/zh-CN.ts` 中写死的「39 家」（当前共两处，改成实际厂商数量）；同时核对其他计数文案和检测来源映射。
6. 在新 worktree 依次执行 `pnpm --filter portal-web test`、`pnpm --filter portal-web typecheck`、`pnpm --filter portal-web lint`，全部通过后才继续。若调整补充清单或检测代码，再运行 `node --test scripts/model-hub/` 与 `bash scripts/ci/guardrails.sh`。不得通过删测试、弱化断言或跳过检查掩盖失败。
7. 在每周更新分支提交，并在获得该周任务的发布授权后推送该分支、创建面向 `main` 的 PR。PR 说明逐家列出改了哪些字段、更新前后差异和官方来源链接，关联检测报告；尚未确认的内容明确说明。不得向 `main` 直接推送，不许自动合并，最后交给审核者。

## 本次交接边界

本次只在 `I:\onenovalab-model-watch` 的 `feat/model-hub-watch` 分支完成本地提交，不推送、不创建 PR/Issue/Release、不触发任何工作流。原工作目录 `I:\onenovalab.com` 不切分支、不 stash、不 reset、不改文件，`providers.ts`、网站代码、原有 CI/release 及 lockfile 均不修改。

审核者应决定：是否接受当前补充组织/API/RSS 的覆盖范围；是否先排除登录主页或频繁动态来源；是否接受 12 分钟抓取预算及预算耗尽按失败记录；是否为状态 Issue 限制手工编辑；合并后何时进行第一次线上基线运行。现场 GitHub Issue 权限、线上抓取和状态更新尚未实际验证，本次只有网络替身测试和本地 dry-run。

审核后推送或合并代码属于后续发布动作。把这份实现合入 `main` 仍会触发现有 CI/release，并可能启动生产部署，检测运行本身只更新 Issue，不会触发这两套流程。必须在合并前确认部署时机，不要以为新检测工作流没有 push 触发器就能避免合并造成的发布。

### 文件清单与验收记录

| 新增文件                                   | 用途                                                 |
| ------------------------------------------ | ---------------------------------------------------- |
| `.github/workflows/model-hub-watch.yml`    | 每日检测与手动触发，只读内容、读写 Issues            |
| `scripts/model-hub/watchlist.mjs`          | 安全提取模型数据中的官方来源，合并补充与排除清单     |
| `scripts/model-hub/extra-sources.json`     | 手工维护的结构化官方信号                             |
| `scripts/model-hub/check-sources.mjs`      | 抓取、归一化、比对、状态及报告、dry-run              |
| `scripts/model-hub/check-sources.test.mjs` | 禁止联网的完整回归测试                               |
| `scripts/model-hub/index.js`               | Node 22 的目录测试入口适配（为原样验收命令额外增加） |
| `docs/runbook/model-hub-update.md`         | 本文，含每周 Agent 指令及本次交接                    |

已完成：`node --test scripts/model-hub/` 的全部测试；Git Bash 下 `bash scripts/ci/guardrails.sh`；网站 8 个测试文件的 153 项测试；网站 typecheck 与 lint。未新增 npm 依赖，原锁文件未变。提交前使用 `git diff origin/main --stat` 核对范围，网站代码及 `providers.ts` 的差异为空。

### 实际 dry-run：北京时间 2026-09-30

实际抓取约 74 秒，检测 156 个来源：有变化 0、抓取失败 35、无变化 121（全部为首次成功基线），退出码 0。15 个补充结构化来源全部成功。本次是首次基线运行，不能据此断言这 121 个来源此前没有变化。没有读写 GitHub Issue，也没有因 dry-run 向仓库写入状态或日志。

本机临时状态文件：`C:\Users\17926\AppData\Local\Temp\onenovalab-model-watch-4e755233756e.json`；原始日志：`C:\Users\17926\AppData\Local\Temp\onenovalab-model-watch-dry-run-20260930.log`。它们不进入 Git，临时目录清理后可重新演练。

失败分类为 HTTP 403、HTTP 404、响应头过大，以及正文过短/仅脚本页面；本次没有超时，也没有耗尽抓取预算。完整失败来源如下：

| 原因                                   | 厂商及 URL                                                                                                                                                                                               |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP 404                               | Amazon：`https://aws.amazon.com/bedrock/nova/`                                                                                                                                                           |
| HTTP 403                               | Mistral AI：`https://chat.mistral.ai/`                                                                                                                                                                   |
| HTTP 403                               | OpenAI：`https://chatgpt.com/`、`https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers`、`https://openai.com/open-models/`                                                                 |
| HTTP 403                               | Anthropic：`https://claude.ai/`                                                                                                                                                                          |
| HTTP 403                               | Midjourney：`https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version`、`https://www.midjourney.com/`                                                                                        |
| HTTP 403                               | Runway：`https://help.runwayml.com/hc/en-us/articles/46974685288467-Creating-with-Gen-4-5`                                                                                                               |
| HTTP 403                               | Ideogram：`https://ideogram.ai/`、`https://ideogram.ai/pricing`                                                                                                                                          |
| HTTP 403                               | Meta：`https://www.meta.ai/`                                                                                                                                                                             |
| HTTP 403                               | Perplexity：`https://www.perplexity.ai/`、`https://www.perplexity.ai/api-platform`、`https://www.perplexity.ai/help-center/en/articles/11680686-perplexity-max`、`https://www.perplexity.ai/hub/pricing` |
| 响应头过大（UND_ERR_HEADERS_OVERFLOW） | Google：`https://gemini.google.com/`                                                                                                                                                                     |
| 正文过短或仅脚本                       | 深度求索：`https://chat.deepseek.com/`                                                                                                                                                                   |
| 正文过短或仅脚本                       | MiniMax：`https://chat.minimax.io/`                                                                                                                                                                      |
| 正文过短或仅脚本                       | SpaceXAI（原 xAI）：`https://grok.com/plans`                                                                                                                                                             |
| 正文过短或仅脚本                       | 腾讯：`https://hy.tencent.com/model/hy-model`、`https://yuanbao.tencent.com/`                                                                                                                            |
| 正文过短或仅脚本                       | 蚂蚁集团：`https://ling.tbox.cn/`                                                                                                                                                                        |
| 正文过短或仅脚本                       | 美团：`https://longcat.ai/`                                                                                                                                                                              |
| 正文过短或仅脚本                       | 科大讯飞：`https://maas.xfyun.cn/`、`https://xinghuo.xfyun.cn/`、`https://xinghuo.xfyun.cn/sparkapi`                                                                                                     |
| 正文过短或仅脚本                       | 智谱AI：`https://open.bigmodel.cn/pricing`                                                                                                                                                               |
| 正文过短或仅脚本                       | Stability AI：`https://platform.stability.ai/docs/release-notes`                                                                                                                                         |
| 正文过短或仅脚本                       | 生数科技：`https://platform.vidu.com/`                                                                                                                                                                   |
| 正文过短或仅脚本                       | 阿里云：`https://qwen.ai/blog?id=qwen3.6-35b-a3b`                                                                                                                                                        |
| 正文过短或仅脚本                       | 字节跳动：`https://www.doubao.com/`、`https://www.volcengine.com/product/doubao`                                                                                                                         |
| 正文过短或仅脚本                       | 阶跃星辰：`https://www.stepfun.com/`                                                                                                                                                                     |
| 正文过短或仅脚本                       | 百度：`https://yiyan.baidu.com/`                                                                                                                                                                         |

其中 404 和仅脚本页面不能归因于中国大陆网络；即使海外运行也可能继续失败。审核者需重点决定这些来源的替代/排除方案，保留现有清单也不影响成功来源的检测。

### 审核者执行命令

先在现有独立 worktree 审核，确认当前分支是 `feat/model-hub-watch`，不要切换原工作目录的分支：

```powershell
Set-Location I:\onenovalab-model-watch
git branch --show-current
git status --short
git log origin/main..HEAD --oneline
git diff origin/main --stat
git diff origin/main -- .github/workflows/model-hub-watch.yml scripts/model-hub docs/runbook/model-hub-update.md
git diff origin/main -- apps/portal-web pnpm-lock.yaml .github/workflows/ci.yml .github/workflows/release.yml
node --test scripts/model-hub/
& 'C:\Program Files\Git\bin\bash.exe' scripts/ci/guardrails.sh
pnpm --filter portal-web test
node scripts/model-hub/check-sources.mjs --dry-run
```

若远端 `main` 在审核期间有新提交，先 `git fetch origin`，检查 `git log HEAD..origin/main --oneline`；需要纳入的新改动仅在该 worktree 执行 `git merge origin/main`，解决冲突后重跑检查。审核修订也只在该分支提交。

下列推送及建 PR 命令仅供审核者在审核通过并取得发布授权后执行，本次未执行。PR 正文应说明检测范围、状态 Issue、验收结果、实际失败来源及合并会触发发布；用临时文件传入正文以保留中文换行：

```powershell
Set-Location I:\onenovalab-model-watch
git push -u origin feat/model-hub-watch
$watchPrBodyPath = Join-Path $env:TEMP 'model-hub-watch-pr.md'
# 将审核确认后的 PR 说明写入 $watchPrBodyPath，再执行下行。
gh pr create --base main --head feat/model-hub-watch --title '新增 AI 模型中心每日官方来源检测' --body-file $watchPrBodyPath
```

等待 PR 检查及人工审核通过，在确认生产部署时机后，由审核者在 GitHub PR 页面手工合并；如用 CLI，人工设置 `$watchPrNumber` 为实际编号后执行 `gh pr merge $watchPrNumber --merge`，不要使用 `--auto`。合并会触发原有约 50 分钟的生产发布流程。之后才可手动运行检测工作流建立线上基线。保留本 worktree 至审核和后续提交完成，不需现在清理。
