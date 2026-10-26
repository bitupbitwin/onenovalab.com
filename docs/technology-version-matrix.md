# 技术版本矩阵

| 项目 | 内容 |
|---|---|
| 生成日期 | 2026-09-26（Next.js 安全升级，见 runbook/incident-2026-09-portal-web.md） |
| 数据来源 | **仓库实际文件 + 实际安装解析结果 + Registry API 查询**，非估计值 |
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
| Node.js（开发机实测） | **22.22.3** | `node -v` | — | ✅ 四处一致 |
| pnpm | **9.15.0** | `packageManager` + `engines` | ✅ | corepack 自动对齐 |

## 3. 后端

| 组件 | 版本 | 来源文件 | 已锁定 | 备注 |
|---|---|---|---|---|
| .NET SDK | **10.0.301** | `global.json`（`rollForward: latestPatch`） | ✅ | 停在 10.0.3xx 功能带，不跨大版本 |
| .NET SDK（开发机实测） | **10.0.301** | `dotnet --version` | — | ✅ 一致；该 SDK 下 41/41 测试通过 |
| Target Framework | **net10.0** | `apps/api/Directory.Build.props` | ✅ | LTS，支持至 2028 |
| SDK 镜像 | `10.0-alpine` | `.../OneNovaLab.Api/Dockerfile` | ⚠ 浮动小版本 | **TBD-4** |
| ASP.NET 运行时镜像 | `10.0-alpine` | 同上 | ⚠ 浮动小版本 | **TBD-4** |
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

## 4. 基础设施（待 Docker Engine 可用后固定）

| 组件 | 当前值 | 已锁定 | 固定前需验证 |
|---|---|---|---|
| Nginx（生产 compose） | **`nginx:1.31.3@sha256:5a88c9c4…`** | ✅ **已钉死** | digest 与本地实测通过的 `nginx:latest` 为同一 manifest |
| PostgreSQL | **`postgres:17.10-alpine@sha256:742f40ea…`** | ✅ **已钉死** | digest 与本地实测通过的 `postgres:17-alpine` 为同一 manifest；migration / pg_dump / pg_restore / 重启持久化均已验证 |
| Docker Engine（服务器） | **TBD** | ❌ | 采集记录（**TBD-3**） |
| Docker Compose（服务器） | V2，具体版本 **TBD** | ❌ | 同上 |
| Docker Desktop（开发机） | 已安装；**Engine 未启动**（WSL 2 待重启初始化） | — | Pending verification after Windows restart |
| Redis | 不部署 | — | V1.5 引入（ADR-0002） |
| 阿里云 OSS | **TBD** | ❌ | Bucket / Endpoint 待创建（**TBD-5**，ADR-0010） |
| 阿里云 ACR | `crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab` | ✅ **已确认** | 4 个标签推送验证通过，digest 已核对 |

## 5. 生产环境

| 项 | 实际值 |
|---|---|
| 云服务商 / 类型 | 阿里云 ECS |
| 地域 | 中国大陆（ACR / OSS 对应 `cn-shanghai`） |
| 操作系统 | Ubuntu 22.04 |
| CPU | 2 核 |
| 内存 | **1.6 GiB total / 1.1 GiB available / Swap=0**（ree 实测；2 GiB 是实例规格） |
| 公网带宽 | **3 Mbps**（决定安装包必须走 OSS，ADR-0010） |
| 磁盘 | 40 GB（已用 3.8 GB / 可用 34 GB / 11%） |
| 项目目录 | `/opt/onenovalab` |
| DNS | 火山引擎 TrafficRoute |
| 证书 | Let's Encrypt ECDSA，到期 **2026-10-23 16:25:29 UTC**，**无自动续期（P0）** |

> 公网 IP 已知但**不写入仓库任何文件**，部署脚本通过参数或环境变量传入。

## 6. TBD 汇总

| # | 项 | 阻塞什么 | 解除条件 |
|---|---|---|---|
| ~~TBD-1~~ | ~~PostgreSQL digest~~ | — | ✅ 已钉死 |
| ~~TBD-2~~ | ~~Nginx digest~~ | — | ✅ 已钉死 |
| TBD-3 | 服务器 Docker Engine / Compose 版本 | 无（记录用） | 登录服务器采集 |
| TBD-4 | .NET 基础镜像小版本 | 无（建议项） | Docker 可用后记录 digest |
| TBD-5 | **OSS Endpoint / Bucket** | 下载中心 | 产品负责人创建后提供 |
| TBD-6 | **ACR Registry Host** | CI 推送、生产部署 | 产品负责人创建后提供 |

## 6.1 已知技术债（非阻塞）

| 项 | 现状 | 解除条件 |
|---|---|---|
| GitHub Actions 运行时 | 六个官方 Action 锁定版本均声明 `using: node20`；Runner 已自动用 **Node 24** 运行并给出弃用提示。全部 Job 成功 | 等上游发布 node24 版本后按 [release-workflow §7](./runbook/release-workflow.md) 换 SHA。**不得为消除警告解除 SHA 锁定** |
| actionlint / shellcheck | 开发机与 CI 均未安装 | 加入 CI 或本地安装 |

## 7. 升级总则

1. **不擅自升级。** 需产品负责人确认，记录在本文件与提交信息中。
2. **锁文件必须提交。** `pnpm-lock.yaml` 与 `Directory.Packages.props` 是可复现构建的依据。
3. **生产不用 `latest`。** `deploy.sh` 显式拒绝；Nginx 的 `latest` 是已知遗留风险（TBD-2）。
4. **安全通告优先。** `TreatWarningsAsErrors` + NU1903 使含已知漏洞的包直接构建失败 —— 特性不是障碍，**不得用 `NoWarn` 绕过**。
5. **升级后跑完整验证**：`pnpm install --frozen-lockfile` → lint → typecheck → build → `dotnet build` → `dotnet test` → Docker build。
