# 技术版本矩阵

| 项目 | 内容 |
|---|---|
| 核对日期 | 2026-12-31，按仓库声明检查。旧版实测值不能代表其他机器 |
| 依据 | [根清单](../package.json)、[前端清单](../apps/portal-web/package.json)、[SDK](../global.json)、[NuGet](../apps/api/Directory.Packages.props)、[生产 Compose](../deployment/compose/docker-compose.prod.yml) |
| 原则 | 仓库已有明确版本以仓库为准；仓库中没有的标记 **TBD**；**不猜测、不使用「最新版」作为版本定义、不擅自升级** |
| 配套 | [版本固定策略](./runbook/version-pinning-policy.md) |

---

## 1. 前端（全部精确锁定，无 caret）

| 组件 | 版本 | 来源文件 | 已锁定 | 升级策略 |
|---|---|---|---|---|
| Next.js | **15.5.26** | `apps/portal-web/package.json` | ✅ | 手动；升级需重跑 build + 页面回归 |
| React / React DOM | **19.1.9** | 同上 | ✅ | 跟随 Next.js 兼容矩阵 |
| eslint-config-next | **15.5.26** | 同上 | ✅ | 与 Next.js 同步 |
| TypeScript | **5.9.3** | 同上 | ✅ | 手动；升级重跑 typecheck |
| Tailwind CSS | **4.3.3** | 同上 | ✅ | 手动；v4 `@theme` 语法变更风险高 |
| @tailwindcss/postcss | **4.3.3** | 同上 | ✅ | 与 Tailwind 同步 |
| Zod | **3.25.76** | 同上 | ✅ | 手动；v4 有破坏性变更，暂不升 |
| @excalidraw/excalidraw | **0.18.1** | 同上、`pnpm-lock.yaml` | ✅ | ADR-0022；字体与编辑回归一起验证 |
| pdf-lib | **1.17.1** | 同上、`pnpm-lock.yaml` | ✅ | PDF 合并/提取/图片生成回归 |
| lucide-react | **1.31.0** | 前端清单 | ✅ | 图标与布局回归 |
| marked | **18.0.14** | 前端清单 | ✅ | Markdown 渲染与安全边界 |
| ESLint | **9.39.5** | 同上 | ✅ | 手动 |
| Vitest | **2.1.9** | 同上 | ✅ | 手动 |
| @types/node | **22.20.1** | 同上 | ✅ | 跟随 Node 大版本 |
| @types/react | **19.2.17** | 同上 | ✅ | 跟随 React |
| @types/react-dom | **19.2.3** | 同上 | ✅ | 跟随 React |
| prettier | **3.9.6** | 根 `package.json` | ✅ | 手动 |
| @eslint/eslintrc | **3.3.6** | 根 `package.json` | ✅ | 手动 |

`pnpm-lock.yaml` 已提交且**无任何 caret specifier**；`pnpm install --frozen-lockfile` 已验证通过。

## 2. 运行时与包管理

| 组件 | 版本 | 来源文件 | 已锁定 | 备注 |
|---|---|---|---|---|
| Node.js（真源） | **22.22.3** | `.node-version` / `.nvmrc` | ✅ | 唯一真源 |
| Node.js（engines） | **22.22.3** | 根 `package.json` | ✅ | 手工同步点 |
| Node.js（CI） | 读 `.node-version` | `.github/workflows/ci.yml` | ✅ | 自动跟随真源 |
| Node.js（生产镜像） | **`node:22.22.3-alpine`** | `apps/portal-web/Dockerfile` | ✅ | 手工同步点；标签存在性经 Docker Hub Registry API 确认 |
| Node.js（基线） | **22.22.3** | `node -v` | — | 当前机器先运行 node -v 核对 |
| pnpm | **9.15.0** | `packageManager` + `engines` | ✅ | corepack 自动对齐 |

## 3. 后端

