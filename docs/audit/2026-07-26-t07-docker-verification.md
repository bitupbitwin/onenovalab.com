# T0.7 Docker 实测验证报告

| 项 | 内容 |
|---|---|
| 日期 | 2026-07-26 |
| 环境 | Windows + WSL 2 (2.7.11.0) + Docker Desktop 4.83.0 + Docker Engine 29.6.2 + Compose v5.3.1 |
| 结论 | **portal-web 链路端到端验证通过；api 链路被网络阻断，未验证** |

---

## 1. 验证结果总览

| # | 项 | 结果 |
|---|---|---|
| 1 | pnpm lint / typecheck / build | ✅ 通过 |
| 2 | dotnet build | ✅ 0 警告 0 错误 |
| 3 | dotnet test | ✅ **43/43**（34 单元 + 9 集成） |
| 4 | portal-web 镜像构建 | ✅ 通过（修复 2 个缺陷后） |
| 5 | **api 镜像构建** | ❌ **阻断** —— `mcr.microsoft.com` TLS 不可达 |
| 6 | docker compose config（生产文件） | ✅ 通过 |
| 7 | nginx -t（生产配置） | ✅ 通过（修复 1 个缺陷后） |
| 8 | 本地 Compose 启动 | ✅ nginx / portal-web / postgres 全部 healthy |
| 9 | Nginx 路由验证 | ✅ 10/10 通过 |
| 10 | PostgreSQL 验证 | ✅ 版本 / 编码 / 时区 / 重启持久化 / pg_dump / pg_restore |
| 11 | 故障降级验证 | ✅ 上游挂掉时 Nginx 存活并渲染维护页 |
| 12 | 非 root 运行 | ✅ uid=10001(onenova) |

---

## 2. 发现并修复的缺陷（3 个）

### D-1 `.dockerignore` 位置错误导致前端镜像构建失败（严重）

**现象**：
```
Error: Cannot find module '/repo/apps/portal-web/node_modules/next/dist/bin/next'
```

**根因**：Docker **只读取构建上下文根目录**的 `.dockerignore`。portal-web 的构建上下文是仓库根目录，但根目录没有 `.dockerignore` —— 已有的 `apps/portal-web/.dockerignore` 被完全忽略。

于是 Windows 主机的 `node_modules`（pnpm 在 Windows 上用 junction/符号链接）随上下文进入容器，Dockerfile 第 31 行 `COPY apps/portal-web ./apps/portal-web` 把它覆盖到了 deps 阶段安装好的正确符号链接上。

**验证过程**：单独构建 `--target deps` 并进容器 `ls -la`，确认 deps 阶段的符号链接本身是正确的（`next -> ../../../node_modules/.pnpm/next@15.5.4.../node_modules/next`），从而把问题定位到 builder 阶段的覆盖。

**修复**：
1. 新建仓库根 `.dockerignore`，排除 `**/node_modules` 等
2. 调整 Dockerfile COPY 顺序：先源码后 node_modules（第二道防线）

### D-2 Nginx 配置加载时解析上游 DNS，应用未启动则 Nginx 整体起不来（严重）

**现象**：
```
[emerg] host not found in upstream "api" in /etc/nginx/conf.d/default.conf:75
nginx: configuration file /etc/nginx/nginx.conf test failed
```

**根因**：`proxy_pass http://api:8080;` 使用字面主机名时，Nginx 在**配置加载时**解析 DNS。api 容器未运行 → `nginx -t`、启动、reload **全部失败**。

**影响**：这让上一轮修复的 `depends_on: service_started` 与「静态首页作为故障降级页」的设计**再次被架空** —— 应用挂掉会连带 Nginx 起不来，站点从「502 维护页」退化为**完全无法连接**。

**修复**：改为变量 + resolver 强制运行时解析：
```nginx
resolver 127.0.0.11 valid=10s ipv6=off;
set $upstream_api api;
proxy_pass http://$upstream_api:8080$request_uri;
```
`$request_uri` 必须显式追加 —— `proxy_pass` 用变量时 nginx 不会自动透传原始 URI。

**验证**：修复后在 api、portal-web **都未运行**的情况下 `nginx -t` 通过；实测停掉 portal-web，Nginx 保持运行并返回 502 + 品牌维护页。

### D-3 维护页文件缺失

`error_page 502 503 504 /maintenance.html` 引用的文件不存在，降级会落到 nginx 默认错误页。已创建 `deployment/nginx/html/maintenance.html`（品牌化、亮暗双主题、`noindex`）。

---

## 3. 阻断项：MCR 不可达

