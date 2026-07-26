# 阿里云 ACR 镜像仓库

| 项 | 值 |
|---|---|
| 实例类型 | 个人版（专属域名） |
| Registry Host | `crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com` |
| 地域 | 华东 2（上海）`cn-shanghai` |
| 命名空间 | `onenovalab` |
| 仓库 | `onenovalab/portal-web`、`onenovalab/api` |
| 仓库权限 | **私有** |

> ⚠ **实例 ID 末位是小写字母 `l`，不是数字 `1`**：`...fd21073l`。
> 写错时 `docker push` 只报认证失败，看不出是地址问题，排查成本很高。**复制粘贴，不要手敲。**

**凭据**：固定密码由产品负责人保管，只允许通过 GitHub Secret 或交互式 `docker login` 输入。**绝不写入代码、文档、Compose、Dockerfile 或 Git。**

---

## 1. 首次推送记录（2026-07-26）

| 标签 | 远端 Digest | 上传耗时 |
|---|---|---|
| `onenovalab/portal-web:0.1.0` | `sha256:fc379bae1edd7f356b73e410207ab855dd897d1b80ad2505908d449acf85e2ed` | 31s（全量） |
| `onenovalab/portal-web:git-99c8439` | `sha256:fc379bae1edd7f356b73e410207ab855dd897d1b80ad2505908d449acf85e2ed` | 2s（层复用） |
| `onenovalab/api:0.1.0` | `sha256:66f02fc1c8d2a98442da4d6c461bb246da143d283ddda2582b31f679a9e30c43` | 30s（全量） |
| `onenovalab/api:git-99c8439` | `sha256:66f02fc1c8d2a98442da4d6c461bb246da143d283ddda2582b31f679a9e30c43` | 2s（层复用） |

同镜像的两个标签 digest 一致，说明版本标签与 Git SHA 标签指向**同一构建产物**，可互为溯源。

**失败与重试**：`api:git-99c8439` 首次推送遭遇 `TLS handshake timeout`，重试 1 次即成功（2s）。其余 3 个标签一次通过。ACR 与 MCR 均观察到间歇性 TLS/EOF，**推送与拉取脚本必须自带重试**。

---

## 1.1 首次自动发布记录（2026-07-26，GitHub Actions）

| 标签 | 远端 Digest |
|---|---|
| `onenovalab/portal-web:0.1.0-ci-test` | `sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929` |
| `onenovalab/portal-web:git-a575dbe` | 同上 |
| `onenovalab/api:0.1.0-ci-test` | `sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2` |
| `onenovalab/api:git-a575dbe` | 同上 |

Commit `a575dbe`，约 7 分钟，**零网络重试**。详见 [release-workflow.md §7.1](./release-workflow.md)。

**旧标签未受影响**：§1 记录的 4 个标签 digest 复查后逐字符一致。

---

## 1.2 正式版本 0.1.1 发布记录（2026-07-26）

Commit `03db375`，GitHub Actions run #3，约 4 分 43 秒，**零网络重试**，恰好 4 个标签。

| 标签 | 远端 Digest |
|---|---|
| `onenovalab/portal-web:0.1.1` | `sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929` |
| `onenovalab/portal-web:git-03db375` | 同上 |
| `onenovalab/api:0.1.1` | `sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2` |
| `onenovalab/api:git-03db375` | 同上 |

**这是首次服务器部署使用的正式版本。**

⚠ **0.1.1 与 0.1.0-ci-test 的 digest 相同，属正确行为**：两次构建之间 `apps/` 与依赖清单零变更，改动全在 `scripts/`、`deployment/`、`docs/`、`.github/`（均不在 Dockerfile 的 COPY 范围内），BuildKit 全量命中缓存。这是构建可复现性的证据，不是缺陷。

**既有 8 个标签复查后 digest 全部未变**，未被本次发布覆盖。

---

## 2. 标签策略

| 标签形式 | 用途 | 生产可用 |
|---|---|---|
| `0.1.0`（语义化版本） | 正式发布 | ✅ |
| `git-<short-sha>` | 溯源到具体提交 | ✅ |
| `latest` | 仅测试环境 | ❌ **禁止**，`deploy.sh` 会拒绝 |

每次发布**同时打两个标签**：版本号便于人读，Git SHA 保证可精确回溯到源码。

---

## 3. 常用命令

登录（密码交互输入，不要写进命令行历史）：

```bash
docker login crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com
```

打标签：

```bash
docker tag onenovalab-api:0.1.0 crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/api:0.1.0
```

推送：

```bash
docker push crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/api:0.1.0
```

验证远端标签与 digest（比 `docker manifest inspect` 更适合脚本 —— 后者对多架构 manifest 返回数组，直接取 digest 会同时拿到子清单与 attestation 的 digest）：

```bash
docker buildx imagetools inspect crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/api:0.1.0 --format '{{.Manifest.Digest}}'
```

服务器拉取前需先登录一次，凭据存于 `~/.docker/config.json`，须纳入备份与轮换。

---

## 4. 控制台核对路径

**阿里云控制台 → 容器镜像服务 ACR → 实例列表 → 选择个人版实例 → 仓库管理 → 镜像仓库**

| 核对项 | 位置 | 期望 |
|---|---|---|
| 仓库存在 | 镜像仓库列表 | `onenovalab/portal-web`、`onenovalab/api` 各 1 个 |
| 仓库权限 | 仓库详情 → 基本信息 | **私有** |
| 标签与 digest | 仓库详情 → **镜像版本** | 每个仓库 2 个版本：`0.1.0`、`git-99c8439`；摘要前 12 位应为 `fc379bae1edd` / `66f02fc1c8d2` |
| 镜像大小 | 同上 | portal-web 约 337 MB，api 约 346 MB |
| 推送时间 | 同上 | 2026-07-26 |
| 登录地址 | 实例详情 → **访问凭证** | 与本文 Registry Host 逐字符一致（注意末位小写 `l`） |

**建议同时确认**：仓库是否开启「自动清理」策略。个人版存储配额有限，长期积累历史标签会占满。建议保留最近 5～10 个版本。

---

## 5. 待办

- [ ] 服务器 `docker login` 并验证可 `docker pull`（首次部署前置条件）
- [ ] GitHub 配置（见 [release-workflow.md §6](./release-workflow.md)）：ACR_REGISTRY 配为 **Repository Variable**（非 Secret，避免日志掩码妨碍排障）；ACR_USERNAME / ACR_PASSWORD 配为 **Secret**
- [ ] 确认仓库自动清理策略
- [ ] 评估是否使用 ACR 同地域**内网端点**供 ECS 拉取（省公网流量，且不占用那 3 Mbps）
