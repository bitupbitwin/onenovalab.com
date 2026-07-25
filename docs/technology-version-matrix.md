# 技术版本矩阵

| 项目 | 内容 |
|---|---|
| 生成日期 | 2026-07-26 |
| 数据来源 | **仓库实际文件 + 实际安装解析结果**，非估计值 |
| 原则 | 仓库已有明确版本以仓库为准；仓库中没有的标记 **TBD**；**不猜测、不使用「最新版」作为版本定义、不擅自升级** |

---

## 1. 前端

| 组件 | 当前实际版本 | 来源文件 | 已锁定 | 需确认 | 升级策略 |
|---|---|---|---|---|---|
| Next.js | **15.5.4** | `apps/portal-web/package.json` | ✅ 精确 | — | 手动，跟随 LTS；升级需重跑 build + 全部页面回归 |
| React | **19.1.1** | 同上 | ✅ 精确 | — | 跟随 Next.js 兼容矩阵 |
| React DOM | **19.1.1** | 同上 | ✅ 精确 | — | 同 React |
| eslint-config-next | **15.5.4** | 同上 | ✅ 精确 | — | 与 Next.js 同步升级 |
| TypeScript | 声明 `^5.7.2` → 实装 **5.9.3** | 同上 + `pnpm list` | ⚠ caret | **Q-05** | 小版本自动；大版本手动并跑 typecheck |
| Tailwind CSS | 声明 `^4.0.0` → 实装 **4.3.3** | 同上 | ⚠ caret | **Q-05** | 手动；v4 的 `@theme` 语法变更风险高 |
| @tailwindcss/postcss | 声明 `^4.0.0` → 实装 **4.3.3** | 同上 | ⚠ caret | **Q-05** | 与 Tailwind 同步 |
| Zod | 声明 `^3.24.1` → 实装 **3.25.76** | 同上 | ⚠ caret | **Q-05** | 手动；v4 有破坏性变更，暂不升 |
| ESLint | 声明 `^9.17.0` → 实装 **9.39.5** | 同上 | ⚠ caret | **Q-05** | 小版本自动 |
| Vitest | 声明 `^2.1.8` → 实装 **2.1.9** | 同上 | ⚠ caret | **Q-05** | 小版本自动 |
| @types/node | `^22.10.0` | 同上 | ⚠ caret | — | 跟随 Node 大版本 |
| @types/react | 声明 `^19.0.0` → 实装 **19.2.17** | 同上 | ⚠ caret | — | 跟随 React |

## 2. 运行时与包管理

| 组件 | 当前实际版本 | 来源文件 | 已锁定 | 需确认 | 升级策略 |
|---|---|---|---|---|---|
| Node.js（约束） | `>=22.11.0` | 根 `package.json` → `engines` | ⚠ 范围 | **Q-06** | 建议收紧为 `~22.x` |
| Node.js（开发机） | **22.22.3** | `node -v` 实测 | — | — | — |
| Node.js（生产镜像） | **22.14-alpine** | `apps/portal-web/Dockerfile` → `ARG NODE_VERSION` | ✅ 精确 | **Q-06** | ⚠ 与开发机 22.22.3 不一致 |
| pnpm | **9.15.0** | 根 `package.json` → `packageManager` | ✅ 精确 | — | corepack 自动对齐 |
| pnpm lockfile | 已提交 | `pnpm-lock.yaml` | ✅ | — | `--frozen-lockfile` 保证可复现 |

## 3. 后端

| 组件 | 当前实际版本 | 来源文件 | 已锁定 | 需确认 | 升级策略 |
|---|---|---|---|---|---|
| .NET SDK（约束） | **无 `global.json`** | — | ❌ **未锁定** | **Q-07** | 建议新增 `global.json` 固定 SDK |
| .NET SDK（开发机） | **10.0.301** | `dotnet --version` 实测 | — | — | — |
| Target Framework | **net10.0** | `apps/api/Directory.Build.props` | ✅ | — | LTS，支持至 2028 |
| SDK 镜像 | `10.0-alpine` | `apps/api/src/OneNovaLab.Api/Dockerfile` | ⚠ 浮动小版本 | **Q-07** | 建议钉到具体小版本 |
| ASP.NET 运行时镜像 | `10.0-alpine` | 同上 | ⚠ 浮动小版本 | **Q-07** | 同上 |
| NuGet 包 | 全部精确 | `apps/api/Directory.Packages.props` | ✅ **中央管理** | — | 单点升级 |

### 3.1 NuGet 包明细

