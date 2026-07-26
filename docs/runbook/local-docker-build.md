# 本地 Docker 构建与验证

> 环境：Windows + WSL 2 + Docker Desktop。构建**必须**在本地或 CI 完成，绝不在 2 GiB 生产服务器上执行（ADR-0003）。

---

## 1. 代理设置的坑（Windows + Docker Desktop）

若 Docker Desktop 配置了 `http://127.0.0.1:6789` 这类**宿主回环地址**的代理：

| 路径 | 是否正常 | 原因 |
|---|---|---|
| `docker pull`（daemon 拉取） | ✅ 正常 | Docker Desktop 自己处理代理 |
| **构建容器内的网络访问** | ❌ **失败** | `127.0.0.1` 在构建容器里指向**容器自己**，不是宿主机 |

典型症状（`dotnet restore` 阶段）：

```
error NU1301: Unable to load the service index for source https://api.nuget.org/v3/index.json.
error NU1301:   The SSL connection could not be established
error NU1301:   Received an unexpected EOF or 0 bytes from the transport stream.
```

**诊断方法**：

```bash
docker run --rm --add-host=host.docker.internal:host-gateway curlimages/curl -s -o /dev/null -w "%{http_code}" -x http://127.0.0.1:6789 https://api.nuget.org/v3/index.json
```

返回 `000` 即确认容器内不可达；把地址换成 `host.docker.internal:6789` 应返回 `200`。

**解决**：构建时用 build-arg 覆盖为 `host.docker.internal`。

> 构建参数 `HTTP_PROXY` / `HTTPS_PROXY` / `NO_PROXY` 是 Docker 的**预定义 build-arg**，不会写进镜像 ENV，也不会出现在 `docker history` 中 —— 已实测确认镜像内无代理变量残留。**不要**把代理写进 Dockerfile。

## 2. MCR 间歇性 EOF

`mcr.microsoft.com` 的 manifest 请求偶发 `EOF`，重试通常可成功。BuildKit 在构建开始时解析基础镜像元数据，此时失败会直接中断整个构建。

**规避**：先用 daemon 预拉取，再用 `--pull=false` 让构建走本地缓存。

## 3. 完整构建命令

### portal-web

上下文是**仓库根目录**（需要 pnpm workspace 文件）：

```bash
docker build -f apps/portal-web/Dockerfile -t onenovalab-portal-web:0.1.0 --platform linux/amd64 .
```

> ⚠ 仓库根 `.dockerignore` 必须存在且排除 `**/node_modules`。Docker **只读构建上下文根目录**的 `.dockerignore`，`apps/portal-web/.dockerignore` 对本次构建**无效**。缺失会让 Windows 主机的 pnpm junction 覆盖容器内的正确符号链接，报 `Cannot find module .../next/dist/bin/next`。

### api

先预拉基础镜像：

```bash
docker pull mcr.microsoft.com/dotnet/sdk:10.0-alpine && docker pull mcr.microsoft.com/dotnet/aspnet:10.0-alpine
```

再构建（上下文是 `apps/api`）：

```bash
docker build -f apps/api/src/OneNovaLab.Api/Dockerfile -t onenovalab-api:0.1.0 --platform linux/amd64 --pull=false --add-host=host.docker.internal:host-gateway --build-arg HTTP_PROXY=http://host.docker.internal:6789 --build-arg HTTPS_PROXY=http://host.docker.internal:6789 --build-arg NO_PROXY=localhost,127.0.0.1,postgres,api,portal-web,nginx apps/api
```

> 无代理环境（如 GitHub Actions）省略全部 `--build-arg` 与 `--add-host`。

## 4. 本地完整栈

```bash
docker compose -f deployment/compose/docker-compose.local.yml up -d postgres
```

```bash
docker compose -f deployment/compose/docker-compose.local.yml run --rm --no-deps --entrypoint /app/migrate api
```

```bash
docker compose -f deployment/compose/docker-compose.local.yml up -d
```

访问 `http://127.0.0.1:8080`（仅回环，不对外暴露）。

**验证清单**：

| 路径 | 期望 |
|---|---|
| `/api/health` | 200 `{"status":"healthy"}` |
| `/api/health/ready` | 200，含 `"postgres":"healthy"` |
| `/health` | **404**（PathBaseGuard：无 `/api` 前缀不可达） |
| `/` `/products` `/downloads` `/learn` `/labs` | 200 |
| `/admin`（未登录） | 307 → `/account/login?returnTo=%2Fadmin` |
| `/internal/health` `/internal/revalidate` | **404**（对外不可达） |

清理：

```bash
docker compose -f deployment/compose/docker-compose.local.yml down -v
```

## 5. 已知的诊断陷阱

**不要在 `/api/` 上拦截 503。** API 的就绪检查在依赖不可用时会**合法返回 503**；若 Nginx 用 `error_page 502 503 504` 一并拦截，真实原因会被替换成通用错误页，排障时严重误导。生产配置的 `/api/` 完全不拦截；本地配置只拦截连接层失败的 502/504。

**Alpine 缺 `libgssapi_krb5.so.2`。** Npgsql 建连时尝试 GSSAPI 协商，Alpine/musl 缺该库会在每次连接时打一条 `Error: Error loading shared library libgssapi_krb5.so.2`。功能不受影响，但这条 "Error" 会淹没真实错误。运行镜像已安装 `krb5-libs`（约 2 MB）解决。