```
docker pull mcr.microsoft.com/dotnet/aspnet:10.0-alpine
→ failed to do request: ... EOF

Invoke-WebRequest https://mcr.microsoft.com/v2/
→ The SSL connection could not be established
```

对比：`https://registry-1.docker.io/v2/` 返回 401（正常），Docker Hub 的 node / nginx / postgres 均拉取成功。

**结论**：`mcr.microsoft.com` 在 TLS 层即不可达，属开发机所在网络环境的问题，**不是配置或代码缺陷**。重试 3 次均失败。

**未采取的动作**：没有自行配置第三方镜像加速源 —— 更换基础镜像来源属于供应链决策，需产品负责人确认后再做。

**受阻的验证项**：api 镜像构建、api 容器启动、`/api/health`、`/api/health/ready`、`/health` 应 404、EF Core migration、api 与 postgres 连通性、Forwarded Headers 在真实 Nginx 链路下的表现。

---

## 4. 实测数据

### 镜像

| 镜像 | 大小 | 说明 |
|---|---|---|
| `onenovalab-portal-web:0.1.0` | **337 MB** | standalone 产物，无 SDK 与源码 |
| `onenovalab-api:0.1.0` | **未构建** | MCR 阻断 |
| `nginx:1.31.3` | 241 MB | — |
| `postgres:17.10-alpine` | 424 MB | — |

`portal-web` 容器内 `id` → `uid=10001(onenova) gid=10001(onenova)`，非 root 确认。

### 基础镜像 digest（已固定进生产 Compose）

```
nginx     nginx@sha256:5a88c9c45479443d7be2eadc894b4ed0a9801bae03d97a5760ae13b5c2005942   → nginx/1.31.3
postgres  postgres@sha256:742f40ea20b9ff2ff31db5458d127452988a2164df9e17441e191f3b72252193 → PostgreSQL 17.10
```

### 实际内存占用（对比预算）

| 容器 | 实测 | Compose 限额 |
|---|---|---|
| nginx | **8.4 MB** | 64 MB |
| portal-web | **49.3 MB** | 320 MB |
| postgres | **22.8 MB** | 256 MB |
| **合计（不含 api）** | **80.5 MB** | 640 MB |

实测远低于预算。即便 api 按限额 320 MB 计，2 GiB 服务器余量充足 —— 但 api 的真实占用仍需实测确认。

### Nginx 路由（10/10 通过）

| 路径 | 期望 | 实际 |
|---|---|---|
| `/` `/products` `/downloads` `/learn` `/labs` `/about` `/account/login` | 200 | ✅ 200 |
| `/internal/health` `/internal/revalidate` | 404 | ✅ 404 |
| `/no-such-page` | 404 | ✅ 404 |
| `/admin`（未登录） | 302/307 → 登录页 | ✅ 307 → `/account/login?returnTo=%2Fadmin` |
| `/api/health`（api 缺席） | 降级不影响全站 | ✅ 503，站点其余部分正常 |

### PostgreSQL

```
PostgreSQL 17.10 on x86_64-pc-linux-musl
server_encoding = UTF8
TimeZone        = UTC
pg_restore (PostgreSQL) 17.10
```

- ✅ `pg_isready` healthcheck 生效
- ✅ 写入 → `docker compose restart` → 数据仍在（卷持久化）
- ✅ `pg_dump -Fc` 产出 1645 字节
- ❌ EF Core migration **未验证**（依赖 api 镜像）

### 故障降级

停掉 `portal-web` 后：

| 观察项 | 结果 |
|---|---|
| Nginx 状态 | ✅ 保持 Up |
| `GET /` 状态码 | 502（`error_page` 保留原状态码，符合预期） |
| 响应体 | ✅ 品牌维护页（含「服务维护中」「一新实验室」） |
| 是否 nginx 默认错误页 | ✅ 否 |
| 恢复 portal-web 后 | ✅ 200 |

---

## 5. 仍未验证清单

| 项 | 阻断原因 |
|---|---|
| api 镜像构建 / 大小 / 非 root | MCR 不可达 |
| `/api/health`、`/api/health/ready` | 同上 |
| `/health` 应返回 404（PathBaseGuard） | 同上 |
| EF Core migration | 同上 |
| api ↔ postgres 连通性 | 同上 |
| Forwarded Headers 在真实 Nginx 链路下的表现 | 同上（单元/集成测试已覆盖逻辑） |
| ACR 登录与推送 | 未获授权，且需 api 镜像 |
| OSS 签名 URL 对真实 Bucket 有效性 | 需 RAM AccessKey |
| 生产部署 / 回滚 | 未执行 |
| 证书自动续期 | 未配置 |