| 包 | 版本 | 备注 |
|---|---|---|
| Microsoft.EntityFrameworkCore | 10.0.10 | 与 Relational / Design 必须同版本 |
| Microsoft.EntityFrameworkCore.Relational | 10.0.10 | 同上 |
| Microsoft.EntityFrameworkCore.Design | 10.0.10 | 同上 |
| Npgsql.EntityFrameworkCore.PostgreSQL | 10.0.3 | — |
| EFCore.NamingConventions | 10.0.1 | snake_case 映射 |
| Microsoft.AspNetCore.OpenApi | 10.0.10 | — |
| **Microsoft.OpenApi** | **2.11.0** | ⚠ **显式覆盖**：10.0.10 传递引入的 2.0.0 有高危通告 GHSA-v5pm-xwqc-g5wc（NU1903）。**升级 AspNetCore.OpenApi 时必须复核此项是否仍需保留** |
| Scalar.AspNetCore | 2.16.16 | API 文档 UI，仅非生产环境启用 |
| Serilog.AspNetCore | 10.0.0 | — |
| AspNetCore.HealthChecks.NpgSql | 9.0.0 | — |
| Microsoft.NET.Test.Sdk | 17.14.1 | — |
| xunit | 2.9.3 | — |
| xunit.runner.visualstudio | 3.1.4 | — |
| coverlet.collector | 6.0.4 | — |
| Microsoft.AspNetCore.Mvc.Testing | 10.0.10 | — |

## 4. 数据库与基础设施

| 组件 | 当前实际版本 | 来源文件 | 已锁定 | 需确认 | 升级策略 |
|---|---|---|---|---|---|
| PostgreSQL | **TBD** | ❌ **无配置文件** —— compose 尚未创建，仅技术方案文字写「17」 | ❌ | **Q-08** | 建议 `postgres:17-alpine` 并钉小版本 |
| Nginx（生产实际） | **`nginx:latest`** | 生产 `/opt/onenovalab/docker-compose.yml` | ❌ **浮动** | **Q-09** | ⚠ `latest` 会在 `docker pull` 时静默变更；建议钉到 `1.27-alpine` |
| Docker Engine | **TBD** | 服务器已安装，版本未采集 | ❌ | **Q-10** | — |
| Docker Compose | **V2**（具体版本 TBD） | 同上 | ❌ | **Q-10** | — |
| Docker Desktop（开发机） | **尚未安装** | `docker --version` 实测：not found | — | — | 待安装 |
| Redis | 不部署 | ADR-0002 | — | — | V1.5 引入 |

## 5. 生产环境

| 项 | 实际值 | 来源 |
|---|---|---|
| 云服务商 / 类型 | 阿里云 ECS | 产品负责人提供 |
| 地域 | 中国大陆（ACR 对应 `cn-shanghai`） | 同上 |
| 操作系统 | Ubuntu 22.04 | 同上 |
| CPU | 2 核 | 同上 |
| 内存 | **2 GiB** | 同上 |
| 公网带宽 | **3 Mbps** | 同上 |
| 磁盘 | 40 GB（已用 3.7 GB，可用 34 GB，10%） | 同上 |
| 项目目录 | `/opt/onenovalab` | 同上 |
| DNS | 火山引擎 TrafficRoute | 同上 |
| 证书 | Let's Encrypt ECDSA，到期 2026-10-23 16:25:29 UTC | 同上 |

> 公网 IP 已知但**不写入仓库任何文件**（部署脚本通过参数或环境变量传入）。

## 6. TBD 汇总

| # | 项 | 阻塞什么 |
|---|---|---|
| TBD-1 | PostgreSQL 具体镜像标签 | T0.10 Compose |
| TBD-2 | 生产 Nginx 镜像应钉到哪个版本 | T0.10 Compose |
| TBD-3 | 服务器 Docker Engine / Compose 版本 | 无（记录用） |
| TBD-4 | .NET SDK 是否用 `global.json` 锁定 | 无（建议项） |
| TBD-5 | **ACR Registry Host** | T0.8 CI、T0.11 部署 |
| TBD-6 | 前端 caret 依赖是否收紧为精确版本 | 无（建议项） |
| TBD-7 | 生产镜像 Node 版本（22.14）是否对齐开发机（22.22） | 无（建议项） |

## 7. 升级总则

1. **不擅自升级。** 任何版本变更需产品负责人确认，并在本文件与提交信息中记录。
2. **锁文件必须提交。** `pnpm-lock.yaml` 与 `Directory.Packages.props` 是可复现构建的依据。
3. **基础镜像不用 `latest`。** 生产 Nginx 当前是 `latest`，属于已知风险（Q-09）。
4. **安全通告优先。** `TreatWarningsAsErrors` + NU1903 会让存在已知漏洞的包直接构建失败 —— 这是特性不是障碍，不得通过 `NoWarn` 绕过。
5. **升级后必须跑完整验证**：`pnpm check` + `pnpm build` + `dotnet build` + `dotnet test` + Docker 构建。
