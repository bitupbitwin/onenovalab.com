# 基础镜像镜像化到 ACR

> 背景与决策见 [ADR-0011](../adr/0011-mirror-base-images-to-acr.md)。
> 触发原因：服务器 Docker 的阿里云 Docker Hub 加速器**无法解析 digest 引用**，`@sha256:` 拉取返回 500。

---

## 0. 一句话说明

把 `postgres` 与 `nginx` 从 Docker Hub **复制**（不是重建）到 ACR 的 `onenovalab` 命名空间，服务器改为从 ACR 拉取。

**digest 会变，这是正常的。** Docker Hub 上是多架构索引（各 16 个子清单），复制到 ACR 后只保留 `linux/amd64` 单平台 manifest。层内容逐字节一致，只是 manifest 结构不同。

**必须用推送后实际返回的 digest**，不能沿用 Docker Hub 的值 —— 那个 digest 在 ACR 上根本不存在。

---

## 1. 阿里云 ACR 控制台操作（产品负责人）

**路径**：控制台 → 容器镜像服务 ACR → 实例列表 → 选个人版实例 → **仓库管理 → 镜像仓库 → 创建镜像仓库**

创建**两个**仓库：

| 字段 | 仓库一 | 仓库二 |
|---|---|---|
| 命名空间 | `onenovalab` | `onenovalab` |
| 仓库名称 | **`postgres`** | **`nginx`** |
| 仓库类型 | **私有** | **私有** |
| 摘要 | PostgreSQL base image mirror | Nginx base image mirror |
| 代码源 | **本地仓库**（不绑定 Git） | **本地仓库** |

> 「代码源」务必选**本地仓库 / 不绑定**，否则 ACR 会尝试自动构建，而我们只是搬运既有镜像。

创建后确认列表中出现 `onenovalab/postgres` 与 `onenovalab/nginx`，权限均为**私有**。

---

## 2. Windows PowerShell 操作（开发机）

### 2.1 确认已登录 ACR

```powershell
docker login crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com
```

若此前已登录且凭据未过期，会直接提示 `Login Succeeded`。

### 2.2 拉取源镜像并确认平台

```powershell
docker pull --platform linux/amd64 postgres:17.10-alpine@sha256:742f40ea20b9ff2ff31db5458d127452988a2164df9e17441e191f3b72252193; docker pull --platform linux/amd64 nginx:1.31.3@sha256:5a88c9c45479443d7be2eadc894b4ed0a9801bae03d97a5760ae13b5c2005942
```

```powershell
docker image inspect postgres:17.10-alpine --format '{{.Architecture}}/{{.Os}}'; docker image inspect nginx:1.31.3 --format '{{.Architecture}}/{{.Os}}'
```

**预期**：两者均为 `amd64/linux`。**不是 amd64 就停止** —— 服务器是 amd64，架构不符会导致容器起不来。

### 2.3 打 ACR 标签

```powershell
$REG="crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab"; docker tag postgres:17.10-alpine "$REG/postgres:17.10-alpine"; docker tag nginx:1.31.3 "$REG/nginx:1.31.3"; docker images --format '{{.Repository}}:{{.Tag}}  {{.ID}}  {{.Size}}' | Select-String 'onenovalab/postgres|onenovalab/nginx'
```

**预期**：两个新标签的 **Image ID 与源镜像相同** —— 证明只是加了标签，没有任何重建。

### 2.4 推送

```powershell
docker push "$REG/postgres:17.10-alpine"
```

```powershell
docker push "$REG/nginx:1.31.3"
```

**预期**：全部层 `Pushed`，末行给出 `digest: sha256:…`。若遇 `TLS handshake timeout`，重试即可（ACR 有已知间歇性抖动）。

### 2.5 采集 ACR 实际 digest（**这是要填进 `.env` 的值**）

```powershell
$REG="crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab"; foreach ($r in @('postgres:17.10-alpine','nginx:1.31.3')) { $d=$null; for ($i=1; $i -le 5; $i++) { $x = docker buildx imagetools inspect "$REG/$r" --format '{{.Manifest.Digest}}' 2>&1; if ($LASTEXITCODE -eq 0 -and "$x" -match '^sha256:') { $d="$x".Trim(); break }; Start-Sleep -Seconds 5 }; "{0,-26} {1}" -f $r, $d }
```

**把这两行输出记下来**，它们就是 `NGINX_DIGEST` 与 `POSTGRES_DIGEST` 的值。

### 2.6 校验 ACR 上的内容确实是预期版本

```powershell
$REG="crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab"; docker run --rm "$REG/postgres:17.10-alpine" postgres --version; docker run --rm "$REG/nginx:1.31.3" nginx -v
```

**预期**：`postgres (PostgreSQL) 17.10`、`nginx version: nginx/1.31.3`。

---

## 2.7 实测结果（2026-07-26 已完成）

