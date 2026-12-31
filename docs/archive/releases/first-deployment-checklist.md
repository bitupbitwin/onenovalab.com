> 历史归档 · 仅供追溯。现行指引见[文档索引](../../README.md)。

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
| **应用镜像**源提交 | **`03db37584c7edc2081bef8db8f0b0083d4d13839`**（短 `03db375`） |
| **部署文件**源提交 | 打包时的 HEAD（**与镜像提交不同**，见阶段 5.5） |
| 不可变依据 | **优先用 `git-03db375` 或下方 digest**，而非语义版本标签 |
| portal-web digest | **`sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929`** |
| api digest | **`sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2`** |
| Swap | **创建 2 GiB，`swappiness=10`**（已决定） |
| `0.1.0-ci-test` | **不作为生产版本**，仅为发布链路验证产物 |
| 基础镜像 | **nginx 1.31.3 / postgres 17.10-alpine，经 ACR 分发**（ADR-0011），digest 见服务器 `.env` |

**为什么优先用 `git-<sha>` 或 digest 而非 `0.1.1`**：语义版本是给人读的，而 `git-<sha>` 直接对应唯一提交，digest 直接对应唯一镜像内容。三者指向同一产物，但排障与审计时后两者不会有歧义。`0.1.1` 已受纯语义版本防覆盖保护，任何情况下都无法被覆盖。

> ⚠ **镜像提交与部署文件提交是两回事。** 镜像在 `03db375` 构建后即冻结；compose / nginx / scripts 在后续提交中持续被修改。打包时必须分别记录 —— 见阶段 5.5 的 `MANIFEST.txt`。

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
| 5.5 部署包传输 | `/tmp/onenovalab-deployment-d611588`，SHA256 全部通过；MANIFEST 记录 APP=`03db375` / DEPLOYMENT=`d611588`；无敏感文件；`/opt/onenovalab` 未变化 |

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

## ⚠ 阶段 6–12 全程适用的一条硬约束（含 6.5 / 11.5）

替换 `/opt/onenovalab/docker-compose.yml` 后，nginx 服务的**定义**就变了（镜像由 `nginx:latest` 改为钉死 digest，新增 `shared/` 只读挂载、内存限额、`depends_on`）。

因此在阶段 6–12 期间：

```bash
docker compose up -d              # ❌ 绝对禁止：会连同 nginx 一起重建，提前影响公网
docker compose up -d postgres     # ✅ 只动指定服务
```

**必须始终显式指定服务名。** 一次误敲 bare `up -d` 就会把流量切换提前到毫无准备的时刻。

> 项目名 `onenovalab` 与服务器目录名一致，Compose 能认出现有的 nginx 容器 —— 这既是好事（阶段 13 可正常接管），也是风险（bare `up -d` 会重建它）。

---

## ⚠ 旧 / 新 Nginx 镜像是两个完全不同的镜像

| | 服务器运行中 | 计划部署 |
|---|---|---|
| 引用 | `nginx:latest` | `nginx:1.31.3` |
| digest | `sha256:0d17b565c37bcbd895e9d92315a05c1c3c9a29f762b011a10c54a66cd53c9b31` | `sha256:5a88c9c45479443d7be2eadc894b4ed0a9801bae03d97a5760ae13b5c2005942` |
| 构建时间 | **约 4 年前** | 当前 |

**不是同一 manifest。** `latest` 是移动标签，服务器那份是 4 年前拉取的，早已与今天的 `latest` 分道扬镳。

> 早先本文曾称「重建容器不会真的换镜像」——**该判断错误**，源于拿本地新拉的 `nginx:latest` 推断服务器状态。已更正。**任何关于服务器的结论都必须来自服务器实测。**

### 由此产生的两个硬约束

**1. 旧容器大概率无法通过 `nginx -t`。**
新配置使用 `http2 on;`（独立指令，nginx **1.25.1**/2023-06 引入）。4 年前的镜像约为 1.21.x，会报 `unknown directive "http2"`。这是 fail-safe——在任何 reload 之前拦住。

**2. 新配置依赖旧容器没有的挂载。**

