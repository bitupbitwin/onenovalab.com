# 首次服务器部署流程（15 阶段）

> **前提**：`https://onenovalab.com` **已在正常服务**（Nginx + HTTPS + 静态首页）。
> 本次是**在运行中的系统上增加应用容器**，不是新建。因此每一阶段都必须可停可回滚。
>
> 服务器真实基线：`/opt/onenovalab` · 40 GB（可用 34 GB）· **内存 1.6 GiB，可用 1.1 GiB，Swap=0** · 当前仅 `nginx` 容器占用 80/443。

**总原则：Nginx 最后动。** 它是唯一对外的服务，在它切换之前，任何一步失败都不影响线上。

---

## 本次部署的确定参数

| 项 | 值 |
|---|---|
| **正式版本** | **`0.1.1`** |
| 源提交 | **`03db37584c7edc2081bef8db8f0b0083d4d13839`**（短 `03db375`） |
| 不可变依据 | **优先用 `git-03db375` 或下方 digest**，而非语义版本标签 |
| portal-web digest | **`sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929`** |
| api digest | **`sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2`** |
| Swap | **创建 2 GiB，`swappiness=10`**（已决定） |
| `0.1.0-ci-test` | **不作为生产版本**，仅为发布链路验证产物 |

**为什么优先用 `git-<sha>` 或 digest 而非 `0.1.1`**：语义版本是给人读的，而 `git-<sha>` 直接对应唯一提交，digest 直接对应唯一镜像内容。三者指向同一产物，但排障与审计时后两者不会有歧义。`0.1.1` 已受纯语义版本防覆盖保护，任何情况下都无法被覆盖。

> ⚠ `workflow_dispatch` 只能选**分支**，会使用该分支当前 HEAD。因此 `git-<sha>` 取决于**运行 release 那一刻**的 HEAD，任何文档提交都会使其改变。本文刻意不写死 SHA，发布后回填实际值。

---

## 第一批执行结果（阶段 0–5，2026-07-26 已完成）

| 阶段 | 结果 |
|---|---|
| 0 基线采集 | 目录、容器、端口、内存、磁盘均与预期一致；Swap=0 |
| 1 Swap | `/swapfile` 2 GiB，`swappiness=10`，已写入 fstab；`findmnt --verify` 0 errors（1 条 swapfile 常规 warning）；nginx 未受影响 |
| 2 ACR 登录 | 成功 |
| 3 镜像拉取 | `portal-web:0.1.1`、`api:0.1.1` 均成功；nginx 未受影响 |
| 4 镜像核对 | 两个 digest 与 ACR 发布验收值**逐字符一致**；`amd64/linux`；`user=onenova` |
| 5 备份 | `backups/deployment/20260726T044304Z`，SHA256 全部通过，**无私钥内容** |

全程 `https://onenovalab.com` 保持 `HTTP/1.1 200 OK`。

### 🔖 本次部署的回滚基点

```
/opt/onenovalab/backups/deployment/20260726T044304Z
```

**该目录经 SHA256 校验通过，是阶段 13 之后唯一可信的回滚依据。** 在部署完成并稳定观察结束前，**不得删除、移动或修改**。

回滚命令：

```bash
cd /opt/onenovalab && sudo bash scripts/rollback-deployment.sh /opt/onenovalab/backups/deployment/20260726T044304Z
```

---

## ⚠ 阶段 6–12 全程适用的一条硬约束

替换 `/opt/onenovalab/docker-compose.yml` 后，nginx 服务的**定义**就变了（镜像由 `nginx:latest` 改为钉死 digest，新增 `shared/` 只读挂载、内存限额、`depends_on`）。

因此在阶段 6–12 期间：

```bash
docker compose up -d              # ❌ 绝对禁止：会连同 nginx 一起重建，提前影响公网
docker compose up -d postgres     # ✅ 只动指定服务
```

**必须始终显式指定服务名。** 一次误敲 bare `up -d` 就会把流量切换提前到毫无准备的时刻。

> 项目名 `onenovalab` 与服务器目录名一致，Compose 能认出现有的 nginx 容器 —— 这既是好事（阶段 13 可正常接管），也是风险（bare `up -d` 会重建它）。

---
## 图例