| 项 | postgres | nginx |
|---|---|---|
| ACR 仓库 | `onenovalab/postgres:17.10-alpine` | `onenovalab/nginx:1.31.3` |
| **ACR digest** | **`sha256:af194ccf3e2d7fe367012c7b88ce8b816c5c889b18a5b316799a1f0d7eac746a`** | **`sha256:db4f612f385437d11eb26620a4f1d7efb3ff44e1296a3c21540b30454e6e2bf3`** |
| Docker Hub 源 digest（索引） | `sha256:742f40ea…` | `sha256:5a88c9c4…` |
| 平台 | `amd64/linux` | `amd64/linux` |
| 版本自报 | `postgres (PostgreSQL) 17.10` | `nginx version: nginx/1.31.3` |
| 大小 | 424 MB | 241 MB |
| 推送耗时 | 42s，零重试 | 24s，零重试 |

**零重建已验证**：打标签后本地 Image ID 与源镜像完全相同；推送后从 ACR 按 digest 重新拉取，`RootFS.Layers` 与 config 与 Docker Hub 源镜像**逐字节一致**。

**digest 变化符合预期**：Docker 推送时明确输出了转换关系

```
postgres  sha256:742f40ea… -> sha256:af194ccf…
nginx     sha256:5a88c9c4… -> sha256:db4f612f…
```

且与事前从多架构索引中读出的 `linux/amd64` 子清单 digest **完全吻合**。ACR 上的 mediaType 为 `application/vnd.oci.image.manifest.v1+json`（单平台 manifest），而非源端的 `oci.image.index.v1+json`（16 个子清单）—— 这正是 digest 改变的原因，内容本身未变。

---

## 3. 把 digest 写入服务器 `.env`

**由产品负责人在服务器执行**，把上一步采集到的两个值替换进去：

```bash
sudo sed -i 's|^NGINX_DIGEST=.*|NGINX_DIGEST=<粘贴 nginx 的 digest>|' /opt/onenovalab/.env && sudo sed -i 's|^POSTGRES_DIGEST=.*|POSTGRES_DIGEST=<粘贴 postgres 的 digest>|' /opt/onenovalab/.env
```

若 `.env` 中尚无这些行（阶段 6 创建时还没有本方案），改为追加：

```bash
sudo sh -c 'cat >> /opt/onenovalab/.env <<EOF
ACR_NGINX_REPOSITORY=nginx
ACR_POSTGRES_REPOSITORY=postgres
NGINX_VERSION=1.31.3
POSTGRES_VERSION=17.10-alpine
NGINX_DIGEST=<粘贴>
POSTGRES_DIGEST=<粘贴>
EOF' && sudo chmod 600 /opt/onenovalab/.env
```

**验证**：

```bash
cd /opt/onenovalab && grep -E '^(ACR_NGINX_REPOSITORY|ACR_POSTGRES_REPOSITORY|NGINX_VERSION|POSTGRES_VERSION|NGINX_DIGEST|POSTGRES_DIGEST)=' .env && grep -c 'CHANGE_ME' .env
```

**预期**：六个变量齐全；`CHANGE_ME` 计数为 `0`。

---

## 4. 服务器端验证拉取（这是本方案要解决的核心问题）

```bash
cd /opt/onenovalab && docker compose config | grep -E '^\s+image:'
```

**预期**：四个镜像全部是 ACR 地址且带 digest。

```bash
docker pull $(cd /opt/onenovalab && docker compose config | grep -E 'image:.*onenovalab/postgres' | awk '{print $2}')
```

```bash
docker pull $(cd /opt/onenovalab && docker compose config | grep -E 'image:.*onenovalab/nginx' | awk '{print $2}')
```

**预期**：两者均拉取成功，**不再出现 `mirror.aliyuncs.com` 相关的 500 错误**。

> ACR 地址不经 Docker Hub 加速器，因此绕开了加速器无法解析 digest 的限制。**未改动任何 Docker daemon 配置，未重启 daemon，线上 nginx 不受影响。**

**确认线上未受影响**：

```bash
docker ps --format '{{.Names}}\t{{.Status}}' && curl -sI https://onenovalab.com | head -1
```

---

## 5. 后续维护

| 事项 | 说明 |
|---|---|
| 上游安全更新 | **不会自动流入**。需重新执行第 2 节把新版本镜像化，并更新 `.env` 中的 digest |
| ACR 存储配额 | 个人版配额有限，两个基础镜像约 240 MB + 424 MB。建议在控制台配置自动清理，保留最近 2–3 个版本 |
| 升级流程 | 与应用镜像一致：先本地验证 → 镜像化到 ACR → 更新 `.env` digest → 走部署流程 |
| ACR 单点 | ACR 不可用时无法拉取任何镜像。镜像一旦拉到服务器本地就会缓存，仅影响首次部署与升级 |