| 路径 | 旧容器 | 说明 |
|---|---|---|
| `/etc/nginx/conf.d/proxy-headers.inc` | ✅ 已挂载 `conf.d` | 放入即可 |
| `/usr/share/nginx/html/maintenance.html` | ✅ 已挂载 `html` | 放入即可 |
| `/etc/letsencrypt/live/...` | ✅ 已只读挂载 | 正常 |
| **`/srv/downloads`**（`alias`） | ❌ **没有** | `nginx -t` **不校验 alias 路径存在性**，能通过；真实请求会 404 |

`/internal-downloads/` 是 `internal;`，只能由 API 的 `X-Accel-Redirect` 触发，而 0.1.1 无下载功能，实际不会被命中。但这是「`nginx -t` 通过 ≠ 运行时正确」的真实例证。

**结论：阶段 13 采用方案 B（重建容器）。** 详见阶段 13。

---

## ⚠ 0.1.1 没有管理员账号

`ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` 在代码中**不存在读取**（已 grep 全部 `configuration[...]` 核对）。设置它们不会创建任何账号。

**`/admin` 无法登录属预期行为**，管理员认证属 M2 范围（ADR-0004）。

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

**决策见** [server-memory-and-swap.md](../../runbook/server-memory-and-swap.md)。**建议创建 2 GiB。**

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

## 阶段 5.5 · 安全传输部署文件 🔒 👤

服务器上**没有**仓库副本、`deployment/` 或 `scripts/`。用 `scp` 只传所需文件，**不在服务器 clone 私有仓库**，也不引入 GitHub Token。

### ⚠ 两个来源提交不同，必须分别记录

| 内容 | 来源提交 |
|---|---|
| **应用镜像**（portal-web / api 0.1.1） | **`03db375`** |
| **部署文件**（compose / nginx / scripts） | **打包时的 HEAD**，当前为 `a16722c` 或更新 |

镜像在 `03db375` 构建后就冻结了；而 compose、nginx 配置、部署脚本在后续提交中**持续被修改**。因此：

- 目录名用 **部署提交** 而非镜像提交：`/tmp/onenovalab-deployment-<部署短SHA>`
- 校验对象是**本地当前 HEAD** 的部署文件，不是 `03db375` 的
- 两个提交都写进 `MANIFEST.txt`，避免日后无法溯源

> **目录名与 manifest 由脚本从当前 HEAD 动态推导，不写死。** 任何一次文档提交都会让 HEAD 前移，写死的 SHA 会立刻失效——这个坑已经踩过一次。

### 本地（Windows PowerShell，仓库 `I:\onenovalab.com`）

**1) 确认工作区 clean 并锁定部署提交**

```powershell
cd I:\onenovalab.com; if (git status --porcelain) { "!! 工作区有未提交变更，先提交或还原后再打包"; } else { $DEP = (git rev-parse --short HEAD); $S = "$env:TEMP\onenovalab-deployment-$DEP"; "部署提交: $DEP"; "打包目录: $S" }
```

**2) 准备目录**

```powershell
Remove-Item $S -Recurse -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force -Path "$S\deployment\compose","$S\deployment\nginx\conf.d","$S\deployment\nginx\html","$S\deployment\scripts","$S\scripts\ci" | Out-Null; "已创建 $S"
```

**3) 只复制所需文件**

```powershell
Copy-Item deployment\compose\docker-compose.prod.yml "$S\deployment\compose\"; Copy-Item deployment\nginx\conf.d\onenovalab.com.conf,deployment\nginx\conf.d\proxy-headers.inc "$S\deployment\nginx\conf.d\"; Copy-Item deployment\nginx\html\maintenance.html "$S\deployment\nginx\html\"; Copy-Item deployment\scripts\*.sh "$S\deployment\scripts\"; Copy-Item scripts\ci\lib.sh "$S\scripts\ci\"; Get-ChildItem $S -Recurse -File | Select-Object -ExpandProperty FullName
```

> `scripts/ci/lib.sh` 必需：`deploy.sh` 依赖它做网络重试，缺失时会拒绝运行。

**4) 生成 MANIFEST.txt（记录两个来源提交，不含任何 Secret）**

```powershell
$m = @("# OneNova Lab deployment package","PACKAGED_AT_UTC=$((Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'))","APP_VERSION=0.1.1","APP_IMAGE_SOURCE_COMMIT=03db375","DEPLOYMENT_SOURCE_COMMIT=$DEP","WEB_IMAGE_DIGEST=sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929","API_IMAGE_DIGEST=sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2","NGINX_VERSION=1.31.3","POSTGRES_VERSION=17.10-alpine","# 基础镜像经 ACR 分发（ADR-0011），digest 见服务器 /opt/onenovalab/.env"); [IO.File]::WriteAllText("$S\MANIFEST.txt", ($m -join "`n") + "`n"); Get-Content "$S\MANIFEST.txt"
```

