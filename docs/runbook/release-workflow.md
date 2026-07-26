# Release Workflow 运行手册

> 文件：`.github/workflows/release.yml`
> 作用：构建两个镜像并推送到阿里云 ACR。**不部署服务器、不改 DNS、不动证书、不碰 OSS。**

---

## 1. 结构：verify → build → publish

```
verify    质量门禁 + 版本校验 + 标签解析
   │        任一失败即终止，绝不登录 ACR
   ▼
build     矩阵并行构建 portal-web 与 api，push: false
   │        只证明「两个都能构建」，本阶段不接触凭据
   ▼
publish   单 Job：登录 → 防覆盖检查 → 载入两个镜像 → 推送全部标签
```

### verify 阶段的门禁

按顺序执行，任一失败即终止：

1. 版本输入白名单校验、标签解析
2. 仓库护栏检查（`scripts/ci/guardrails.sh`）
3. `pnpm install --frozen-lockfile` + lockfile 未变更断言
4. portal-web `lint` / `typecheck` / `build`
5. `dotnet build -c Release`
6. `dotnet test --no-build -c Release`

> 加固前 `release.yml` 与 `ci.yml` 相互独立，**测试红着也能推 ACR**。现在门禁内置在发布链路里。

---

## 2. 触发方式与标签矩阵

| 触发 | `version` | 产出标签 | `is_semver` |
|---|---|---|---|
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
- 缓解：防覆盖检查已确保这些标签此前不存在，因此不会破坏任何既有版本；`deploy.sh` 拉取缺失标签会失败并回滚，不会半截上线。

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

**Secret 不出现在**：build-args（只有三个 `NEXT_PUBLIC_*`）、镜像 ENV、artifact（不上传）、GHA 缓存（密码不参与构建）、日志（GitHub 自动掩码）。

凭据只在 `publish` Job 出现；`verify` 与 `build` 完全不接触 ACR。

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

## 9. 已知历史问题

**Registry Host 末位是小写字母 `l`**（`...fd21073l`），不是数字 `1`。写错时只在推送阶段报认证失败，看不出是地址问题。配置 Variable 时复制粘贴，不要手敲。

（密码不记录于任何文档。）
