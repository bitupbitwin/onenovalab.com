# 事故记录：portal-web 容器被入侵（2026-09）

> 状态：**处置中**。本文同时是恢复手册，按顺序执行即可。
> 所有服务器命令在阿里云 Workbench 的 root 终端执行。

---

## 一、发生了什么

| 时间（北京） | 事件 |
|---|---|
| 2026-08-01 | portal-web `git-94cd092` 上线（Next.js **15.5.4**） |
| 约 2026-08-13 | 容器内出现恶意进程 `syslog-ng-abc3e8d8`（运行后自删）与 `watchdog`，持续占用 CPU 挖矿 |
| 2026-09-20 ~ 22 | 阿里云云安全中心连续 3 次「挖矿限制性保护事件」，对实例执行网络阻断 |
| 2026-09-25 | 发现首页被 **307 跳转到 `https://return.st/`**；确认跳转由 portal-web 容器发出（Nginx 配置无异常） |
| 2026-09-25 22:49 | `docker pause portal-web`，止损。网站此后不可访问 |

**已确认的事实**

- 恶意文件全部位于 portal-web 容器的可写层：`/app/apps/portal-web/watchdog`、`/home/onenova/.syslog-b9bf324d/`。
- 容器以非 root 用户（uid 10001）、非特权模式运行，只挂载了 `.next/cache` 卷，没有挂载 Docker socket 或宿主目录。**宿主机被直接控制的可能性低，但仍需按第三节检查。**
- `.next/server/app/downloads/` 下新增的 `.env.html`、`laravel.log.rsc` 等文件是**扫描器请求被渲染并缓存**的产物，不代表 `.env` 泄露。
- 可信源码（Git 仓库）中不含 `return.st` 或上述恶意程序。

**最可能的入侵途径（未最终证实）**

Next.js 15.5.4 受 **CVE-2025-66478**（React Server Components 远程代码执行，俗称 React2Shell）影响：未经认证的请求即可在服务器上执行代码。该漏洞 2025-12 公开后被大规模用于投放挖矿程序，与本次现象吻合。修复版本为 15.5.7 及以上。

**可能已泄露的密钥**（攻击者能在 portal-web 内执行代码，就能读取它的环境变量）

被入侵的是 `git-94cd092` 版本，它读取的密钥是：

- `DEEP_QUESTION_API_KEY`（DeepSeek）、`PET_FORGE_API_KEY` —— 若服务器上配置过，应到对应平台作废。新版本已改用火山方舟 Agent Plan，不再使用这两个变量
- `REVALIDATE_SECRET` —— 风险低：`/internal/` 被 Nginx 对外拒绝，外部无法利用

`ARK_PLAN_API_KEY`（火山方舟）是之后的版本才引入的，**被入侵的容器里没有它，未泄露。**

---

## 二、修复内容（代码侧，分支 `fix/portal-web-security`）

| 修复 | 作用 |
|---|---|
| Next.js 15.5.4 → **15.5.26**，React 19.1.1 → 19.1.9 | 堵住入侵入口 |
| 5 个动态路由加 `dynamicParams = false` | 扫描器路径直接 404，不再渲染、不再写缓存 |
| portal-web 容器只读根文件系统 + noexec tmpfs | 即使再出现代码执行，也**无法把程序写进容器落地运行** |
| 丢弃全部 capability、`no-new-privileges`、`pids_limit` | 缩小攻击面 |
| `init: true` | 回收僵尸进程（事故中堆积上千个） |
| CPU 限制 1 核 | 即使失陷也不会吃满整台服务器 |
| 不再挂载 `next-cache` 卷 | 被篡改的缓存不会跨容器重建存活 |
| 发布流水线新增冒烟测试 | 每个镜像都以生产加固参数实际启动、检查首页无跳转后才推送 |
| `ci-deploy.sh` 拒绝启动含漏洞的旧镜像 | 包括自动回滚时 |

---

## 三、服务器恢复步骤

### 第 1 步：保存证据（约 3 分钟，免费）

被入侵的容器删掉前，把它的文件和日志留一份。**不运行任何恶意程序**，只是拷贝。

```bash
mkdir -p /root/incident-20260925 && chmod 700 /root/incident-20260925 && cd /root/incident-20260925
docker logs --timestamps portal-web > portal-web.log 2>&1
docker logs --timestamps nginx > nginx.log 2>&1
docker inspect portal-web > portal-web.inspect.json
docker diff portal-web > portal-web.diff.txt
docker commit portal-web incident/portal-web:20260925
ls -la
```