**5) 敏感文件自检（三项必须均为「OK」）**

```powershell
cd $S; $bad = Get-ChildItem -Recurse -File | Where-Object { $_.Name -match '\.(env|pem|key|pfx|p12)$' -or $_.Name -in '.npmrc','.netrc' }; if ($bad) { "!! 敏感文件:"; $bad.FullName } else { "无敏感文件 OK" }; $sec = Get-ChildItem -Recurse -File | Where-Object { $_.FullName -notmatch '\\(scripts|ci)\\' } | Select-String -Pattern 'BEGIN .*PRIVATE KEY|ghp_[A-Za-z0-9]{20}|LTAI[A-Za-z0-9]{12}|ACR_PASSWORD=|POSTGRES_PASSWORD=[^C]'; if ($sec) { "!! 疑似凭据:"; $sec } else { "无凭据内容 OK" }; if (Select-String -Path "$S\MANIFEST.txt" -Pattern 'PASSWORD|SECRET|ACCESS_KEY' -Quiet) { "!! MANIFEST 含敏感字段" } else { "MANIFEST 无 Secret OK" }
```

**6) 生成 SHA256SUMS（含 MANIFEST.txt；LF 换行，Linux 可直接校验）**

```powershell
cd $S; $lines = Get-ChildItem -Recurse -File | Where-Object { $_.Name -ne 'SHA256SUMS' } | ForEach-Object { $rel = $_.FullName.Substring($S.Length+1) -replace '\\','/'; "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower())  ./$rel" } | Sort-Object; [IO.File]::WriteAllText("$S\SHA256SUMS", ($lines -join "`n") + "`n"); Get-Content "$S\SHA256SUMS"
```

**7) 上传**（`<SERVER>` 换成服务器地址，SSH 密钥认证）

```powershell
scp -r $S root@<SERVER>:/tmp/
```

**8) 记下目录名供服务器端使用**

```powershell
"服务器端目录: /tmp/onenovalab-deployment-$DEP"
```

### 服务器端验证

> 以下命令中的 `<DEP>` 替换为上一步输出的部署短 SHA。可先执行 `export PKG=/tmp/onenovalab-deployment-<DEP>` 简化。

**9) 完整性校验与来源确认**

```bash
export PKG=/tmp/onenovalab-deployment-<DEP> && cd "$PKG" && cat MANIFEST.txt && echo "--- 校验 ---" && sha256sum -c SHA256SUMS && echo "--- 清单 ---" && find . -type f | sort
```

**10) 敏感文件复检**

```bash
cd "$PKG" && { find . -type f \( -name '*.env' -o -name '*.pem' -o -name '*.key' -o -name '*.pfx' \) | grep . && echo "!! 敏感文件"; } || echo "无敏感文件 OK"; grep -rl --exclude-dir=scripts --exclude-dir=ci -- "BEGIN .*PRIVATE KEY" . 2>/dev/null && echo "!! 私钥" || echo "无私钥 OK"
```

> ⚠ **必须排除 `scripts/` 与 `ci/`**：`backup-deployment.sh` 自身就包含私钥检测正则 `-----BEGIN .*PRIVATE KEY-----`，不排除会被自己的检查命中。这与 `guardrails.sh` 中备案表述的自指问题是同一类 —— **规范/检测代码必然包含它所检测的模式**。
>
> 真正需要扫的是配置与数据文件，脚本源码本身单独审阅。

**11) 与本地仓库比对**（把输出贴回，用**本地当前 HEAD** 而非 `03db375` 核对）

```bash
cd "$PKG" && sha256sum deployment/compose/docker-compose.prod.yml deployment/nginx/conf.d/onenovalab.com.conf deployment/nginx/conf.d/proxy-headers.inc
```

**12) 确认未触碰生产目录**

```bash
ls -la /opt/onenovalab/ && ls -la /opt/onenovalab/nginx/conf.d/ && curl -sI https://onenovalab.com | head -1
```

**预期**：MANIFEST 两个来源提交清晰可读；SHA256 全部通过；无敏感文件；`/opt/onenovalab` 与阶段 0 完全一致；网站仍 200。

