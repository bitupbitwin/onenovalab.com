# Release Workflow 运行手册

[release.yml](../../.github/workflows/release.yml) 构建两个镜像并推送到 ACR，满足条件时部署到生产。本文前六节解释运行边界。第 7.1 节起保留初次发布的历史记录，旧验收步骤不要直接重放。

## 1. 部署条件与实际结果

| 事件 | 行为 |
| --- | --- |
| 提交 PR 到 main | 运行 [CI](../../.github/workflows/ci.yml)。不会由该 PR 事件部署 |
| 推送或合并到 main | 仅改 `docs/**` 和 `**/*.md` 时跳过 Release。其他变更进入构建、发布和生产部署链路 |
| 推送 v* 标签 | 发布镜像，不自动部署 |
| 手动触发 | 默认只发布镜像。选择 deploy 才进入部署 |

流程依次执行 verify、build、publish、deploy。先校验版本、仓库护栏、Python 测试、冻结依赖、静态资源、lint、类型、前端测试与构建、后端构建与隔离库测试。然后分别构建门户与 API，启动门户镜像进行冒烟测试。发布前检查标签冲突，发布后记录摘要。

生产环境缺少部署配置时可能只推送镜像、跳过服务器步骤。请查看 [自动部署](auto-deploy.md)，核实服务器脚本与公网验证均成功执行。公网检查要求 www 首页和 `/api/health` 直接返回 200。另需验证本次改动的实际页面。

迁移和回退边界见[交接手册](../HANDOFF.md)。发布镜像不会复制私有资料或自动同步服务器端脚本、Compose 与网关配置。

## 2. 触发方式与标签矩阵

| 触发 | `version` | 产出标签 | `is_semver` |
|---|---|---|---|
| main 非纯文档推送 | — | `git-<short-sha>` | false |
| 手动 dispatch | 留空 | `git-<short-sha>`（**仅 1 个，不重复**） | false |
| 手动 dispatch | `0.1.0-ci-test` | `0.1.0-ci-test` + `git-<short-sha>` | false |
| 手动 dispatch | `0.2.0` | `0.2.0` + `git-<short-sha>` | **true** |
| push tag `v0.2.0` | — | `0.2.0` + `git-<short-sha>` | **true** |
| push tag `v1.0.0-rc.1` | — | `1.0.0-rc.1` + `git-<short-sha>` | false |

**SHA 唯一来源是 `${{ github.sha }}`**，不在各 Job 里各自 `git rev-parse`，避免不一致。两个镜像必然使用同一 SHA。

### 版本白名单

只允许**数字、英文字母、点、横线**，且：首字符须为字母或数字；不允许连续 `..` / `--`；不允许以 `.` / `-` 结尾；长度 ≤96。

输入经 `env` 传入脚本，**绝不插值进 shell**，脚本内始终带引号引用。

> 校验用 `case` 通配符而非 `grep`。`grep` 按**行**匹配，含换行的输入会被拆成多行、每行都合法从而绕过白名单 —— 而脚本输出要写入 `$GITHUB_OUTPUT`，一个换行就能注入额外 output 键，篡改 `tags` / `is_semver` 进而绕过防覆盖。已有回归测试覆盖。

---

## 3. 防覆盖机制

Docker registry 的 tag 是**可变引用**，push 同名 tag 会静默重指，没有任何确认提示。因此不能依赖人工记忆。

`scripts/ci/check-tag-conflicts.sh` 在**任何 push 之前**逐个查询目标标签：

| 情况 | 行为 |
|---|---|
| 全部不存在 | 放行 |
| 任一已存在 + `allow_overwrite=false`（默认） | **失败** |
| 任一已存在 + `allow_overwrite=true` | 放行并告警 |
| **纯语义版本已存在** | **永远失败**，`allow_overwrite=true` 也不行 |
| 查询认证失败 | 立即失败，不重试 |
| **查询重试耗尽仍无法判定** | **按冲突处理，失败**（fail-closed） |

### 为什么必须 fail-closed

加固期间实测：ACR 出现整体 TLS 抖动，连**确实存在**的 `api:0.1.0` 都返回 `TLS handshake timeout`。

若把「查询失败」当作「标签不存在」放行，这一次抖动就会**直接覆盖线上正在使用的镜像**。宁可误报让人重跑一次。

### 纯语义版本为何永不可覆盖

`0.2.0` 这类正式版本一旦发布即为不可变引用 —— 生产 `deploy.sh` 固定到该版本，覆盖会让「同一版本号对应不同镜像」，回滚失去意义。需要修订请发布新版本号。

---

## 4. 原子性边界（重要）

**GitHub Actions 无法提供跨 registry 的事务。** 本 workflow 能保证的与不能保证的：

### 能保证

- `build` 矩阵**不设 `fail-fast: false`**，任一镜像构建失败即整体终止，不会进入 `publish`。
- `publish` 中两个镜像先以 `load: true` 载入本地 daemon，**全部载入成功后**才开始推送。因此**任何 push 发生前，两个镜像都已构建成功**。
- 推送前再次确认本地镜像齐备（`docker image inspect`），缺任何一个即中止。