| 标记 | 含义 |
|---|---|
| 🔒 | **改动服务器** |
| 👤 | **需要你亲自操作**（凭据、授权、判断） |
| 👁 | 只读，不改任何东西 |

---

## 阶段 0 · 只读基线采集 👁

**命令**

```bash
cd /opt/onenovalab && ls -R && cat docker-compose.yml && free -m && df -h / && docker ps -a && docker images --digests && ss -tulpn && docker compose ps
```

**预期**：目录结构与 `docker-compose.yml`/`nginx/conf.d/default.conf`/`nginx/html/index.html` 一致；仅 1 个 nginx 容器；80/443 在监听；Swap 为 0。

**失败停止条件**：目录结构与预期不符 → 停下核对，不要继续。

**改服务器**：否 · **需人工**：否 · **回滚**：无需

---

## 阶段 1 · 可选 Swap 配置 🔒 👤

**决策见** [server-memory-and-swap.md](./server-memory-and-swap.md)。**建议创建 2 GiB。**

**命令**

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
```

```bash
sudo cp /etc/fstab /etc/fstab.bak.$(date -u +%Y%m%dT%H%M%SZ) && grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

```bash
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-onenovalab-swap.conf && sudo sysctl --system && sudo swapon --show && free -h
```

**预期**：`swapon --show` 显示 `/swapfile 2G`；`free -h` Swap total = 2.0Gi。

**失败停止条件**：`mkswap` 或 `swapon` 报错 → 执行回滚，评估后再定。

**改服务器**：**是**（新增文件 + 内核参数 + fstab） · **需人工**：**是**（sudo，且需你决定是否创建）

**回滚**

```bash
sudo swapoff /swapfile && sudo sed -i '\|^/swapfile|d' /etc/fstab && sudo rm -f /swapfile /etc/sysctl.d/99-onenovalab-swap.conf && sudo sysctl --system
```

> 对运行中的 nginx **无影响**，可在业务运行期间执行。

---

## 阶段 2 · 服务器登录 ACR 🔒 👤

**命令**

```bash
docker login crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com
```

**预期**：`Login Succeeded`。凭据写入 `~/.docker/config.json`。

**失败停止条件**：认证失败 → 核对用户名与地址（**末位是小写 `l` 不是数字 `1`**），不要反复重试以免触发风控。

**改服务器**：是（仅 `~/.docker/config.json`） · **需人工**：**是（密码只能你输入）**

**回滚**

```bash
docker logout crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com
```

---

## 阶段 3 · 只拉取镜像，不启动 🔒

**命令**

```bash
docker pull crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/portal-web:0.1.1 && docker pull crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/api:0.1.1
```

**预期**：两个镜像拉取成功。这是**首次验证服务器 → ACR 链路可达**。

**失败停止条件**：认证失败 → 回阶段 2；网络超时 → 重试至多 3 次仍失败则停下排查（ACR 与 ECS 同在 cn-shanghai，正常应很快）。

**改服务器**：是（仅新增本地镜像，不影响运行中容器） · **需人工**：否

**回滚**

```bash
docker rmi crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/portal-web:0.1.1 crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/api:0.1.1
```

---

## 阶段 4 · 验证 digest 与架构 👁

**命令**

```bash
docker images --digests | grep onenovalab && docker image inspect --format '{{.Architecture}}/{{.Os}} {{.Config.User}}' crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/api:0.1.1
```

**预期**

| 项 | 期望值 |
|---|---|
| **portal-web digest** | **`sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929`** |
| **api digest** | **`sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2`** |
| 架构 | `amd64/linux` |
| 运行用户 | `onenova`（非 root） |
| `0.1.1` 与 `git-03db375` 的 digest | **必须相同**（同一构建产物的两个标签，已验证） |

> **`0.1.1` 与 `0.1.0-ci-test` 的 digest 相同，这是正确的，不是异常。**
>
> 两次构建之间 `apps/` 与依赖清单**零变更**（改动全在 `scripts/`、`deployment/`、`docs/`、`.github/`，均不在两个 Dockerfile 的 COPY 范围内），BuildKit 全量命中 GHA 缓存，因而产出同一镜像。
>
> 这反而是构建可复现性的有力证据：**输入不变则输出不变**。
>
> 早先本文曾断言「0.1.1 的 digest 必然与之不同」，理由是「Docker 默认非比特可复现」—— 该断言**已被实测推翻**并更正。不可复现只在输入变化或缓存未命中时才体现。