**停止条件**：校验失败、发现敏感文件、`/opt/onenovalab` 有任何变化。

**回滚**：`rm -rf "$PKG"`

**改服务器**：仅 `/tmp` · **需人工**：**是**（scp 与 SSH 凭据） · **影响公网**：**否**

---

## 阶段 6 · 生成生产 env 文件 🔒 👤

完整变量清单见 [production-env-vars.md](../../runbook/production-env-vars.md)。**只设置代码确实读取的变量**（该文 §5.1 有 grep 核对过的完整列表）。

**1) 生成密钥**（`POSTGRES_PASSWORD` **必须用 hex**，原因见 env 文档 §2）

```bash
echo "POSTGRES_PASSWORD: $(openssl rand -hex 32)" && echo "JWT_SIGNING_KEY:   $(openssl rand -base64 64 | tr -d '\n')" && echo "REVALIDATE_SECRET: $(openssl rand -hex 32)"
```

**2) 目录与数据卷属主**（api 以 uid 10001 运行；Docker 自动创建的目录归 root，api 将无法写入）

```bash
sudo mkdir -p /opt/onenovalab/env && sudo chmod 700 /opt/onenovalab/env && sudo mkdir -p /opt/onenovalab/shared/downloads /opt/onenovalab/shared/uploads /opt/onenovalab/shared/logs/api /opt/onenovalab/data/postgres && sudo chown -R 10001:10001 /opt/onenovalab/shared && sudo chmod 755 /opt/onenovalab/shared
```

**3) 写四个文件**：`env/postgres.env`、`env/api.env`、`env/portal-web.env`、`.env`（**`.env` 在项目根，不在 `env/`**）。

`.env` 的镜像变量（四个 digest 全部钉死）：

```bash
ACR_REGISTRY=crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com
ACR_NAMESPACE=onenovalab
ACR_PORTAL_REPOSITORY=portal-web
ACR_API_REPOSITORY=api
WEB_VERSION=0.1.1
API_VERSION=0.1.1
WEB_DIGEST=sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929
API_DIGEST=sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2
```

`DATABASE_URL` 格式（主机名用**服务名** `postgres`）：

```
DATABASE_URL=postgres://onenova:<hex密码>@postgres:5432/onenovalab
```

**4) 收权限**

```bash
sudo chmod 600 /opt/onenovalab/env/*.env /opt/onenovalab/.env && ls -la /opt/onenovalab/env/ /opt/onenovalab/.env
```

**5) 三项校验（必须全部通过）**

```bash
grep -rn 'CHANGE_ME\|TBD\|your-' /opt/onenovalab/env/ /opt/onenovalab/.env && echo "!! 存在占位符" || echo "无占位符 OK"
```

```bash
grep -h '^REVALIDATE_SECRET=' /opt/onenovalab/env/api.env /opt/onenovalab/env/portal-web.env | sort -u | wc -l
```

```bash
grep '^DATABASE_URL=' /opt/onenovalab/env/api.env | grep -qE '^DATABASE_URL=postgres://[^:@/]+:[A-Za-z0-9._~%-]+@[^/]+/[A-Za-z0-9_]+$' && echo "URL 格式与密码字符集安全 OK" || echo "!! DATABASE_URL 含特殊字符或格式不符，会导致解析失败"
```

**预期**：文件权限 600、目录 700；无占位符；第二条输出 **`1`**；第三条输出 **OK**。

**失败停止条件**：任一校验不通过。特别注意 `COOKIE_SECURE=true`（生产已启用 HTTPS）、`TRUSTED_PROXY_NETWORKS` 与实际 Docker 网段一致（ADR-0009）。

> **不要设置** `ADMIN_SEED_*`、`STORAGE_LOCAL_UPLOADS_ROOT`、`RATE_LIMIT_*`、`STORAGE_MAX_UPLOAD_MB` —— 0.1.1 代码不读取它们，只会造成「已配置」的错觉。

**改服务器**：是 · **需人工**：**是（全部密钥由你生成并注入，我不接触真实值）**

**回滚**：`sudo rm -rf /opt/onenovalab/env /opt/onenovalab/.env`

**影响公网**：**否**

---

## 阶段 6.5 · 放置新 Compose（不启动任何服务）🔒