### 不能保证

- **推送本身不是原子的。** 若 portal-web 全部标签推送成功后 api 推送失败（例如重试耗尽），远端会处于**部分更新**状态。
- 此时脚本会报出「已成功推送」列表，需**人工决定**是否在 ACR 控制台清理。
- 发布步骤失败时不会进入自动部署。先核对两个镜像及其摘要，再决定如何处理部分成功的推送。

真正的原子发布需要 registry 侧事务或双阶段提交（先推临时标签、全部成功后再原子重指），当前规模不值得引入该复杂度。

---

## 5. 重试策略

`scripts/ci/lib.sh` 提供统一的有限重试：**最多 3 次，退避 5s → 15s → 30s，禁止无限重试**。

| 错误类型 | 是否重试 | 判据 |
|---|---|---|
| `transient` | ✅ | TLS handshake timeout / EOF / i-o timeout / connection reset / 502-504 / context deadline |
| `auth` | ❌ 立即失败 | unauthorized / denied / forbidden / invalid username or password |
| `notfound` | ❌ 确定性结果 | not found / MANIFEST_UNKNOWN / NAME_UNKNOWN / no such manifest |
| `unknown` | ❌ fail-closed | 其余一切 |

覆盖的操作：manifest 查询、push、push 后 digest 校验。登录由 `docker/login-action` 自身处理。

---

## 6. Secret 与 Variable

| 名称 | 类型 | 理由 |
|---|---|---|
| `ACR_REGISTRY` | **Repository Variable** | Registry Host 不是敏感信息（出现在每个镜像引用中）。设为 Secret 会让日志中的镜像地址被掩码成 `***`，严重妨碍排障 |
| `ACR_USERNAME` | Secret | — |
| `ACR_PASSWORD` | Secret | — |

**Secret 不出现在**：build-args（仅允许公开构建参数）、镜像 ENV、artifact（不上传）、GHA 缓存（密码不参与构建）、日志（GitHub 自动掩码）。

ACR 凭据用于 `publish`。生产部署另用 `DEPLOY_HOST`、`DEPLOY_SSH_KEY` 和 `DEPLOY_KNOWN_HOSTS`，由 production 环境管理。不得记录真实值。

`permissions: contents: read` —— 最小权限，无法写仓库。

### 配置位置

仓库 → Settings → Secrets and variables → Actions

- **Variables** 标签页：新增 `ACR_REGISTRY`
- **Secrets** 标签页：`ACR_USERNAME`、`ACR_PASSWORD`

> ⚠ 原先 `ACR_REGISTRY` 配在 Secrets 中，需**移到 Variables**，否则 `publish` 会因 `vars.ACR_REGISTRY` 为空而在「检查 Registry 配置」步骤失败并给出提示。

---

## 7. Action 供应链

全部第三方 Action 锁定到 commit SHA，尾注版本号：

| Action | Commit SHA | 版本 |
|---|---|---|
| `actions/checkout` | `11d5960a326750d5838078e36cf38b85af677262` | v4.4.0 |
| `actions/setup-node` | `49933ea5288caeca8642d1e84afbd3f7d6820020` | v4.4.0 |
| `actions/setup-dotnet` | `67a3573c9a986a3f9c594539f4ab511d57bb3ce9` | v4.3.1 |
| `docker/login-action` | `c94ce9fb468520275223c153574b00df6fe4bcc9` | v3.7.0 |
| `docker/setup-buildx-action` | `8d2750c68a42422c14e847fe6c8ac0403b4cbd6f` | v3.12.0 |
| `docker/build-push-action` | `10e90e3645eae34f1e60eeb005ba3a3d33f178e8` | v6.19.2 |

`v3` 这类标签是**可移动引用**：仓库被攻破时攻击者移动标签即可在下次运行时窃取 `ACR_PASSWORD`。`docker/login-action` 是唯一直接接收密码的，优先级最高。

**只使用 `actions/*` 与 `docker/*` 官方组织的 Action**，不引入未知第三方。

### 升级方法

```bash
gh api repos/docker/login-action/tags --jq '.[] | "\(.name) \(.commit.sha)"' | head -5
```

取目标版本的 SHA 替换，同步更新尾注版本号与本表，然后重跑 CI。护栏检查 `[5]` 会拦截任何退回 `@vN` 的写法。

---

## 7.1 首次自动发布验证记录（2026-07-26）

> 以下为历史验收与当时的遗留项。当前发布以第 1 节和工作流为准。

**GitHub Actions → ACR 自动发布链路已真实验证通过。**

| 项 | 值 |
|---|---|
| Commit | `a575dbe` |
| version | `0.1.0-ci-test` |
| allow_overwrite | `false` |
| 结果 | 4 个 Job 全部成功，约 7 分钟 |

