# ADR-0006: API 挂载于主域名 /api 路径下

- 状态：已接受
- 日期：2026-07-26
- 决策者：首席架构师（基于 ADR-0001 与证书策略推导）

## 背景

蓝图 §8 规划 `api.onenovalab.com` 作为统一后端域名。但两个已确认的决策与之冲突：

1. **ADR-0001**：MVP 采用单域名路径路由，不使用子域名。
2. **证书策略（Q-05）**：阶段一证书范围仅 `onenovalab.com` + `www.onenovalab.com`，明确要求"暂时不要申请大量未使用子域名证书"。

若坚持 `api.onenovalab.com`，就必须为它单独签发证书，与上述策略直接矛盾。

## 决策

MVP 阶段 API 挂载在主域名路径下。

### 路由划分（Nginx）

> **生产环境不使用 `api.onenovalab.com`。** 本文其余位置对该子域名的引用均为「已放弃方案」或「未来可选迁移路径」的说明，不是生产配置。

```nginx
location /api/      { proxy_pass http://api:8080; }          # 无尾斜杠：保留 /api 前缀
location /internal/ { deny all; return 404; }                # 前端内部端点，禁止外部访问
location /          { proxy_pass http://portal-web:3000; }   # 其余全部给 Next.js
```

| 通道 | 地址 |
|---|---|
| 浏览器 → API | `https://onenovalab.com/api/**` |
| SSR → API | `http://api:8080/api/**`（容器内网直连） |

> 服务名 `api` / `portal-web` 与生产 `docker-compose.yml` 中的服务名一致，容器通过 Compose 默认网络按服务名互相解析。

### API 使用 PathBase 原生承载 `/api`

后端通过 `app.UsePathBase(API_PATH_BASE)` 挂载，环境变量默认 `/api`。因此：

- 容器内部路径 = 外部路径 = `/api/health`、`/api/v1/catalog/products`
- Nginx **不做前缀剥离**（`proxy_pass` 不带尾斜杠）
- 从容器内 `curl` 与从浏览器访问用的是同一个路径，排查问题时不需要做心算换算
- 迁移到 `api.onenovalab.com` 时把 `API_PATH_BASE` 置空即可，仍是配置项而非代码改动

健康检查统一为 `GET /api/health`，返回 `{"status":"healthy"}`。

### Next.js Route Handler 的硬性约束

**Next.js Route Handlers 不得承载任何业务 API。** 业务 API 一律归 ASP.NET Core。

Next.js 只允许在保留前缀 `/internal/` 下存在基础设施端点，当前仅两个：

| 路径 | 用途 | 访问者 |
|---|---|---|
| `/internal/health` | 容器健康探针 | Docker healthcheck（容器内 localhost） |
| `/internal/revalidate` | ISR 失效回调 | api 容器（走 Compose 内网） |

二者都只经容器网络访问，Nginx 对 `/internal/` 一律 `deny`。

`/internal/` 是 Next.js Route Handler 的**唯一**保留前缀，与业务 API 的 `/api/` 完全隔离，不存在冲突可能。新增基础设施端点必须放在该前缀下并在此登记。

> 不使用 `_internal` 作为前缀：Next.js App Router 中下划线开头的目录是私有目录，不参与路由。

## 理由

- **完全消除 CORS**。同源后不需要 CORS 中间件、预检请求、`AllowCredentials` 白名单。
- **Cookie 大幅简化**。同源 Cookie 不需要 `Domain=.onenovalab.com`，`SameSite=Lax` 即可，且不受第三方 Cookie 限制影响。
- **证书范围最小**，与 Q-05 决策一致。
- **少一次 DNS 解析与 TLS 握手**，对国内移动网络首屏有实际收益。
- **路径处处一致**。用 `UsePathBase` 而非 Nginx 剥前缀，使容器内外路径完全相同，OpenAPI 文档、`Location` 响应头、日志中的路径都不需要额外换算，排障成本更低；同时 `API_PATH_BASE` 仍是配置项，迁移子域名不改代码。

## 放弃的方案

| 方案 | 放弃原因 |
|---|---|
| `api.onenovalab.com` 独立子域名 | 需额外证书；引入 CORS 与跨子域 Cookie |
| 全部 API 调用经 Next.js Route Handler 转发（BFF） | 多一跳 Node 进程，在 300 MB 内存限额下增加压力；且 Next 进程成为 API 吞吐瓶颈 |
| 前端只用 SSR、不做浏览器端 API 调用 | 后台管理界面必须有客户端交互，不可行 |

## 后果

**正面**：无 CORS 配置；Cookie 简单；证书简单；后端可无改动迁移。

**负面**：
- `/api` 成为前端的保留路径，Next.js 中**禁止**创建 `app/api/` 目录，否则会被 Nginx 抢先路由到后端而静默失效。该约束写入命名词典 §4.2 与前端 lint 规则。
- 未来拆分子域名时需要保留 `/api` 的 301 或双挂载一段时间。

## 推翻条件

- 开放第三方开发者 API（需要独立域名、独立限流与文档站）；
- 前端拆分为多个子域名应用后，各应用都需访问 API，此时独立 `api.` 域名更清晰；
- API 需要独立扩容或独立 WAF 策略。

迁移方式：Nginx 增加 `api.onenovalab.com` server 块指向同一容器，前端 `NEXT_PUBLIC_API_BASE_URL` 从 `/api` 改为绝对地址，启用 CORS 白名单，Cookie 加 `Domain=.onenovalab.com`。后端代码无需改动。