```bash
sudo cp /opt/onenovalab/docker-compose.yml /opt/onenovalab/docker-compose.yml.pre-deploy && sudo cp "$PKG/deployment/compose/docker-compose.prod.yml" /opt/onenovalab/docker-compose.yml
```

**只读验证解析结果**：

```bash
cd /opt/onenovalab && docker compose config --quiet && echo "语法有效 OK" && docker compose config | grep -E '^\s+image:'
```

```bash
cd /opt/onenovalab && echo "带 digest 数量（应为 4）: $(docker compose config | grep -cE 'image:.*@sha256:[0-9a-f]{64}')" && docker compose config | grep -nE '(^|[^$])\$\{' && echo "!! 存在未展开变量" || echo "无未展开变量 OK"
```

**预期**：四行 image **全部来自 ACR 且带 `@sha256:`**；带 digest 数量为 `4`；无未展开变量。

> ⚠ 检查未展开变量的正则必须排除 `$${`。postgres 的 healthcheck 写的是 `pg_isready -U $${POSTGRES_USER}` —— `$$` 是**有意转义**，让变量在容器内由 shell 展开，而不是被 Compose 提前替换。`docker compose config` 为往返安全会原样回显 `$${...}`，用 `grep '\${'` 会把它误判为未展开变量。

**失败停止条件**：`config` 报错、digest 数不足 4、存在真正未展开的变量、任一镜像不是 ACR 地址。

**回滚**：`sudo cp /opt/onenovalab/docker-compose.yml.pre-deploy /opt/onenovalab/docker-compose.yml`

**影响公网**：**否**（仅改文件，未 `up`）

> 从这一刻起到阶段 13，**绝不能敲 bare `docker compose up -d`**。

---

## 阶段 6.9 · 基础镜像镜像化到 ACR 🔒 👤

> **2026-07-26 新增。** 阶段 7 首次执行时连续失败 4 次：
> ```
> failed to resolve reference "docker.io/library/postgres@sha256:742f40ea…"
> HEAD https://…mirror.aliyuncs.com/… : 500 Internal Server Error
> ```
> 根因：服务器 Docker 的阿里云 Docker Hub 加速器**无法解析 digest 引用**。
> 这不是配置错误，是加速器的固有限制（它是拉取代理，对按 digest 寻址的 manifest 支持不完整）。

**完整步骤见 [mirror-base-images-to-acr.md](../../runbook/mirror-base-images-to-acr.md)。** 概要：

1. ACR 控制台创建两个私有仓库：`onenovalab/postgres`、`onenovalab/nginx`
2. 开发机 `docker tag` + `docker push`（**只搬运既有层，不重建**）
3. 采集 ACR 返回的实际 digest —— **与 Docker Hub 的不同**（多架构索引 → 单平台 manifest）
4. 写入服务器 `/opt/onenovalab/.env` 的 `NGINX_DIGEST` / `POSTGRES_DIGEST`
5. 服务器验证 `docker pull` 成功

**为什么 nginx 也要一并处理**：阶段 13 同样需要拉 `nginx:1.31.3`，会撞上完全相同的问题 —— 而那时正处在流量切换窗口，失败代价远高于现在。

**失败停止条件**：ACR 推送失败；拉取的镜像非 `amd64/linux`；服务器 `docker pull` 仍报 500。

**回滚**：删除 ACR 中的两个仓库；`.env` 恢复。**未改动任何 Docker daemon 配置，未重启 daemon。**

**影响公网**：**否**

---

## 阶段 7 · 启动 PostgreSQL 🔒

> **前置：阶段 6.9 必须完成**，否则 `docker pull` 会因加速器无法解析 digest 而失败。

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

## 阶段 11.5 · 新 Nginx 一次性预检（不碰线上）👁

旧容器的 `nginx -t` 因 `http2 on;` 必然失败，但**不能因此跳过在服务器真实环境验证新配置**。这里用**一次性容器**在真实证书、真实网络、真实上游下完整预检，全程不动线上 nginx。

**不停止、不修改、不覆盖任何线上内容。**

### 前置：确认 Compose 网络名与镜像引用

新 nginx 镜像来自 ACR（阶段 6.9），digest 以 `.env` 实际值为准。先取出完整引用：

```bash
export NGINX_IMAGE=$(cd /opt/onenovalab && docker compose config | grep -E 'image:.*onenovalab/nginx' | awk '{print $2}') && echo "$NGINX_IMAGE"
```

