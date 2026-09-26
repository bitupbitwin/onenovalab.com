# OneNova Lab Platform

> 把想法，做成真正有用的工具。 · *Turn ideas into useful tools.*

**OneNova Lab**（中文名：**一新实验室**）的统一 Web 平台：品牌主站、产品中心、下载中心、OneNova Learn、OneNova Labs 与统一后端 API。

正式地址：<https://onenovalab.com> · <https://www.onenovalab.com>

## 当前状态

| 项 | 状态 |
|---|---|
| 域名解析 | ✅ 已完成 |
| Nginx | ✅ 已运行 |
| HTTPS | ✅ 已完成 |
| Let's Encrypt 证书 | ✅ 已签发（到期 2026-10-23） |
| 证书自动续期 | ❌ **未完成 —— P0 运维任务** |
| 静态首页 | ✅ 已完成（后续降级为维护页） |
| **ICP 备案** | ✅ 已通过（沪ICP备2026037572号-1），已显示在页脚 |
| 公安联网备案 | ✅ 已完成（沪公网安备31011002008105号），已显示在页脚 |
| 正式应用部署 | 🚧 开发中（M0） |

---

## 文档地图

先读这三份，它们是所有开发工作的前提：

| 文档 | 作用 |
|---|---|
| [技术实施方案 V1.0-Final](./docs/OneNova_Lab_Platform_技术实施方案_V1.0-Final.md) | **总纲**。范围、架构、数据库、API 契约、部署、阶段与任务 |
| [命名词典](./docs/naming-dictionary.md) | **命名唯一真源**。写任何代码前先查 |
| [产品注册表](./docs/product-registry.md) | **产品正式名唯一真源**。名称不可擅自修改 |

其他：

- [架构决策记录 ADR](./docs/adr/README.md) —— 为什么这么选，以及什么条件下该推翻
- [`docs/prd/`](./docs/prd/) —— 每产品一页简版 PRD
- [`docs/runbook/`](./docs/runbook/) —— 部署、备份、故障恢复手册
- [`docs/archive/`](./docs/archive/) —— 历史版本文档
- 上游蓝图：`OneNova_Lab_Product_Ecosystem_Blueprint_v1.0.docx`

---

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Next.js 15（App Router）+ TypeScript + Tailwind CSS |
| 后端 | ASP.NET Core 10（Minimal API，模块化单体） |
| 数据库 | PostgreSQL 17 |
| 网关 | Nginx |
| 容器 | Docker + Docker Compose |
| 镜像仓库 | 阿里云 ACR |

**不在 MVP 中**：Redis、对象存储、支付、会员、授权、邮件、Kubernetes、微服务、多语言。

---

## 目录结构

```
onenovalab-platform/
├─ apps/
│  ├─ portal-web/      Next.js 应用（官网 + 后台 + Learn/Labs 预留）
│  └─ api/             ASP.NET Core 解决方案
├─ packages/
│  ├─ ui/              设计系统组件
│  ├─ shared-types/    由 OpenAPI 生成的 TS 类型
│  ├─ config/          eslint / tsconfig / tailwind 预设
│  └─ utils/
├─ deployment/
│  ├─ compose/         Docker Compose 文件
│  ├─ nginx/           网关配置
│  ├─ scripts/         部署、备份、恢复、健康检查
│  └─ env/             环境变量模板
└─ docs/
```

---

## 环境要求

| 工具 | 版本 |
|---|---|
| Node.js | ≥ 22.11 |
| pnpm | ≥ 9.15 |
| .NET SDK | 10.0 |
| Docker Desktop | 最新版（WSL2 后端） |
| Git | 配置 `core.autocrlf=input` |

> **Windows 开发者注意**：仓库通过 `.gitattributes` 强制 shell 脚本与配置文件使用 LF。CRLF 会让容器 entrypoint 直接失败，且报错信息极具误导性。克隆后请确认 `git config core.autocrlf` 为 `input`。

---

## 快速开始

```bash
pnpm install
```

```bash
pnpm dev
```

```bash
pnpm api:run
```

```bash
pnpm check
```

> 功能代码尚未创建（M0 进行中），上述命令在 T0.4 / T0.5 完成后可用。

---

## 部署

镜像在开发机或 CI 构建，推送至阿里云 ACR（地域 `cn-shanghai`，命名空间 `onenovalab`），服务器只负责拉取运行（[ADR-0003](./docs/adr/0003-build-off-server-with-aliyun-acr.md)）。

**不要在生产服务器执行前端构建** —— 2 GiB 内存会 OOM。

### 生产环境

阿里云 ECS · Ubuntu 22.04 · 2 核 / 2 GiB / 40 GB / **3 Mbps** · 项目目录 `/opt/onenovalab`

Nginx 运行在 Docker 容器中，配置目录为 `/opt/onenovalab/nginx`，**宿主机不使用 `/etc/nginx`**。

应用上线后的路由（在现有 80/443 配置上**增量扩展**，不替换）：

```
https://onenovalab.com/        -> portal-web:3000
https://onenovalab.com/api/    -> api:8080
https://onenovalab.com/admin/  -> portal-web:3000
```

生产环境**不使用** `api.onenovalab.com`。

> **带宽 3 Mbps 约等于 375 KB/s。** 安装包由本机直接提供下载会占满全站带宽（50 MB 约需 2.3 分钟）。因此**安装包走对象存储 / CDN 是下载中心上线的前置条件**，详见技术实施方案 §5.5。

### 本地开发验证

Windows 本地 `docker compose up` 后经 `http://127.0.0.1:8080` 访问 —— 这是**本地调试方案**，与生产无关（[ADR-0008](./docs/adr/0008-icp-filing-phased-rollout.md)）。
---

## 开发约定

- **提交信息**：Conventional Commits，如 `feat(catalog): add product version endpoint`
- **分支**：`main` / `feat/*` / `fix/*` / `chore/*` / `docs/*`
- **命名**：一律以 [命名词典](./docs/naming-dictionary.md) 为准
- **产品名**：以 [产品注册表](./docs/product-registry.md) 为准，**开发方无权修改正式名称**
- **偏离蓝图或变更命名规则**：必须先写 ADR

---

## 许可

私有项目，保留所有权利。 © OneNova Lab
