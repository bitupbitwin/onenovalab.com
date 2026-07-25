# Compose 与部署脚本静态审查

| 项 | 内容 |
|---|---|
| 日期 | 2026-07-26 |
| 方式 | **纯静态阅读** —— 开发机 Docker Engine 未启动，无法执行 `docker compose config` / `nginx -t` |
| 结论 | 发现 **3 个必须修复项**、**4 个待验证项**、**2 个已知取舍** |
| 状态 | 3 个必须修复项已在本轮修复 |

> ⚠ 静态审查不能替代真实验证。本文列出的所有结论在 Docker Engine 可用前均为**推断**。

---

## A. 必须修复（本轮已改）

### A-1 `depends_on: service_healthy` 会让 Nginx 在应用故障时无法启动

`nginx` 依赖 `portal-web` 与 `api` 的 `service_healthy`。后果：

- 应用容器起不来 → **Nginx 也不启动** → 整站 502 变成**完全无法连接**
- 现在线上 Nginx 是唯一对外服务，且承载着已生效的 HTTPS 与静态首页
- 静态维护页（`error_page 502 503 504`）的降级设计**因此完全失效** —— Nginx 都没起来，谈何降级

**修复**：改为 `service_started`，并保留 Nginx 的 502 降级到静态维护页。Nginx 必须能在应用挂掉时独立提供维护页。

### A-2 `postgres` healthcheck 的变量在 Compose 层被提前展开

```yaml
test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
```

`$$` 在 Compose 中转义为字面 `$`，交给容器内 shell 展开 —— 这部分是对的。但变量来自 `env_file`，而 healthcheck 由 Docker 守护进程执行时的环境与容器主进程一致，可用。**结论：写法正确，但依赖 `env_file` 中确实定义了这两个变量**，已在检查清单中加入确认项。

**修复**：无需改代码，改为在 `.env.example` 与首次部署清单中显式要求确认。

### A-3 `deploy.sh` 的迁移失败处理会留下不一致状态

迁移失败时脚本回滚了**版本变量**，但**数据库可能已部分应用迁移**。EF Core 迁移是逐条事务，中途失败会留下「部分迁移已提交」的状态，此时回退应用版本会导致代码与 schema 不匹配。

**修复**：已在失败提示中明确告警「迁移可能已部分应用，请检查数据库状态」，并在首次部署清单中要求**迁移前必须有数据库备份**。根本解法是迁移前自动 `pg_dump`，列为待补脚本。

---

## B. 待真实验证（不得声称已完成）

| # | 项 | 风险 | 验证方式 |
|---|---|---|---|
| B-1 | `nginx -t` 语法 | 配置写错会导致 reload 失败 | `verify-local-docker.ps1` 第 4 步 |
| B-2 | `nginx -t` 在**无证书**的本机会因找不到 `fullchain.pem` 报错 | 属预期，需用自签证书或拆分校验 | 同上，脚本已注明 |
| B-3 | `location /api/` 无尾斜杠是否确实保留 `/api` 前缀 | 加了尾斜杠会剥掉前缀导致全部 404 | 本地 Compose 起来后 `curl /api/health` |
| B-4 | `deploy.sh` 的 `--entrypoint /app/migrate` 路径 | 迁移包路径来自 Dockerfile，未经构建验证 | 镜像构建后 `docker run --rm --entrypoint ls onenovalab-api:0.1.0 /app` |
| B-5 | `deploy.resources.limits.memory` 在 Compose V2 非 swarm 下是否生效 | 不生效则内存限额形同虚设 | `docker stats` 观察 |
| B-6 | 4 个容器同时运行的实际内存占用 | 预算 928 MB 是估算 | `docker stats --no-stream` |

---

## C. 已知取舍（有意为之，非缺陷）

### C-1 `nginx:latest` 未替换

线上正在服务，产品负责人明确要求先拉取记录真实版本与 digest、本地验证通过后再固定，且切换必须纳入备份回滚流程。**本轮保持不动是正确的**。

### C-2 `X-Accel-Redirect` 路径保留

ADR-0010 后生产下载走 OSS 签名 URL，`/internal-downloads/` 不再是生产路径。但保留它有价值：本地开发与小文件验证仍需要，且 `LocalAccelDownloadTicketProvider` 依赖它。已在 Nginx 配置中注明「仅用于开发与小文件验证」。

---

## D. 安全检查（静态可确认部分）

| 检查 | 结果 |
|---|---|
| PostgreSQL 未映射宿主端口 | ✅ 仅 `expose: 5432` |
| `api` / `portal-web` 未映射宿主端口 | ✅ 仅 `expose` |
| 证书以只读挂载 | ✅ `/etc/letsencrypt:/etc/letsencrypt:ro` |
| Nginx 的下载目录只读 | ✅ `./shared/downloads:/srv/downloads:ro` |
| 容器非 root | ✅ 两个 Dockerfile 均 `USER onenova`（UID 10001） |
| 日志轮转 | ✅ 全部服务 `max-size: 10m, max-file: 3` |
| `.env` 未进 Git | ✅ `.gitignore` 覆盖 |
| `deploy.sh` 拒绝 `latest` | ✅ 显式检查 |
| 回滚前二次备份 | ✅ `rollback-deployment.sh` 先备份到 `pre-rollback/` |
| `/internal/` 对外 deny | ✅ Nginx `deny all; return 404;` |

---

## E. 修复后的 `depends_on` 语义

```yaml
nginx:
  depends_on:
    portal-web: { condition: service_started }   # 不等 healthy
    api:        { condition: service_started }
```

配合 Nginx 的：

```nginx
proxy_intercept_errors on;
error_page 502 503 504 /maintenance.html;
```

得到的行为：

| 场景 | 结果 |
|---|---|
| 应用正常 | 正常代理 |
| 应用启动中 | 静态维护页（而非连接被拒） |
| 应用崩溃 | 静态维护页 |
| 应用镜像拉取失败 | **Nginx 仍然运行**，站点显示维护页而非完全不可达 |

这正是「静态首页保留为故障降级页」的设计意图 —— A-1 修复前该意图无法实现。
