# 版本固定策略

> **原则**：不猜测版本、不使用「最新版」作为版本定义、不擅自升级、生产不依赖 `latest`。
> 所有版本必须来自**实测**或**控制台/Registry 的真实返回**。

---

## 1. 已固定（本轮完成）

| 组件 | 固定值 | 真源文件 | 依据 |
|---|---|---|---|
| Node.js | **22.22.3** | `.node-version` / `.nvmrc` | 开发机 `node -v` 实测 |
| Node 镜像 | **`node:22.22.3-alpine`** | `apps/portal-web/Dockerfile` | Docker Hub Registry API 确认标签存在 |
| pnpm | **9.15.0** | `package.json` → `packageManager` + `engines` | 开发机 `pnpm -v` 实测 |
| .NET SDK | **10.0.301** | `global.json` | 开发机 `dotnet --version` 实测；该 SDK 下 41/41 测试通过 |
| 前端全部依赖 | 精确版本，无 caret | `apps/portal-web/package.json` | `pnpm list --depth 0` 实测解析结果 |
| 后端全部 NuGet | 精确版本 | `apps/api/Directory.Packages.props` | 中央包版本管理 |

### Node 三处一致性

`.node-version` 是唯一真源，以下三处必须与它一致，改动必须同步：

| 位置 | 引用方式 |
|---|---|
| 开发机 | `nvm use` / `fnm use` 读取 `.node-version` |
| CI | `actions/setup-node` 的 `node-version-file: .node-version` |
| Dockerfile | `ARG NODE_VERSION=22.22.3-alpine`（**手工同步**，构建参数无法读文件） |
| `package.json` `engines.node` | `22.22.3`（**手工同步**） |

> Dockerfile 与 `engines` 是仅有的两处手工同步点。升级 Node 时四处一起改，并重跑完整验证。

### .NET `rollForward` 选型

```json
{ "sdk": { "version": "10.0.301", "rollForward": "latestPatch", "allowPrerelease": false } }
```

| 策略 | 行为 | 是否采用 |
|---|---|---|
| `disable` | 只接受 10.0.301 | ✗ 过严，同事/CI 装了 10.0.302 就报错 |
| **`latestPatch`** | 停在 10.0.3xx 功能带内的最新补丁 | ✅ **采用** —— 拿到安全补丁，绝不跨功能带或大版本 |
| `feature` / `latestMajor` | 允许跨功能带甚至大版本 | ✗ 违反「保守，避免自动跨大版本」 |

---

## 2. 待固定（需 Docker Engine 可用后完成）

以下**不得凭经验猜版本号**，必须先拉取并记录真实解析结果。

### 2.1 Nginx（当前生产为 `nginx:latest`）

线上正在服务，**本轮未替换**。固定流程：

1. Docker 可用后拉取并记录真实版本与 digest：
   ```bash
   docker pull nginx:latest && docker image inspect nginx:latest --format '{{index .RepoDigests 0}}{{"\n"}}{{.Config.Labels}}'
   ```
2. 本地用同一镜像跑 `nginx -t` 校验 `deployment/nginx/conf.d/`
3. 本地完整 Compose 启动验证路由
4. 通过后把生产 compose 固定为 `nginx:<版本>@sha256:<digest>`
5. **该切换必须纳入首次部署的备份与回滚流程**（不单独裸切）

### 2.2 PostgreSQL（当前写 `postgres:17-alpine`）

生产部署前必须固定到经本地验证的明确小版本或 digest。固定前需逐项验证：

- [ ] 数据目录兼容（`PGDATA` 版本标记）
- [ ] healthcheck（`pg_isready`）
- [ ] EF Core migration 可正常应用
- [ ] 初始化脚本
- [ ] `pg_dump`
- [ ] `pg_restore`
- [ ] 时区与编码（UTC / UTF8 / locale=C）
- [ ] **容器重启后数据持久化**

> PostgreSQL 大版本升级需要 `pg_upgrade` 或 dump/restore，**不能靠改标签完成**。因此 17 这个大版本一旦定下，中途不得随意变更。

---

## 3. 升级流程（任何组件）

1. 产品负责人确认后才动。
2. **单独一个提交**，不与功能改动混在一起。
3. 更新真源文件 + 全部同步点（见 §1 Node 三处一致性）。
4. 重跑完整验证：
   ```bash
   pnpm install --frozen-lockfile && pnpm --filter portal-web lint && pnpm --filter portal-web typecheck && pnpm --filter portal-web build
   ```
   ```bash
   dotnet build apps/api/OneNovaLab.slnx && dotnet test apps/api/OneNovaLab.slnx
   ```
   ```bash
   docker build -f apps/portal-web/Dockerfile -t onenovalab-portal-web:verify --platform linux/amd64 .
   ```
5. 更新 `docs/technology-version-matrix.md`。
6. 提交信息写明升级原因（安全通告 / 缺陷修复 / 功能需要）。

---

## 4. 强制约束

| 约束 | 保障方式 |
|---|---|
| CI 不得漂移依赖 | `pnpm install --frozen-lockfile` + `git diff --exit-code pnpm-lock.yaml` |
| 含已知漏洞的包不得进构建 | `TreatWarningsAsErrors=true` 使 NU1903 直接失败。**不得用 `NoWarn` 绕过** |
| 生产不用 `latest` | 部署脚本 `deploy.sh` 显式拒绝 `latest` 作为版本参数 |
| 生产版本必须明确 | 只接受 semver 或 `git-<short-sha>` |

### 已知的显式版本覆盖

| 包 | 覆盖版本 | 原因 | 复核时机 |
|---|---|---|---|
| `Microsoft.OpenApi` | 2.11.0 | `Microsoft.AspNetCore.OpenApi` 10.0.10 传递引入的 2.0.0 存在高危通告 GHSA-v5pm-xwqc-g5wc | **每次升级 `Microsoft.AspNetCore.OpenApi` 时必须复核该覆盖是否仍需保留** |
