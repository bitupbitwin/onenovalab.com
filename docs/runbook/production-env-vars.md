# 生产环境变量清单

> **本文不含任何真实值。** 全部密钥由产品负责人生成并直接注入服务器，开发方（AI）不接触。
> 模板：[`deployment/env/.env.example`](../../deployment/env/.env.example)

**存放位置与权限**

```
/opt/onenovalab/env/          目录 700
├── .env                      600   compose 变量替换用（镜像版本、registry）
├── postgres.env              600   数据库初始化
├── api.env                   600   后端
└── portal-web.env            600   前端
```

`.gitignore` 已用 `*.env` 全形态覆盖，这些文件**不会进版本控制**（`.env.example` 除外）。

---

## 1. 镜像与部署（`/opt/onenovalab/env/.env`）

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `ACR_REGISTRY` | ACR 专属域名 | 控制台「访问凭证」原文复制。**末位是小写 `l`** | 否 |
| `ACR_NAMESPACE` | 命名空间 | 固定 `onenovalab` | 否 |
| `ACR_PORTAL_REPOSITORY` | 前端仓库名 | 固定 `portal-web` | 否 |
| `ACR_API_REPOSITORY` | 后端仓库名 | 固定 `api` | 否 |
| `WEB_VERSION` | 前端镜像版本 | 明确版本或 `git-<sha>`。**禁止 `latest`**，`deploy.sh` 会拒绝 | 否 |
| `API_VERSION` | 后端镜像版本 | 同上 | 否 |

> ACR 登录密码**不进任何 env 文件** —— 只经交互式 `docker login` 输入，凭据存 `~/.docker/config.json`。

## 2. 数据库（`postgres.env`）

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `POSTGRES_DB` | 数据库名 | 固定 `onenovalab` | 否 |
| `POSTGRES_USER` | 数据库用户 | 固定 `onenova` | 否 |
| `POSTGRES_PASSWORD` | 数据库口令 | `openssl rand -base64 32` | **是** |

## 3. 后端（`api.env`）

### 3.1 运行时

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `ASPNETCORE_ENVIRONMENT` | .NET 环境 | 固定 `Production` | 否 |
| `ASPNETCORE_URLS` | 监听地址 | 固定 `http://+:8080` | 否 |
| `API_PATH_BASE` | PathBase | 固定 `/api`（ADR-0006） | 否 |
| `TZ` | 时区 | 固定 `UTC` | 否 |
| `LOG_LEVEL` | 日志级别 | `Information` | 否 |
| `LOG_FILE_ROOT` | 日志目录 | 固定 `/app/logs` | 否 |

### 3.2 数据库连接

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `DATABASE_URL` | 连接串 | `postgres://onenova:<与 POSTGRES_PASSWORD 相同>@postgres:5432/onenovalab`。主机名用**服务名** `postgres` | **是**（含口令） |

### 3.3 认证与会话

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `JWT_SIGNING_KEY` | JWT 签名密钥 | `openssl rand -base64 64`（≥64 字节） | **是** |
| `JWT_ISSUER` | 签发者 | 固定 `onenovalab` | 否 |
| `JWT_AUDIENCE` | 受众 | 固定 `onenovalab-web` | 否 |
| `ACCESS_TOKEN_MINUTES` | 访问令牌有效期 | `15` | 否 |
| `REFRESH_TOKEN_DAYS` | 刷新令牌有效期 | `30` | 否 |
| **`COOKIE_SECURE`** | Cookie Secure 属性 | **生产必须 `true`**（HTTPS 已启用）。本地开发才用 `false` | 否 |
| `COOKIE_SAME_SITE` | SameSite | `Lax` | 否 |
| `ADMIN_SEED_EMAIL` | 首个管理员邮箱 | 你的邮箱 | 否 |
| `ADMIN_SEED_PASSWORD` | 首个管理员口令 | `openssl rand -base64 24`。**首次登录强制改密，改完从 env 删除本行** | **是** |

### 3.4 反向代理（ADR-0009）

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| **`TRUSTED_PROXY_NETWORKS`** | 可信代理网段（CIDR，逗号分隔） | 默认 `172.16.0.0/12`。**部署后必须核对实际 Docker 网段**：`docker network inspect onenovalab_default --format '{{range .IPAM.Config}}{{.Subnet}}{{end}}'` | 否 |

> 这个变量填错的后果很隐蔽：填**太窄**→ 代理头不被采信，限流按 Nginx 容器 IP 计数（全站共用一个配额）、审计日志 IP 全部相同；填**太宽**（如 `0.0.0.0/0`）→ 任何人都能伪造 `X-Forwarded-For` 绕过限流。**只填实际代理所在网段。**