产出 digest（与远端复查逐字符一致）：

| 标签 | Digest |
|---|---|
| `portal-web:0.1.0-ci-test` | `sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929` |
| `portal-web:git-a575dbe` | 同上 |
| `api:0.1.0-ci-test` | `sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2` |
| `api:git-a575dbe` | 同上 |

**旧标签保护经验证有效**：`portal-web:0.1.0` / `git-99c8439`、`api:0.1.0` / `git-99c8439` 四个标签的 digest 与首次手动推送记录**逐字符一致，未被覆盖**。

> digest 比对是比推送时间更强的证据 —— digest 不变即内容不变，无法伪造。

**运行期观察**：

- `vars.ACR_REGISTRY` 生效，日志中 Registry 地址可读，未被掩码
- 凭据仅出现在 `发布到 ACR` Job；`门禁与标签解析` 与两个 `构建` Job 完全不接触
- build-args 只有三个 `NEXT_PUBLIC_*`，无凭据
- **零网络重试**：4 次防覆盖查询全部一次命中 `notfound`。GitHub Runner → ACR 的链路明显比开发机稳定（本地曾多次遭遇 TLS 抖动）
- 恰好推送 4 个标签，无意外产出

**已知缺陷（不影响功能）**：`check-tag-conflicts.sh` 结尾的 notice 打印「14 个仓库」，实为 `${#REPOSITORIES}` 取了字符串长度（`portal-web api` = 14 字符）而非仓库数量。仅日志文案错误，检查逻辑本身正确。已列入待办。

---

## 8. 首次安全手动验证

### 标签方案

**`version` 填 `0.1.0-ci-test`**，`allow_overwrite` 保持 `false`。

产出 4 个标签，均不与现有正式标签冲突：

```
portal-web:0.1.0-ci-test    portal-web:git-<sha>
api:0.1.0-ci-test           api:git-<sha>
```

**不要留空** —— 留空只产 `git-<sha>` 单个标签，验证不到「版本号 + SHA」双标签路径。
**不要填 `0.1.0`** —— 纯语义版本且已存在，会被防覆盖机制直接拒绝（这也是可以顺带验证的一条）。

### 页面步骤

1. 打开仓库 → **Actions**
2. 左侧选 **Release (build & push to Aliyun ACR)**
3. 右上 **Run workflow**
4. `Use workflow from` 保持 **Branch: main**
5. `镜像版本号` 填 **`0.1.0-ci-test`**
6. `允许覆盖…` 保持 **false**（不勾选）
7. 点 **Run workflow**

### 验证要点

- `verify` 全绿，「发布计划」步骤输出 `tags=0.1.0-ci-test,git-<sha>`、`is_semver=false`
- `build` 两个矩阵 Job 都成功
- `publish` 的「检查 Registry 配置」输出真实 Registry Host（**可读，不是 `***`** —— 这正是改用 Variable 的收益）
- 「防覆盖检查」输出 4 个标签均「不存在」
- 「推送全部标签」输出 4 行 digest
- ACR 控制台确认新增 4 个标签，且 `0.1.0` 的推送时间**未变化**

验证后可在控制台删除 `0.1.0-ci-test` 与 `git-<sha>`。

---

## 9. 后续非阻塞加固项

均**不阻塞**首次服务器部署，按优先级排列：

| # | 项 | 说明 | 触发条件 |
|---|---|---|---|
| 1 | `check-tag-conflicts.sh` 计数文案 | `${#REPOSITORIES}` 取的是字符串长度而非仓库数，notice 打印「14 个仓库」。仅文案错误 | 随手修 |
| 2 | **actionlint** | 开发机与 CI 均未安装，workflow 静态检查缺位。当前只做了 YAML 语法与 bash `-n` | 加入 CI 或本地装 |
| 3 | **shellcheck** | 5 个 CI 脚本未经静态分析。引用、分词、退出码等问题只能靠人工审 | 同上 |
| 4 | **Node 24 版本的 Action** | 六个官方 Action 在锁定版本下**均声明 `using: node20`**，Runner 已自动用 Node 24 运行并给出弃用提示。**换更新 SHA 也解决不了 —— 上游尚未发布 node24 版本**。当前全部 Job 成功 | 等 `checkout@v5` / `login-action@v4` 等发布后按 §7 升级 |
| 5 | push 非原子的补偿 | 部分推送成功时目前只报出已推列表供人工处置 | 若实际出现过 |
| 6 | ACR 自动清理策略 | 个人版配额有限，测试标签会累积 | 配额告警时 |

> 第 4 项**不得**为消除警告而解除 commit SHA 锁定或替换为未知第三方 Action —— 供应链安全优先于消除一条提示。

---

## 10. 已知历史问题

**Registry Host 末位是小写字母 `l`**（`...fd21073l`），不是数字 `1`。写错时只在推送阶段报认证失败，看不出是地址问题。配置 Variable 时复制粘贴，不要手敲。

（密码不记录于任何文档。）