**预期**：形如 `crpi-….cn-shanghai.personal.cr.aliyuncs.com/onenovalab/nginx:1.31.3@sha256:…`，且 digest **不是** Docker Hub 的 `5a88c9c4…`。

### 确认 Compose 网络名

```bash
docker network ls | grep -E 'onenovalab|NETWORK' && docker inspect nginx --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{"\n"}}{{end}}'
```

**预期**：能看到线上 nginx 所在网络，通常是 `onenovalab_default`。下面命令中的 `<NET>` 用它替换。

### 1) 配置语法预检（真实 1.31.3 镜像 + 真实证书）

```bash
docker run --rm --network <NET> -v "$PKG/deployment/nginx/conf.d:/etc/nginx/conf.d:ro" -v "$PKG/deployment/nginx/html:/usr/share/nginx/html:ro" -v /etc/letsencrypt:/etc/letsencrypt:ro -v /opt/onenovalab/shared/downloads:/srv/downloads:ro "$NGINX_IMAGE" nginx -t
```

**预期**：`syntax is ok` + `test is successful`。

**这一步失败就必须停止** —— 说明新配置本身有问题，而不是旧容器太老。

### 2) 校验配置引用的文件与目录确实存在

`nginx -t` **不检查** `alias` 目标、`error_page` 页面是否存在，必须单独查：

```bash
docker run --rm -v "$PKG/deployment/nginx/conf.d:/etc/nginx/conf.d:ro" -v "$PKG/deployment/nginx/html:/usr/share/nginx/html:ro" -v /etc/letsencrypt:/etc/letsencrypt:ro -v /opt/onenovalab/shared/downloads:/srv/downloads:ro "$NGINX_IMAGE" sh -c 'echo "--- include ---"; ls -l /etc/nginx/conf.d/proxy-headers.inc; echo "--- 证书 ---"; ls -l /etc/letsencrypt/live/onenovalab.com/fullchain.pem /etc/letsencrypt/live/onenovalab.com/privkey.pem; echo "--- 维护页 ---"; ls -l /usr/share/nginx/html/maintenance.html; echo "--- 下载目录 ---"; ls -ld /srv/downloads'
```

**预期**：五项全部存在。缺任何一项都会在运行时表现为 500 或 404，而 `nginx -t` 是看不出来的。

### 3) 上游名称解析与 HTTP 连通性

我的配置用 `set $upstream_api api;` + 变量形式的 `proxy_pass`，因此 **`nginx -t` 刻意不解析上游**（这是有意设计，避免应用未启动时 nginx 起不来）。所以名称解析必须单独验证：

```bash
docker run --rm --network <NET> "$NGINX_IMAGE" sh -c 'getent hosts api; getent hosts portal-web; echo "--- api ---"; wget -qO- http://api:8080/api/health; echo ""; echo "--- portal-web ---"; wget -qS -O /dev/null http://portal-web:3000/internal/health 2>&1 | grep HTTP/'
```

**预期**：两个名称都解析到容器 IP；api 返回 `{"status":"healthy"}`；portal-web 返回 200。

**失败说明**：解析不到 → 一次性容器没接入正确网络，或应用未启动（回阶段 9/10）。

### 4) 端到端代理验证（**最有价值的一步**）

用新配置真实起一个 nginx，绑到**回环的非冲突端口**，经它访问真实后端。线上 nginx 完全不受影响。

```bash
docker run -d --rm --name nginx-preflight --network <NET> -p 127.0.0.1:18443:443 -v "$PKG/deployment/nginx/conf.d:/etc/nginx/conf.d:ro" -v "$PKG/deployment/nginx/html:/usr/share/nginx/html:ro" -v /etc/letsencrypt:/etc/letsencrypt:ro -v /opt/onenovalab/shared/downloads:/srv/downloads:ro "$NGINX_IMAGE" && sleep 3 && docker ps --filter name=nginx-preflight --format '{{.Names}} {{.Status}}'
```

经它验证全部路由（`--resolve` 让 SNI 与证书匹配）：

