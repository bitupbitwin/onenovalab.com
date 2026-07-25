# 生产首次部署前检查清单

> **前提**：`https://onenovalab.com` 已在提供服务（Nginx + HTTPS + 静态首页）。
> 本次部署是**在现有基础上增加应用容器**，不是新建，因此**任何一步都必须可回滚**。

---

## 阶段 0 · 前置条件（全部满足才能开始）

- [ ] Windows 已重启，WSL 2 初始化完成，`docker version` 的 **Client 与 Server 都有输出**
- [ ] `deployment/scripts/verify-local-docker.ps1` 全部通过
- [ ] 两个镜像已在**本地**构建成功（不在生产服务器构建）
- [ ] 本地完整 Compose 已跑通：4 个容器健康，`/`、`/api/health` 均可访问
- [ ] 阿里云 ACR 实例 / 命名空间 / 仓库已创建，**真实 Registry Host 已提供**
- [ ] 镜像已推送到 ACR，且能从服务器 `docker pull` 成功
- [ ] 阿里云 OSS Bucket 已创建（私有），RAM 子账号最小权限策略已配置
- [ ] `nginx` / `postgres` 已按版本固定策略固定到明确版本或 digest
- [ ] 已阅读 [回滚步骤](#阶段-5--回滚)

> 任一项未满足，**不要开始**。这条线上站点目前是正常服务状态，冒进的代价是真实的。

---

## 阶段 1 · 备份（不可跳过）

```bash
cd /opt/onenovalab && ./scripts/backup-deployment.sh
```

确认备份包含：

- [ ] `docker-compose.yml`
- [ ] `nginx/conf.d/`（当前正在生效的配置）
- [ ] `nginx/html/index.html`（当前静态首页）
- [ ] `runtime-snapshot.txt`（当时运行的镜像与状态）
- [ ] `certificate-info.txt`（证书到期时间，**不含私钥**）
- [ ] `backups/deployment/LATEST` 已指向本次备份

额外确认：

- [ ] 证书文件 `/etc/letsencrypt/` **未被脚本修改**（脚本只读取元信息）
- [ ] 备份目录不在 Git 仓库内

---

## 阶段 2 · 准备（尚未影响线上）

- [ ] 创建 `/opt/onenovalab/env/` 并写入 `api.env` / `portal-web.env` / `postgres.env`
- [ ] 权限收紧：`chmod 600 /opt/onenovalab/env/*.env`
- [ ] 检查 `.env` 中**没有** `TBD` / `CHANGE_ME` 残留
- [ ] 确认 `COOKIE_SECURE=true`（生产已启用 HTTPS）
- [ ] 确认 `NEXT_PUBLIC_SITE_URL=https://onenovalab.com`
- [ ] 确认 `TRUSTED_PROXY_NETWORKS` 与实际 Docker 网段一致（ADR-0009）
- [ ] 创建目录：`shared/{downloads,uploads,logs}`、`data/postgres`
- [ ] 服务器 `docker login` 到 ACR 成功
- [ ] 新 `docker-compose.yml` 已就位，但**先不执行 `up`**

---

## 阶段 3 · 分步启动（先起后端，最后动 Nginx）

**关键顺序**：Nginx 是唯一对外的服务，必须最后动。

### 3.1 先起数据库与应用（此时线上仍是旧配置，不受影响）

```bash
cd /opt/onenovalab && docker compose up -d postgres api portal-web
```

- [ ] `docker compose ps` 三个容器均 `healthy`
- [ ] `docker compose logs api --tail 50` 无异常
- [ ] `docker compose exec api wget -qO- http://127.0.0.1:8080/api/health` 返回 `{"status":"healthy"}`
- [ ] `docker compose exec portal-web wget -qO- http://127.0.0.1:3000/internal/health` 返回健康
- [ ] `docker compose exec postgres pg_isready` 通过
- [ ] **此时 `https://onenovalab.com` 仍应显示原静态首页**（确认未误伤）

### 3.2 数据库迁移

```bash
cd /opt/onenovalab && docker compose run --rm --no-deps --entrypoint /app/migrate api
```

- [ ] 迁移成功
- [ ] 迁移前已用 `backup-database.sh` 做过数据库备份（首次部署库为空，风险低，但流程不省）

### 3.3 校验 Nginx 配置（**仍未生效**）

```bash
cd /opt/onenovalab && docker compose exec nginx nginx -t
```

- [ ] 语法校验通过
- [ ] 确认配置中证书路径未被改动
- [ ] 确认 `proxy-headers.inc` 已就位

### 3.4 应用 Nginx 配置

```bash
cd /opt/onenovalab && docker compose exec nginx nginx -s reload
```

用 `reload` 而非 `restart`：reload 不断开现有连接，配置有问题时旧 worker 仍在服务。

---

## 阶段 4 · 验收

- [ ] `https://onenovalab.com/` 返回 **Next.js 首页**（不再是静态页）
- [ ] `https://onenovalab.com/api/health` 返回 `{"status":"healthy"}`
- [ ] `https://onenovalab.com/products`、`/downloads`、`/learn`、`/labs` 均可访问
- [ ] `https://onenovalab.com/admin` 未登录时跳转到 `/account/login`
- [ ] `https://onenovalab.com/internal/health` 返回 **404**（内部端点必须对外不可达）
- [ ] `https://www.onenovalab.com` 正常 301
- [ ] `http://onenovalab.com` 正常 301 到 https
- [ ] 证书仍然有效，浏览器无警告
- [ ] **Forwarded Headers 生效**：`docker compose logs api` 中的客户端 IP 是真实公网 IP，不是 `172.x` 内网地址（ADR-0009）
- [ ] `free -m` 内存余量 > 300 MB
- [ ] `df -h /` 磁盘使用率 < 80%
- [ ] `docker stats --no-stream` 各容器未逼近内存限额

---

## 阶段 5 · 回滚

任一验收项失败且无法在 10 分钟内定位，**立即回滚，不要在线上调试**。

```bash
cd /opt/onenovalab && ./scripts/rollback-deployment.sh
```

回滚脚本会：先把当前状态备份到 `pre-rollback/`（回滚本身可逆）→ 恢复 compose 与 nginx 配置 → 强制 `nginx -t`（不通过则中止）→ `docker compose up -d`。

回滚后确认：

- [ ] `https://onenovalab.com` 恢复原静态首页
- [ ] 证书仍有效
- [ ] 记录失败原因，本地复现后再重试

> `deploy.sh` 另有自动回滚：健康检查 120 秒超时会自动恢复上一版本号并重启。

---

## 阶段 6 · 部署后立即处理

- [ ] 记录本次部署的镜像版本与 Git SHA
- [ ] 配置 `health-check.sh` 定时任务
- [ ] 配置外部 Uptime 监控
- [ ] 配置数据库每日备份并**实跑一次恢复演练**
- [ ] **开始配置证书自动续期**（P0，最迟 2026-09-15 前完成并 dry-run；证书 2026-10-23 到期）
- [ ] 更新 `docs/technology-version-matrix.md` 中的实际版本与 digest

---

## 绝对禁止

| 禁止 | 原因 |
|---|---|
| 在生产服务器执行 `docker build` | 2 GiB 内存会 OOM 并拖垮线上（ADR-0003） |
| 直接覆盖 `nginx/conf.d/` 而不备份 | 无回滚路径 |
| 删除或替换 `/etc/letsencrypt/` 下的证书 | 当前证书是唯一有效证书，无自动续期兜底 |
| 删除 ACME TXT 记录 | 自动续期方案验证前保持 `pending-cleanup`（Q-09） |
| 给 PostgreSQL 映射宿主端口 | 数据库不得对公网开放 |
| 用 `latest` 作为生产版本 | `deploy.sh` 会拒绝 |
| 验收未过就离开 | 线上是真实服务状态 |
