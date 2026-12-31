# 自动部署：从本地修改到线上

## 日常流程（配置完成后）

```
审查变更 → 合并到 main（命中发布范围）
   └─ GitHub Actions「Release」自动执行：
        1. 门禁：lint / typecheck / build / 后端测试 / 仓库护栏
        2. 构建镜像，并以生产加固参数启动 portal-web 做冒烟测试
        3. 推送到阿里云 ACR（tag = git-<sha>，并取得 digest）
        4. SSH 到服务器执行 ci-deploy.sh：拉取 → 迁移 → 重建 → 健康检查 → 经 Nginx 验证
           容器启动或健康检查失败时尝试回滚，数据库迁移需单独核对
        5. 从公网验证 www 主站首页和 /api/health 返回 200 且无跳转
```

- 只改 `docs/` 或 `*.md` 的提交**不会**触发发布与部署。
- 想上线前人工确认：仓库 **Settings → Environments → production → Required reviewers** 勾选自己。之后每次部署会停在「等待批准」，点一下才继续。
- 进度与结果：GitHub 仓库 **Actions → Release**。服务器侧记录在 `/opt/onenovalab/backups/ci-deploy/history.log`。
- 手动重跑某次发布：Actions → Release → Run workflow，勾选 `deploy`。

## 安全设计

GitHub 手里的部署密钥**只能做一件事**：让服务器执行 `ci-deploy.sh`，并传入一行镜像 tag + digest。

- 服务器 `authorized_keys` 用 `restrict,command=...` 锁定该密钥：不能开 shell、不能端口转发。
- `deploy` 用户没有 docker 权限，只能经 sudo 运行这一个脚本。
- 脚本严格校验参数格式（digest 必须是 `sha256:` + 64 位十六进制），并拒绝已知有漏洞的镜像。

这些限制依赖服务器实际配置。出现凭据泄露时应停用并轮换相关凭据，核查历史部署和影响。

---

## 一次性配置（仅用于新环境）

现有站点已经运行。先核实当前配置，不要重复创建账号、覆盖授权文件或直接重放首次部署命令。

前提：已完成 [incident-2026-09-portal-web.md](./incident-2026-09-portal-web.md) 第 5 步（`ci-deploy.sh` 已在服务器上）。

### 1. 服务器：创建 deploy 用户（Workbench root 终端）

```bash
useradd -m -s /bin/bash deploy
passwd -l deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
echo 'deploy ALL=(root) NOPASSWD: /opt/onenovalab/scripts/ci-deploy.sh' > /etc/sudoers.d/onenovalab-deploy
chmod 440 /etc/sudoers.d/onenovalab-deploy
visudo -cf /etc/sudoers.d/onenovalab-deploy
```

最后一行应输出 `parsed OK`。

### 2. 本机：生成部署专用密钥（PowerShell）

```powershell
ssh-keygen -t ed25519 -C github-actions-deploy -f "$HOME\.ssh\onenovalab_deploy"
Get-Content "$HOME\.ssh\onenovalab_deploy.pub"
```

提示输入 passphrase 时**直接按两次回车**（GitHub Actions 无法输入口令）。复制输出的那一行公钥（以 `ssh-ed25519` 开头）。**私钥文件不要发给任何人，也不要贴进聊天。**

### 3. 服务器：登记公钥并锁定用途

把下面的 `<公钥>` 换成上一步复制的整行，在 Workbench 执行：

```bash
echo 'restrict,command="sudo -n /opt/onenovalab/scripts/ci-deploy.sh" <公钥>' > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

记下最后一行的指纹（`SHA256:...`），下一步核对用。

### 4. 本机：验证连接

```powershell
ssh-keyscan -t ed25519 47.102.205.156 2>$null | Out-File -Encoding ascii "$HOME\.ssh\onenovalab_known_hosts"
ssh-keygen -lf "$HOME\.ssh\onenovalab_known_hosts"
echo "bad input" | ssh -i "$HOME\.ssh\onenovalab_deploy" -o UserKnownHostsFile="$HOME\.ssh\onenovalab_known_hosts" deploy@47.102.205.156
```

- 第二条输出的指纹必须与上一步服务器上的**完全一致**，否则停下。
- 第三条应输出 `[ERROR] portal-web digest 非法` 之类 —— 说明密钥可用，且确实只能运行部署脚本。

### 5. 本机：把配置写入 GitHub（PowerShell，在仓库目录下）

```powershell
gh api -X PUT repos/bitupbitwin/onenovalab.com/environments/production | Out-Null
gh variable set DEPLOY_HOST --env production --body 47.102.205.156
Get-Content -Raw "$HOME\.ssh\onenovalab_deploy" | gh secret set DEPLOY_SSH_KEY --env production
Get-Content -Raw "$HOME\.ssh\onenovalab_known_hosts" | gh secret set DEPLOY_KNOWN_HOSTS --env production
```

`ACR_USERNAME` / `ACR_PASSWORD` / `ACR_REGISTRY` 已有，无需再设。

### 6. 安全组

GitHub Actions 从境外 IP 连 22 端口。确认 ECS 安全组对 22 端口放行（当前 Workbench 即经 22 端口登录，一般已放行）。**不要为此放行其他端口。**

---

## 故障排查

| 现象 | 处理 |
|---|---|
| 「检查部署配置」失败 | 第 5 步的变量或密钥没设在 `production` 环境下 |
| `Host key verification failed` | known_hosts 不对，重做第 4、5 步 |
| `sudo: a password is required` | 第 1 步的 sudoers 文件未生效，或脚本路径不一致 |
| 「镜像拉取失败」 | 服务器 root 的 ACR 登录失效：root 执行 `docker login <ACR 地址>` |
| 「健康检查超时 / 冒烟失败，已回滚」 | 线上已恢复为上一版。看 Actions 日志里的容器日志定位问题 |
| ACR 推送很慢（曾达 45 分钟） | GitHub 境外 runner 推送到上海 ACR 的跨境带宽所致，结果不受影响 |

## 旧脚本说明

`deployment/scripts/deploy.sh` 只更新 `*_VERSION` 而不更新 `*_DIGEST`，在 compose 按 `tag@digest` 拉取的现行配置下**不会真正换镜像**。请改用 `ci-deploy.sh`。
