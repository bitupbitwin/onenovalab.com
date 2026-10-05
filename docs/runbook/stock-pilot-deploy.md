# 股票工作台：按当前容量部署

当前选择：不等待扩容采购，先运行；工作容器限制 512 MiB、0.5 CPU、单任务并发。以下服务器命令由负责人在 Workbench 执行。

## 发布内容

网站和 API 按已有 main → Release 流程更新。数据库迁移新增 ops.stock_jobs 与 ops.stock_worker_state，不修改既有业务表。新 Python 工作器镜像单独发布到 ACR 的现有 api 仓库，使用 stock- 前缀和不可变 digest；不会覆盖网站/API 原有镜像标签。

部署文件包应包含 docker-compose.stock.yml、configure-stock.py、start-stock.sh 和 stock-worker.image.env。最后一个文件只含公开的镜像引用，不含密钥。把文件放到 /opt/onenovalab/ 对应位置：

- /opt/onenovalab/docker-compose.stock.yml
- /opt/onenovalab/scripts/configure-stock.py
- /opt/onenovalab/scripts/start-stock.sh
- /opt/onenovalab/stock-worker.image.env

## 本次发布包

- 代码提交：`f653ee8aad6f57a01eb52f9a909dbc98d2c6f579`。
- 网站/API 发布记录：[GitHub Release 36260563609](https://github.com/bitupbitwin/onenovalab.com/actions/runs/36260563609)。
- 工作器镜像已经推送 ACR 并核对远端 digest：`sha256:0748e9fad2eb7be73c0897ab1e53d71f135fcc2d24738885160b31f225879652`。
- 本地文件包：`I:\onenovalab.com\.cache\stock-deploy\onenova-stock-deploy-f653ee8.tar.gz`。
- 压缩包 SHA-256：`0acd64508cb242a2de435d93aa2ee84ba940a8abbc49763041ce38d8864b595c`。

## 负责人首次执行

先确认上述网站/API Release 已成功。通过 Workbench 的文件上传把压缩包放到服务器 `/tmp/onenova-stock-deploy-f653ee8.tar.gz`，然后在 Workbench root 终端复制整个代码块执行（不要在本地 PowerShell 运行）：

```bash
bash -s <<'ONENOVA_STOCK_DEPLOY'
set -Eeuo pipefail
cd /opt/onenovalab
printf '%s  %s\n' '0acd64508cb242a2de435d93aa2ee84ba940a8abbc49763041ce38d8864b595c' '/tmp/onenova-stock-deploy-f653ee8.tar.gz' | sha256sum -c -
tar -xzf /tmp/onenova-stock-deploy-f653ee8.tar.gz -C /opt/onenovalab
sha256sum -c SHA256SUMS-stock
python3 scripts/configure-stock.py
bash scripts/start-stock.sh
ONENOVA_STOCK_DEPLOY
```

执行过程中按提示设置登录密码，不要把密码发到聊天。上面的代码块已包括初始化和启动，下面是拆分步骤说明，无须重复执行。

```bash
cd /opt/onenovalab
python3 scripts/configure-stock.py
```

按提示设置网页登录用的私有密码，输入不会回显。脚本只把 PBKDF2 哈希写入 api.env；生成独立的工作器令牌，同时写入 api.env 与 stock-worker.env，不输出凭据；原 api.env 留有权限为 600 的备份。

然后执行：

```bash
bash /opt/onenovalab/scripts/start-stock.sh
```

任何一步失败应停止后续命令，记录错误类型；不要贴出 env 文件或完整 docker inspect。现有自动发布脚本仍只更新网站/API；新增工作器的第一次启动由负责人执行。

登录 Cookie 的加密密钥只保存在 API 进程内，适配只读容器；重启或更新 API 后须重新登录，数据库中的任务和报告不受影响。当前按单个 API 实例部署。

打开网站 /tools/stock-pilot，登录私有工作台。约 10 秒内应显示工作程序在线，两个纯规则方法可选。以一只股票、一个截止日期提交任务；完成后打开报告并下载。选择的是历史截止日也会重新运行引擎，不是返回预置样例。

## 修改私有访问密码

密码至少 6 位，可以是 6 位数字。API 对全站累计错误次数加锁：任意来源一小时内输错 10 次，登录暂停 1 小时（StockLoginGuard，状态在 API 进程内存中）。负责人自己被锁时，重建 API 即可立即解锁。

服务器上的 scripts/configure-stock.py 可能是旧版（要求 12 位、已配置时只保留原密码），所以下面的代码块不依赖它。在 Workbench root 终端整块粘贴执行，按提示输入两遍新密码（不回显）：

```bash
cd /opt/onenovalab && python3 - <<'ONENOVA_PIN' && docker compose --env-file "$([ -f .env ] && echo .env || echo env/.env)" up -d --no-deps --force-recreate api
import base64, datetime, getpass, hashlib, os, re, secrets, shutil
from pathlib import Path
api = Path('/opt/onenovalab/env/api.env')
password = getpass.getpass('新的私有访问密码（至少 6 位，不会显示）：')
if not 6 <= len(password) <= 256: raise SystemExit('长度不符合要求，未修改。')
if password != getpass.getpass('再输入一次：'): raise SystemExit('两次输入不一致，未修改。')
salt = secrets.token_bytes(16)
digest = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 600000)
line = "STOCK_OWNER_PASSWORD_HASH='$pbkdf2-sha256$i=600000$" + base64.b64encode(salt).decode() + '$' + base64.b64encode(digest).decode() + "'"
text = api.read_text(encoding='utf-8')
if not re.search(r'^STOCK_OWNER_PASSWORD_HASH=', text, re.M): raise SystemExit('api.env 中没有 STOCK_OWNER_PASSWORD_HASH，请改用首次初始化流程。')
os.umask(0o077)
backup = api.with_name('api.env.pin-backup-' + datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ'))
shutil.copyfile(api, backup); os.chmod(backup, 0o600)
api.write_text(re.sub(r'^STOCK_OWNER_PASSWORD_HASH=.*$', lambda _: line, text, flags=re.M), encoding='utf-8'); os.chmod(api, 0o600)
print('密码已更新，正在重启 API……')
ONENOVA_PIN
```

完成后打开 /tools/stock-pilot 用新密码登录。旧的登录会话随密码变更失效。工作器令牌不变，无须重启 stock-worker。新版 configure-stock.py 也支持 `--reset-password`，效果相同，但之后仍须重建 API。

## 大模型方法

在服务器编辑 /opt/onenovalab/env/stock-worker.env，明确填写以下非密钥配置并填入供应商要求的密钥：

```text
STOCK_LLM_ENABLED=true
STOCK_LLM_PROVIDER=实际供应商标识
STOCK_LLM_MODEL=实际模型名称
STOCK_LLM_BASE_URL=实际接口地址（供应商默认地址时可留空）
```

OpenAI 兼容服务使用 openai_compatible，并设置 OPENAI_COMPATIBLE_API_KEY；其他供应商按其适配器的环境变量配置。不要把实际密钥贴到聊天，不能让网页直接保存供应商密钥。供应商和模型尚未选定，因此本轮不猜测默认值、不自动调用付费模型。

配置完后，仅重建工作器：

```bash
cd /opt/onenovalab
ENVF=$([ -f .env ] && echo .env || echo env/.env)
docker compose --env-file "$ENVF" --env-file stock-worker.image.env -f docker-compose.yml -f docker-compose.stock.yml up -d --no-deps --force-recreate stock-worker
```

大模型任务每天最多 5 个，单任务最长 15 分钟；模型单步最多 2048 输出 token、图递归上限 48。这些限制不是精确金额预算，负责人还应在供应商控制台设置费用额度。网页提交大模型任务时须勾选可能产生费用的确认。

## 故障与扩容

- “未配置密码”：尚未运行初始化脚本，或 API 未重建读取配置。
- “工作程序离线”：容器未启动、令牌不一致、内网 API 不可达或进程退出。
- “可用资源不足”：宿主 MemAvailable 低于 256 MiB，或 /tmp 空间低于 32 MiB，工作器暂停领取任务。
- “中断/超时”：任务租约 90 秒未续期，或超过时限；不会自动重新运行付费分析。
- OOM / 内存不足：先暂停工作器，再根据资源采集结果购买扩容或调整限额；网站/API 独立运行。
- 磁盘不足：清点镜像和报告容量，保留回滚所需镜像；不执行全局 volume prune。
- 行情/新闻缺失：确认服务器 DNS、TLS、供应商地域、配额与网络可达性；生成报告不代表来源全部可用。

只暂停股票后台，不影响现有网站：

```bash
docker stop stock-worker
```

恢复时使用上面的 compose up stock-worker。数据库中的任务/报告保留，过期运行任务标记失败。回退应用版本时保留新增的两张表；不要为了回退删除报告或执行数据库向下迁移。

## 验证范围

已验证：Linux 容器受限运行、两个纯规则方法的真实联网任务与报告、私有鉴权、队列幂等、单并发、租约凭据、报告大小限制和手机/桌面页面。

未完成：ECS 上首次工作器启动与实测、大模型供应商配置及真实调用、六个安装包 OSS 验证。具体见 ../reviews/remaining-work.md。
