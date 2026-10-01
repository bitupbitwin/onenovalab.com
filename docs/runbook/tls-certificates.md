# TLS 证书续期

## 主站 onenovalab.com / www.onenovalab.com（Let's Encrypt）

2026-10-01 起改为**全自动续期**（审查报告 A01 已处理）：

| 项 | 值 |
|---|---|
| 工具 | 服务器上的 certbot（snap 安装），定时器 `snap.certbot.renew.timer` 每天两次 |
| 验证方式 | HTTP-01 webroot：`/opt/onenovalab/nginx/html`，即 Nginx 容器的 `/usr/share/nginx/html`，由 :80 的 `/.well-known/acme-challenge/` 提供 |
| 续期时机 | 到期前 30 天自动续期 |
| 续期后 | `renew_hook = docker exec nginx nginx -s reload`，新证书立即生效 |
| 配置文件 | `/etc/letsencrypt/renewal/onenovalab.com.conf` |

此前是 `authenticator = manual`（手动 DNS-01），定时器每次续期都会失败。火山引擎 DNS 里的 `_acme-challenge.www` TXT 记录已不再需要。

**注意**：:80 server 块里的 `/.well-known/acme-challenge/` location 不能删，HTTPS 跳转也不能覆盖这个路径，否则自动续期会失败。

检查命令（服务器上）：

```bash
sudo certbot certificates --cert-name onenovalab.com
sudo certbot renew --cert-name onenovalab.com --dry-run
systemctl list-timers | grep certbot
```

## 下载域名 dl.onenovalab.com（阿里云免费证书）

- 阿里云数字证书管理服务的「个人测试证书」，DigiCert DV，有效期 3 个月，**2026-12-27 到期**，不会自动续期。
- 续期：在阿里云重新申请（手动 DNS 验证，火山引擎里的 `_dnsauth.dl` TXT 记录要保留），签发后到 OSS「域名管理 → 证书托管」换上新证书。

## 模型世界子站 models.onenovalab.com（阿里云免费证书）

- 2026-10-02 签发，阿里云「个人测试证书」，DigiCert DV，**2026-12-29 到期**，不会自动续期。
- Bucket `onenovalab-models`（华东 2，公共读，静态网站托管）。CNAME 指向阿里云分配的 Bucket 专属域名 `onenovalab-models.cn-shanghai.taihangpfm.cn`；新建的 Bucket 控制台要求用这个地址，旧的 `*.oss-cn-shanghai.aliyuncs.com` 虽然也能访问，但控制台会显示「未生效」。
- 续期：阿里云重新申请（手动 DNS 验证，主机记录 `_dnsauth.models`），签发后到 OSS「域名管理 → 证书托管」换上新证书。
- 建议与 dl.onenovalab.com 一起在 12 月中旬续期。