**失败停止条件**：**digest 与上表不匹配立即停止** —— 说明拉到的不是本次发布验证过的那个镜像。架构非 amd64 同样停止。

**改服务器**：否 · **需人工**：否

---

## 阶段 5 · 备份当前线上状态 🔒

**这是整个流程的回滚基点，不可跳过。**

先把脚本放上服务器（`scp` 或 `git clone` 到非部署目录），然后：

```bash
cd /opt/onenovalab && bash scripts/backup-deployment.sh
```

**预期**：`backups/deployment/<UTC时间戳>/` 生成，包含 `docker-compose.yml`、`nginx/conf.d/default.conf`、`nginx/html/index.html`、`runtime-snapshot.txt`、`certificate-info.txt`、`SHA256SUMS`；私钥泄漏自检通过。

**验证**

```bash
cd /opt/onenovalab/backups/deployment/$(ls -1 /opt/onenovalab/backups/deployment | tail -1) && sha256sum -c SHA256SUMS
```

**失败停止条件**：磁盘不足、缺 compose、私钥自检命中 → **一律停止**，没有备份就不允许继续。

**改服务器**：是（仅新增 backups/ 目录） · **需人工**：否 · **回滚**：删除备份目录即可

---

## 阶段 6 · 生成生产 env 文件 🔒 👤

变量清单见 [production-env-vars.md](./production-env-vars.md)。

```bash
sudo mkdir -p /opt/onenovalab/env && sudo chmod 700 /opt/onenovalab/env
```

按清单创建 `api.env`、`portal-web.env`、`postgres.env`、`.env`，然后：

```bash
sudo chmod 600 /opt/onenovalab/env/*.env && grep -rn 'CHANGE_ME\|TBD' /opt/onenovalab/env/ && echo "存在占位符，必须替换" || echo "无占位符"
```

**预期**：四个文件权限 600；**无任何 `CHANGE_ME` / `TBD` 残留**。

**失败停止条件**：残留占位符 → 停止。特别注意 `COOKIE_SECURE=true`（生产已启用 HTTPS）与 `TRUSTED_PROXY_NETWORKS` 需与实际 Docker 网段一致。

**改服务器**：是 · **需人工**：**是（全部密钥由你生成并注入，我不接触真实值）**

**回滚**：`rm -rf /opt/onenovalab/env`

---

## 阶段 7 · 启动 PostgreSQL 🔒

先放置新的 `docker-compose.yml`（**此时 Nginx 配置尚未改动，线上不受影响**）：

```bash
cd /opt/onenovalab && docker compose up -d postgres && sleep 20 && docker compose ps postgres
```

**预期**：`postgres` 状态 `Up (healthy)`；`https://onenovalab.com` **仍显示原静态首页**。

**验证**

```bash
docker compose exec -T postgres pg_isready -U onenova -d onenovalab && curl -sI https://onenovalab.com | head -1
```

**失败停止条件**：healthcheck 不过 → 看 `docker compose logs postgres`；线上首页有任何变化 → 立即停止排查。

**改服务器**：**是（新增运行容器）** · **需人工**：否

**回滚**：`docker compose stop postgres && docker compose rm -f postgres`

---

## 阶段 8 · 执行数据库迁移 🔒

```bash
cd /opt/onenovalab && docker compose run --rm --no-deps --entrypoint /app/migrate api
```

**预期**：输出 `Applying migration ...` 与 `Done.`；重跑显示 `No migrations were applied.`（幂等）。

**失败停止条件**：迁移报错 → 停止。首次部署库为空风险低，但**迁移可能已部分应用**，需检查数据库状态后再决定。

**改服务器**：**是（写入数据库）** · **需人工**：否

**回滚**：首次部署可直接 `docker compose down postgres && sudo rm -rf /opt/onenovalab/data/postgres`（**仅限首次、库中无真实数据时**）

---

## 阶段 9 · 启动 API 🔒

```bash
cd /opt/onenovalab && docker compose up -d api && sleep 30 && docker compose ps api
```