### 3.5 对象存储（ADR-0010）

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `OBJECT_STORAGE_PROVIDER` | 存储实现 | 生产 `aliyun-oss` | 否 |
| `OSS_BUCKET` | Bucket 名 | `onenovalab-downloads` | 否 |
| `OSS_REGION` | 地域 | `cn-shanghai` | 否 |
| `OSS_ENDPOINT` | **公网** Endpoint | `oss-cn-shanghai.aliyuncs.com`。**签名下载 URL 用它** —— URL 发给浏览器，浏览器到不了内网 | 否 |
| `OSS_INTERNAL_ENDPOINT` | **内网** Endpoint | `oss-cn-shanghai-internal.aliyuncs.com`。仅服务端操作用，走内网不计公网流量、不占那 3 Mbps | 否 |
| `OSS_ACCESS_KEY_ID` | AccessKey ID | **RAM 子账号**，仅授权本 Bucket 读写。**禁止主账号** | **是** |
| `OSS_ACCESS_KEY_SECRET` | AccessKey Secret | 同上 | **是** |
| `OSS_SIGNED_URL_LIFETIME_SECONDS` | 签名有效期 | `300` | 否 |

### 3.6 本地文件与限流

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `STORAGE_LOCAL_DOWNLOADS_ROOT` | 本地下载根 | `/srv/downloads` | 否 |
| `STORAGE_LOCAL_UPLOADS_ROOT` | 本地上传根 | `/srv/uploads` | 否 |
| `STORAGE_MAX_UPLOAD_MB` | 上传上限 | `50` | 否 |
| `STORAGE_ACCEL_PREFIX` | X-Accel 前缀 | `/internal-downloads/`，须与 nginx 一致 | 否 |
| `RATE_LIMIT_LOGIN_PER_MINUTE` | 登录限流 | `5` | 否 |
| `RATE_LIMIT_FEEDBACK_PER_HOUR` | 反馈限流 | `5` | 否 |
| `RATE_LIMIT_DOWNLOAD_PER_MINUTE` | 下载限流 | `60` | 否 |

### 3.7 邮件与 ISR 回调

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `EMAIL_SENDER_KIND` | 邮件实现 | MVP 固定 `null`（不发信，ADR-0004） | 否 |
| `EMAIL_FROM_ADDRESS` / `EMAIL_FROM_NAME` | 发件人 | 占位即可 | 否 |
| `WEB_INTERNAL_BASE_URL` | ISR 回调目标 | `http://portal-web:3000` | 否 |
| `REVALIDATE_SECRET` | ISR 回调密钥 | `openssl rand -hex 32`。**必须与前端同名变量一致** | **是** |

## 4. 前端（`portal-web.env`）

| 变量 | 用途 | 生成方式 | Secret |
|---|---|---|---|
| `NODE_ENV` | 运行模式 | `production` | 否 |
| `PORT` / `HOSTNAME` | 监听 | `3000` / `0.0.0.0` | 否 |
| `NODE_OPTIONS` | 堆上限 | `--max-old-space-size=256` | 否 |
| `TZ` | 时区 | `Asia/Shanghai` | 否 |
| `INTERNAL_API_BASE_URL` | SSR 调用 | `http://api:8080/api`（含 PathBase） | 否 |
| `REVALIDATE_SECRET` | ISR 回调密钥 | **与 api.env 中同值** | **是** |

### ⚠ `NEXT_PUBLIC_*` 是构建期变量，不是运行时变量

| 变量 | 值 |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://onenovalab.com` |
| `NEXT_PUBLIC_SITE_ENV` | `production` |
| `NEXT_PUBLIC_API_BASE_URL` | `/api` |

它们在 `next build` 时被**静态替换进 JS 包体**，改 env 文件重启容器**不会生效** —— 必须重新构建镜像。三者已在 `release.yml` 的 build-args 中固定为上述值。

**`NEXT_PUBLIC_` 前缀的变量会进浏览器包体，绝不可放任何密钥。**

---

## 5. Secret 汇总（共 7 项）

| 变量 | 生成命令 |
|---|---|
| `POSTGRES_PASSWORD` | `openssl rand -base64 32` |
| `DATABASE_URL` | 含上面的口令，手工拼接 |
| `JWT_SIGNING_KEY` | `openssl rand -base64 64` |
| `ADMIN_SEED_PASSWORD` | `openssl rand -base64 24`（用后删除） |
| `REVALIDATE_SECRET` | `openssl rand -hex 32` |
| `OSS_ACCESS_KEY_ID` | 阿里云 RAM 控制台 |
| `OSS_ACCESS_KEY_SECRET` | 同上，**只显示一次** |

**外加 ACR 登录密码**（不进 env，只经 `docker login`）。

---

## 6. 部署前自检

```bash
sudo chmod 700 /opt/onenovalab/env && sudo chmod 600 /opt/onenovalab/env/*.env && ls -la /opt/onenovalab/env/
```

```bash
grep -rn 'CHANGE_ME\|TBD\|your-\|example.com' /opt/onenovalab/env/ && echo "!! 存在占位符" || echo "无占位符"
```

```bash
grep -h 'REVALIDATE_SECRET' /opt/onenovalab/env/api.env /opt/onenovalab/env/portal-web.env | sort -u | wc -l
```

最后一条应输出 `1`（两个文件里的值一致）。

**逐项确认**：`COOKIE_SECURE=true` · `ASPNETCORE_ENVIRONMENT=Production` · `NEXT_PUBLIC_SITE_ENV=production` · `TRUSTED_PROXY_NETWORKS` 与实际 Docker 网段一致 · 版本变量不是 `latest`。
