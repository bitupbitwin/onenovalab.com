#!/usr/bin/env python3
"""负责人在 Workbench 运行；密码与工作令牌不输出，只写受限的服务器配置文件。

已配置时默认保留原密码；加 --reset-password 可改密码（工作令牌不变），之后须重建 API。"""
from pathlib import Path
import base64
import datetime
import getpass
import hashlib
import os
import re
import secrets
import shutil
import sys

root = Path('/opt/onenovalab')
api = root / 'env/api.env'
worker = root / 'env/stock-worker.env'
if not api.is_file():
    raise SystemExit('未找到 /opt/onenovalab/env/api.env；请确认这是目标服务器。')
if os.geteuid() != 0:
    raise SystemExit('请由负责人在 Workbench root 终端执行。')
os.umask(0o077)
text = api.read_text(encoding='utf-8')
match = re.search(r"^STOCK_WORKER_TOKEN='?([a-f0-9]{64})'?$", text, re.M)
token = match[1] if match else secrets.token_hex(32)
hash_match = re.search(r"^STOCK_OWNER_PASSWORD_HASH='([^']+)'$", text, re.M)
reset = '--reset-password' in sys.argv[1:]
if hash_match and hash_match[1].startswith('$pbkdf2-sha256$i=600000$') and not reset:
    encoded = hash_match[1]
    print('保留已配置的私有访问密码。')
else:
    # 至少 6 位（可为纯数字）；API 端有全站错误次数锁定，见 StockLoginGuard。
    password = getpass.getpass('设置工作台私有访问密码（6–256 字符，可为 6 位数字，不会回显）：')
    if not 6 <= len(password) <= 256:
        raise SystemExit('密码长度不符合要求，未修改文件。')
    if password != getpass.getpass('再次输入密码：'):
        raise SystemExit('两次输入不一致，未修改文件。')
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 600000)
    encoded = '$pbkdf2-sha256$i=600000$' + base64.b64encode(salt).decode() + '$' + base64.b64encode(digest).decode()

def set_value(content, key, value):
    # Compose env_file 中的单引号使 $ 不发生变量插值；所有这里生成的值均不含单引号。
    line = key + "='" + value + "'"
    return re.sub(r'^' + key + r'=.*$', lambda _: line, content, flags=re.M) if re.search(r'^' + key + '=', content, re.M) else content.rstrip() + '\n' + line + '\n'

stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
backup = api.with_name('api.env.stock-backup-' + stamp)
shutil.copyfile(api, backup); os.chmod(backup, 0o600)
text = set_value(set_value(text, 'STOCK_OWNER_PASSWORD_HASH', encoded), 'STOCK_WORKER_TOKEN', token)
api.write_text(text, encoding='utf-8'); os.chmod(api, 0o600)
existing = worker.read_text(encoding='utf-8') if worker.exists() else (
    '# 大模型可稍后启用；先运行两个纯规则引擎。不要把此文件内容发到聊天。\n'
    'STOCK_LLM_ENABLED=false\nSTOCK_LLM_PROVIDER=\nSTOCK_LLM_MODEL=\nSTOCK_LLM_BASE_URL=\n'
    '# 按供应商要求填写相应密钥，例如 OPENAI_API_KEY 或 ANTHROPIC_API_KEY。\n')
worker.write_text(set_value(existing, 'STOCK_WORKER_TOKEN', token), encoding='utf-8'); os.chmod(worker, 0o600)
print('配置已写入，凭据未输出。原 API 配置已保留备份；下一步重建 API 并启动工作程序。')