| 组件 | 版本 | 来源文件 | 已锁定 | 备注 |
|---|---|---|---|---|
| .NET SDK | **10.0.301** | `global.json`（`rollForward: latestPatch`） | ✅ | 停在 10.0.3xx 功能带，不跨大版本 |
| .NET SDK（基线） | **10.0.301** | `dotnet --version` | — | 按 global.json 选补丁 |
| Target Framework | **net10.0** | `apps/api/Directory.Build.props` | ✅ | LTS，支持至 2028 |
| SDK 镜像 | `10.0-alpine` | `.../OneNovaLab.Api/Dockerfile` | ⚠ 浮动小版本 | 查 API Dockerfile |
| ASP.NET 运行时镜像 | `10.0-alpine` | 同上 | ⚠ 浮动小版本 | 查 API Dockerfile |
| NuGet 包 | 全部精确 | `Directory.Packages.props` | ✅ | 中央包版本管理 |

### 3.1 NuGet 明细

| 包 | 版本 | 备注 |
|---|---|---|
| Microsoft.EntityFrameworkCore / .Relational / .Design | 10.0.10 | 三者必须同版本 |
| Npgsql.EntityFrameworkCore.PostgreSQL | 10.0.3 | — |
| EFCore.NamingConventions | 10.0.1 | snake_case 映射 |
| Microsoft.AspNetCore.OpenApi | 10.0.10 | — |
| **Microsoft.OpenApi** | **2.11.0** | ⚠ **显式覆盖**：10.0.10 传递引入的 2.0.0 有高危通告 GHSA-v5pm-xwqc-g5wc（NU1903）。**升级 AspNetCore.OpenApi 时必须复核** |
| Scalar.AspNetCore | 2.16.16 | 文档 UI，仅非生产启用 |
| Serilog.AspNetCore | 10.0.0 | — |
| AspNetCore.HealthChecks.NpgSql | 9.0.0 | — |
| Microsoft.NET.Test.Sdk | 17.14.1 | — |
| xunit / xunit.runner.visualstudio | 2.9.3 / 3.1.4 | — |
| coverlet.collector | 6.0.4 | — |
| Microsoft.AspNetCore.Mvc.Testing | 10.0.10 | — |

## 4. 镜像与环境

| 对象 | 仓库事实 | 验证来源 |
| --- | --- | --- |
| portal-web、api | 生产 Compose 同时引用版本与 digest | [Release](../.github/workflows/release.yml) 及服务器实际部署记录 |
| Nginx、PostgreSQL | 生产 Compose 按版本与 digest 引用 ACR 镜像，实际摘要由环境注入 | [环境变量](runbook/production-env-vars.md) |
| 本地与 CI | 本地 Compose 的 PostgreSQL 为 17-alpine，CI 服务为 postgres:17 | [本地 Compose](../deployment/compose/docker-compose.local.yml) 和 [CI](../.github/workflows/ci.yml) |
| API 构建 | SDK、运行时镜像按 10.0-alpine，迁移工具为 10.* | [API Dockerfile](../apps/api/src/OneNovaLab.Api/Dockerfile)。不能从 global.json 推断镜像补丁号 |
| 存储与分发 | PostgreSQL、独立家庭密钥卷、私有文件、安装包 OSS、镜像 ACR | [交接](HANDOFF.md) 与 [运行手册](runbook/README.md) |
| 容量、证书、容器运行时 | 变化项不在版本表复写历史快照 | 运维时核对实际主机、证书和[续期记录](runbook/tls-certificates.md) |

版本声明与实际安装结果分别核实。前端变更后执行冻结安装和完整构建。第三方工具还要查 [upstreams.lock.json](../integrations/upstreams.lock.json) 与对应服务自己的依赖锁。

## 5. 升级总则

1. **不擅自升级。** 需产品负责人确认，记录在本文件与提交信息中。
2. **锁文件必须提交。** `pnpm-lock.yaml` 与 `Directory.Packages.props` 是可复现构建的依据。
3. **生产不用 `latest`。** `deploy.sh` 显式拒绝。生产 Compose 要求明确的版本和摘要。
4. **安全通告优先。** `TreatWarningsAsErrors` + NU1903 使含已知漏洞的包直接构建失败 —— 特性不是障碍，**不得用 `NoWarn` 绕过**。
5. **升级后跑完整验证**：`pnpm install --frozen-lockfile` → lint → typecheck → build → `dotnet build` → `dotnet test` → Docker build。