**验证**

```bash
docker compose exec -T api wget -qO- http://127.0.0.1:8080/api/health && docker compose exec -T api wget -qO- http://127.0.0.1:8080/api/health/ready
```

**预期**：`{"status":"healthy"}`；ready 含 `"postgres":"healthy"`。

**失败停止条件**：ready 不过 → 查连接串与 `TRUSTED_PROXY_NETWORKS`。**线上仍未受影响。**

**改服务器**：是 · **需人工**：否 · **回滚**：`docker compose stop api && docker compose rm -f api`

---

## 阶段 10 · 启动 portal-web 🔒

```bash
cd /opt/onenovalab && docker compose up -d portal-web && sleep 30 && docker compose ps portal-web
```

**验证**

```bash
docker compose exec -T portal-web wget -qO- http://127.0.0.1:3000/internal/health
```

**失败停止条件**：容器反复重启 → 查内存（`docker stats`），可能触发 OOM，回到阶段 1 评估 Swap。

**改服务器**：是 · **需人工**：否 · **回滚**：`docker compose stop portal-web && docker compose rm -f portal-web`

---

## 阶段 11 · 容器内与回环健康检查 👁

```bash
cd /opt/onenovalab && docker compose ps && docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}' && free -m
```

```bash
docker compose exec -T portal-web wget -qO- http://api:8080/api/health && docker compose exec -T api wget -qO- http://127.0.0.1:8080/api/health/ready
```

**预期**：四容器（含 nginx）健康；容器间链路通；**内存余量 > 200 MiB**；无容器 `MemPerc` > 80%。

**失败停止条件**：内存吃紧或有容器接近限额 → 停止，先解决内存再切 Nginx。

**改服务器**：否 · **需人工**：否

---

## 阶段 12 · 校验 Nginx 配置（**尚未生效**）🔒

放置新的 `nginx/conf.d/default.conf` 与 `proxy-headers.inc`，**先只做语法校验**：

```bash
cd /opt/onenovalab && docker compose exec -T nginx nginx -t
```

**预期**：`syntax is ok` + `test is successful`。

**失败停止条件**：**校验不过绝不 reload。** 此时旧配置仍在服务，恢复方式：从阶段 5 备份还原 `nginx/` 后重新校验。

**改服务器**：是（写入配置文件，但**未生效**） · **需人工**：否

**回滚**

```bash
cp -a /opt/onenovalab/backups/deployment/<时间戳>/nginx/conf.d/default.conf /opt/onenovalab/nginx/conf.d/default.conf
```

---

## 阶段 13 · 切换 Nginx（**唯一影响线上的一步**）🔒 👤

```bash
cd /opt/onenovalab && docker compose exec -T nginx nginx -s reload
```

**用 `reload` 而非 `restart`**：不断开现有连接；配置有问题时旧 worker 继续服务。

**预期**：无输出即成功；`https://onenovalab.com` 从静态页切为 Next.js 首页。

**失败停止条件**：reload 报错或首页异常 → **立即执行阶段 15 的回滚**，不要在线上调试。

**改服务器**：**是，且这是第一次真正影响外部访问** · **需人工**：**是（需要你明确授权）**

---

## 阶段 14 · 外网 HTTPS 验收 👁 👤

```bash
curl -sI https://onenovalab.com | head -3 && curl -s https://onenovalab.com/api/health && curl -sI https://onenovalab.com/internal/health | head -1 && curl -sI https://www.onenovalab.com | head -1 && curl -sI http://onenovalab.com | head -1
```

**逐项预期**

| 检查 | 期望 |
|---|---|
| `/` | 200，Next.js 首页 |
| `/api/health` | `{"status":"healthy"}` |
| `/api/health/ready` | 含 `"postgres":"healthy"` |
| **`/internal/health`** | **404**（内部端点对外不可达） |
| `/admin` 未登录 | 307 → `/account/login` |
| `www.` | 301 |
| `http://` | 301 → https |
| 证书 | 浏览器无警告，到期 2026-10-23 |
| **`docker compose logs api` 中的客户端 IP** | **真实公网 IP，不是 `172.x`**（Forwarded Headers 生效，ADR-0009） |