```bash
for p in / /products /downloads /learn /labs; do printf '%-14s ' "$p"; curl -s -o /dev/null -w '%{http_code}\n' --resolve onenovalab.com:18443:127.0.0.1 "https://onenovalab.com:18443$p"; done; printf '%-14s ' '/api/health'; curl -s --resolve onenovalab.com:18443:127.0.0.1 https://onenovalab.com:18443/api/health; echo ""; printf '%-14s ' '/api/health/ready'; curl -s --resolve onenovalab.com:18443:127.0.0.1 https://onenovalab.com:18443/api/health/ready; echo ""; printf '%-14s ' '/internal/health'; curl -s -o /dev/null -w '%{http_code}\n' --resolve onenovalab.com:18443:127.0.0.1 https://onenovalab.com:18443/internal/health; printf '%-14s ' '/admin'; curl -s -o /dev/null -w '%{http_code}\n' --resolve onenovalab.com:18443:127.0.0.1 https://onenovalab.com:18443/admin
```

**预期**

| 路径 | 期望 |
|---|---|
| `/` `/products` `/downloads` `/learn` `/labs` | 200 |
| `/api/health` | `{"status":"healthy"}` |
| `/api/health/ready` | 含 `"postgres":"healthy"` |
| **`/internal/health`** | **404**（对外不可达） |
| `/admin` 未登录 | 307 |

**清理（务必执行）**

```bash
docker rm -f nginx-preflight 2>/dev/null; docker ps --filter name=nginx-preflight --format '{{.Names}}' | grep . && echo "!! 未清理干净" || echo "预检容器已清理 OK"
```

**确认线上未受影响**

```bash
curl -sI https://onenovalab.com | head -1 && docker inspect nginx --format 'running={{.State.Running}} started={{.State.StartedAt}}' && ls -l /opt/onenovalab/nginx/conf.d/
```

**预期**：网站仍 200；线上 nginx 的 `StartedAt` **未变**；`conf.d/` 内容与阶段 0 一致（仍只有 `default.conf`）。

---

**总体停止条件**：第 1 步语法失败、第 2 步缺文件、第 3 步解析不通、第 4 步任一路由不符预期 → **全部停止**，不进入阶段 12，不覆盖线上配置，不重建 nginx。

**只有本阶段全绿，阶段 12 才允许把新配置复制进生产目录。**

**改服务器**：否（仅临时容器，用后即删） · **需人工**：否 · **影响公网**：**否**

---

## 阶段 12 · 校验 Nginx 配置（**尚未生效**）🔒

**1) 就近备份现有配置**（阶段 5 已备份，这里再存一份便于快速回退）

```bash
sudo cp /opt/onenovalab/nginx/conf.d/default.conf /opt/onenovalab/nginx/conf.d/default.conf.pre-deploy
```

**2) 放置新配置与依赖文件**

```bash
sudo cp "$PKG/deployment/nginx/conf.d/onenovalab.com.conf" /opt/onenovalab/nginx/conf.d/default.conf && sudo cp "$PKG/deployment/nginx/conf.d/proxy-headers.inc" /opt/onenovalab/nginx/conf.d/ && sudo cp "$PKG/deployment/nginx/html/maintenance.html" /opt/onenovalab/nginx/html/
```

> **前置：阶段 11.5 必须已全绿。** 新配置的正确性由那一阶段在真实 1.31.3 环境下证明；本阶段只是把已验证的文件放进生产目录，旧容器的 `nginx -t` 仅作参考。

**3) 在**旧**容器里做语法校验（参考性）**

```bash
cd /opt/onenovalab && docker compose exec -T nginx nginx -v && docker compose exec -T nginx nginx -t
```

**4) 确认线上仍是旧配置**（写入文件不等于生效）

```bash
curl -sI https://onenovalab.com | head -1 && curl -s https://onenovalab.com | head -5
```

**预期**：先打印旧 nginx 版本号（用于确认是否 ≥1.25.1）；网站仍返回原静态首页。

### ⚠ 这一步很可能失败，而且是设计使然

旧镜像约 4 年前构建（≈1.21.x），而新配置用了 **`http2 on;`**（nginx **1.25.1** 才引入）。预计报：

```
nginx: [emerg] unknown directive "http2" in /etc/nginx/conf.d/default.conf:47
```

**这不是配置错误，是旧容器太老。** 它在任何 reload 之前拦住问题，正是 fail-safe 的价值。

**处理方式：不要为迁就旧容器去改配置。** 直接进入阶段 13 方案 B —— 重建容器后用 1.31.3 再校验一次。

