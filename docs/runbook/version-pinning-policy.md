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
| .NET SDK | **10.0.301** | `global.json` | 开发机 `dotnet --version` 实测 |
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

## 2. 基础镜像与升级检查

[生产 Compose](../../deployment/compose/docker-compose.prod.yml) 为 Nginx 和 PostgreSQL 分别读取版本与 digest，通过 ACR 分发。不要拿本地 Compose 的标签推断生产版本。核对现有 digest 和目标 digest，先在隔离环境验证。API 的基础镜像与迁移工具仍有浮动补丁，见[版本矩阵](../technology-version-matrix.md)。

### 2.1 Nginx

先在本地或 CI 验证新镜像和架构。运行配置语法与代理路由检查，覆盖证书续期、接口、静态资源和维护页。记录原镜像摘要和配置恢复方案，确认切换窗口后操作。

### 2.2 PostgreSQL

升级前检查数据目录兼容性、健康检查、迁移、初始化、时区、备份恢复和重启后的持久化。跨大版本另做专门迁移计划，不要只替换标签。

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