**失败停止条件**：任一项不符且 10 分钟内无法定位 → 回滚。

**改服务器**：否 · **需人工**：**是（最终验收由你确认）**

---

## 阶段 15 · 观察与回滚窗口 👁 👤

**观察 30 分钟**，期间每 5 分钟：

```bash
cd /opt/onenovalab && docker compose ps && docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}' && free -m && docker compose logs --tail 30 api portal-web | grep -iE 'error|exception|fatal' || echo "无错误日志"
```

**回滚触发条件**（任一即回滚）：容器反复重启；内存余量 < 100 MiB 或出现 OOM；首页/API 间歇 5xx；证书异常。

**回滚（演练）**

```bash
cd /opt/onenovalab && bash scripts/rollback-deployment.sh --dry-run
```

**回滚（执行）** 👤

```bash
cd /opt/onenovalab && bash scripts/rollback-deployment.sh
```

回滚会先把当前状态备份到 `pre-rollback/`（回滚本身可逆），校验备份 SHA256，恢复 compose 与 nginx，`nginx -t` 不过则中止，最后 reload。

**回滚后确认**：`https://onenovalab.com` 恢复原静态首页，证书仍有效。

---

## 回滚点总览

| 阶段 | 回滚方式 | 影响线上？ |
|---|---|---|
| 0 | 无需 | 否 |
| 1 | `swapoff` + 清 fstab | 否 |
| 2 | `docker logout` | 否 |
| 3 | `docker rmi` | 否 |
| 4 | 无需 | 否 |
| 5 | 删备份目录 | 否 |
| 6 | `rm -rf env/` | 否 |
| 7–10 | `docker compose stop/rm <服务>` | 否 |
| 11 | 无需 | 否 |
| 12 | 从备份还原 nginx 配置（**未 reload 故未生效**） | 否 |
| **13** | **`rollback-deployment.sh`** | **是** |
| 14–15 | 同上 | 是 |

**阶段 0–12 全部不影响外部访问。**

阶段 13 的 `nginx -s reload` 是**首次影响公网流量的关键切换点，但不是不可逆点** —— 阶段 5 已备份旧配置且经 SHA256 校验，`rollback-deployment.sh` 可恢复旧配置并再次 reload，实测 dry-run 与篡改检测均有效。

全流程**没有真正的不可逆点**。唯一需要额外谨慎的是阶段 8 的数据库迁移：迁移失败可能留下部分已应用的 schema，此时回退应用版本会造成代码与 schema 不匹配。首次部署库为空故风险低，但正式运行后必须在迁移前做数据库备份。

---

## 需要你亲自完成的操作

| # | 操作 | 阶段 | 原因 |
|---|---|---|---|
| 1 | **输入 ACR 密码** | 2 | 凭据只能由你输入，我不接触 |
| 2 | **决定是否创建 Swap 并执行** | 1 | 需 sudo，且是你的资源决策 |
| 3 | **生成并注入全部生产 Secret** | 6 | 数据库口令、JWT 密钥、OSS AccessKey —— 我只给变量名与生成方法，不接触真实值 |
| 4 | **授权 Nginx 切换** | 13 | 唯一影响线上的动作 |
| 5 | **最终外网验收** | 14 | 需要人工判断页面与证书 |
| 6 | **回滚授权** | 15 | 回滚是重大操作，需你决定 |

其余阶段可在你监督下按脚本执行。

---

## 绝对禁止

| 禁止 | 原因 |
|---|---|
| 在生产服务器 `docker build` | 1.6 GiB 内存必然 OOM 并拖垮线上（ADR-0003） |
| 跳过阶段 5 备份 | 无回滚基点 |
| `nginx -t` 未过就 reload | 直接打挂线上 |
| 用 `restart` 代替 `reload` 切换 Nginx | 断开现有连接 |
| 删除或覆盖 `/etc/letsencrypt` 下的证书 | 当前证书无自动续期兜底 |
| 删除 ACME TXT 记录 | 自动续期方案验证前保持 `pending-cleanup` |
| 给 PostgreSQL 映射宿主端口 | 数据库不得对公网开放 |
| 用 `latest` 作为生产版本 | `deploy.sh` 会拒绝 |
| 验收未过就离开 | 线上是真实服务状态 |