**若 `nginx -t` 意外通过**（旧镜像其实较新），也**仍走方案 B**：旧容器缺 `/srv/downloads` 挂载与内存限额，且 4 年未更新的 nginx 不应继续留在公网入口。

**失败停止条件**：出现 `http2` 以外的语法错误 → 说明配置本身有问题，**停止**并从 `.pre-deploy` 恢复。

**回滚**

```bash
sudo cp /opt/onenovalab/nginx/conf.d/default.conf.pre-deploy /opt/onenovalab/nginx/conf.d/default.conf
```

**改服务器**：是（写入配置文件，**未生效**） · **需人工**：否 · **影响公网**：**否**

---

## 阶段 13 · 重建 Nginx 容器并切换流量 🔒 👤

> **需要产品负责人明确授权后才能执行。**

### 方案对比（已定案：走 B）

| | 方案 A：旧容器 reload | **方案 B：重建容器（采用）** |
|---|---|---|
| 命令 | `nginx -s reload` | `docker compose up -d nginx` |
| 中断 | 零 | **约 2–5 秒** |
| 前提 | 旧 nginx 支持 `http2 on;` | 无 |
| 可行性 | **大概率不可行**（≈1.21.x 不认该指令） | 可行 |
| 镜像 | 仍是 4 年前的旧版 | **1.21.x → 1.31.3，跨多个大版本** |
| `/srv/downloads` 挂载 | ❌ 不生效 | ✅ 生效 |
| 内存限额 | ❌ 不生效 | ✅ 生效 |
| 安全性 | 继续运行 4 年未更新的 nginx（**CVE 累积**） | 当前版本 |

**A 不作为正式方案。** 即便改配置绕开 `http2 on;` 也只是权宜——把一个 4 年未更新的 nginx 继续放在公网入口，风险远大于 2–5 秒中断。

### 前置：阶段 11.5 预检必须已全绿

新配置在真实 1.31.3 镜像、真实证书、真实上游下已完整验证过（含端到端代理）。**未做预检不得执行本阶段。**

### 执行前确认（旧镜像必须仍在本地，否则无法快速回滚）

```bash
docker images --digests | grep nginx && docker inspect nginx --format 'running={{.Config.Image}} id={{.Image}}'
```

**预期**：能看到 `sha256:0d17b565…` 的旧镜像。若已不在，**先停下**——回滚将需要重新拉取，而 `nginx:latest` 已指向别处，只能从阶段 5 备份的 `runtime-snapshot.txt` 取原 digest。

### 执行

```bash
cd /opt/onenovalab && docker compose up -d nginx
```

**中断从 `docker compose stop` 开始到新容器 `listen` 结束**，镜像已在本地无需拉取，预计 **2–5 秒**。

### 立即验证（30 秒内完成）

```bash
cd /opt/onenovalab && docker compose ps nginx && docker compose exec -T nginx nginx -v && docker compose exec -T nginx nginx -t && curl -sI https://onenovalab.com | head -3
```

**预期**：容器 Up；版本 **1.31.3**；`nginx -t` 通过；网站返回 200 且为 **Next.js 首页**（不再是静态页）。

### 失败回滚（恢复旧镜像 + 旧配置）

```bash
cd /opt/onenovalab && sudo cp docker-compose.yml.pre-deploy docker-compose.yml && sudo cp nginx/conf.d/default.conf.pre-deploy nginx/conf.d/default.conf && docker compose up -d --force-recreate nginx && curl -sI https://onenovalab.com | head -1
```

若上述不奏效，用完整回滚脚本：

```bash
cd /opt/onenovalab && sudo bash scripts/rollback-deployment.sh /opt/onenovalab/backups/deployment/20260726T044304Z
```

**失败停止条件**：新容器起不来、`nginx -t` 不过、网站非 200 或证书告警 → **立即回滚，不要在线上调试**。

**改服务器**：**是，这是第一次真正影响外部访问** · **需人工**：**是（需明确授权）**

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
| 删除或覆盖 `/etc/letsencrypt` 下的证书 | 自动续期依赖其中的续期配置（见 tls-certificates.md） |
| 删除 ACME TXT 记录 | 自动续期方案验证前保持 `pending-cleanup` |
| 给 PostgreSQL 映射宿主端口 | 数据库不得对公网开放 |
| 用 `latest` 作为生产版本 | `deploy.sh` 会拒绝 |
| 验收未过就离开 | 线上是真实服务状态 |