> 阿里云磁盘快照是**可选的**额外保险（按量收费，约几元/月）。上面的 `docker commit` 已经把被入侵容器的完整文件系统保存成了本机镜像，个人站点一般够用。

### 第 2 步：检查宿主机本身是否干净（只读）

```bash
ps -eo pid,user,%cpu,etime,cmd --sort=-%cpu | head -15
crontab -l 2>&1; ls -la /etc/cron.d /var/spool/cron/crontabs 2>&1
ls -la /root/.ssh; cat /root/.ssh/authorized_keys 2>&1
ls -la /tmp /var/tmp /dev/shm
last -n 15
docker diff api | head; docker diff nginx | head
```

把输出交给 Claude 判断。**判断为干净之前不要进行第 4 步之后的操作。** 若宿主机也有异常，改为「备份数据 → 重装系统 → 按首次部署手册重建」。

### 第 3 步：删除被入侵的容器与缓存卷

```bash
docker rm -f portal-web
docker volume rm onenovalab_next-cache
```

此后 Nginx 对首页返回 502（维护页），与当前状态相同。

### 第 4 步：作废可能泄露的旧 AI 密钥

```bash
grep -c -E '^(DEEP_QUESTION|PET_FORGE)_API_KEY=.+' /opt/onenovalab/env/portal-web.env
```

输出为 `0`：旧容器没有配置这两个密钥，本步跳过。
输出大于 `0`：到 DeepSeek 等对应平台删除该 Key（新版本不再使用，无需替换）。

新版本的 AI 功能需要 `ARK_PLAN_API_KEY` 等变量（见 `docs/design/ai-provider-migration.md`）。未配置时深度提问自动降级为本地题库，网站本身正常运行。

### 第 5 步：更新服务器上的 compose 文件与部署脚本

用 Workbench 左侧「文件」面板上传仓库里的两个文件（上传前先备份）：

```bash
mkdir -p /opt/onenovalab/backups/manual /opt/onenovalab/scripts
cp -p /opt/onenovalab/docker-compose.yml /opt/onenovalab/backups/manual/docker-compose.yml.20260926
```

| 仓库文件 | 上传到 |
|---|---|
| `deployment/compose/docker-compose.prod.yml` | `/opt/onenovalab/docker-compose.yml` |
| `deployment/scripts/ci-deploy.sh` | `/opt/onenovalab/scripts/ci-deploy.sh` |

```bash
chown root:root /opt/onenovalab/scripts/ci-deploy.sh && chmod 755 /opt/onenovalab/scripts/ci-deploy.sh
sed -i 's/\r$//' /opt/onenovalab/scripts/ci-deploy.sh /opt/onenovalab/docker-compose.yml
diff /opt/onenovalab/backups/manual/docker-compose.yml.20260926 /opt/onenovalab/docker-compose.yml
```

`diff` 应当只显示 portal-web 的加固项与 `next-cache` 卷的删除。出现其他差异先停下确认。

### 第 6 步：部署修复后的镜像

镜像 tag 与 digest 取自 GitHub Actions「Release」运行摘要（合并修复分支后自动构建）。**不要使用 `git-94cd092` 或 `git-842d545`，它们仍是 Next.js 15.5.4。**

```bash
echo "git-<sha> sha256:<portal-web digest> git-<sha> sha256:<api digest>" | /opt/onenovalab/scripts/ci-deploy.sh
```

脚本会：拉取 → 数据库迁移 → 重建 → 健康检查 → 经 Nginx 验证首页 200 且无跳转。任一步失败都会自动恢复，且**绝不会重新启动有漏洞的旧 portal-web**。

### 第 7 步：验证

```bash
curl -skI --resolve www.onenovalab.com:443:127.0.0.1 https://www.onenovalab.com/ | head -3
docker top portal-web
docker stats --no-stream
```

期望：首页 `HTTP/2 200`、无 `location:`；`docker top` 只有 `node` 一个业务进程；portal-web CPU 接近 0。

### 第 8 步：观察 24 小时后解除阿里云管控

云安全中心 → 安全告警 / 管控事件，确认 24 小时内无新告警后，对三条「挖矿限制性保护事件」执行处置（标记已处理 / 解除网络阻断）。

---

## 四、后续

- [ ] 完成 `docs/runbook/auto-deploy.md` 的一次性配置，此后发布全部走流水线
- [ ] 订阅 Next.js 安全公告；依赖升级不再手动拖延
- [ ] 检查 root 的 SSH 登录方式：禁用密码登录、只用密钥（先确认 Workbench 仍可连接再改）
- [x] 事故时的证书续期待办已于 2026-10-01 更新，见[续期手册](tls-certificates.md)
