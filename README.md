# OneNova Lab Platform

> 把想法，做成真正有用的工具。 · *Turn ideas into useful tools.*

OneNova Lab 的统一 Web 平台：品牌主站、产品中心、下载中心、OneNova Learn、OneNova Labs 与统一后端 API。

**当前状态**：M0 骨架搭建中（技术实施方案 V1.0-Final 已冻结，尚未开始功能编码）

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

镜像在开发机或 CI 构建，推送至阿里云 ACR，服务器只负责拉取运行（[ADR-0003](./docs/adr/0003-build-off-server-with-aliyun-acr.md)）。

**不要在生产服务器执行前端构建** —— 1.6 GB 内存会 OOM。

### 备案完成前的验证方式

在中国大陆境内提供互联网信息服务需依法完成 ICP 备案。**更换端口不改变备案义务，通过公网 IP 提供网站访问同样不免除备案义务。** 备案完成前不对公众提供网站访问（[ADR-0008](./docs/adr/0008-icp-filing-phased-rollout.md)）。

验收方式按优先级：

1. **Windows 本地 Docker Compose 完整运行**（首选）
2. **服务器内部验证**：`curl http://127.0.0.1:8080`、容器 healthcheck、日志
3. **SSH 本地端口转发**，仅供开发者本人访问

```bash
ssh -L 8080:127.0.0.1:8080 root@<ECS公网IP>
```

隧道建立后本地浏览器访问 `http://127.0.0.1:8080`。

服务器上 Nginx 只监听 `127.0.0.1:8080`，端口映射必须写 `127.0.0.1:8080:8080` 而非 `8080:8080`；安全组不开放 8080。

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
