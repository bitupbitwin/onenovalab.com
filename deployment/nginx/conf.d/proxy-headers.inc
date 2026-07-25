# ─────────────────────────────────────────────────────────────────────
# 反向代理请求头
#
# 部署位置：/opt/onenovalab/nginx/conf.d/proxy-headers.inc
#
# ⚠ 这些头与后端的 UseForwardedHeaders 是**成对**配置（ADR-0009）。
#   缺少任何一条都会导致后端拿到错误的 scheme / host / 客户端 IP：
#     · 缺 X-Forwarded-Proto → Request.Scheme 恒为 http，Cookie Secure 判断错误
#     · 缺 X-Forwarded-For   → 限流按 Nginx 容器 IP 计数（全站共用一个配额），
#                              审计日志的客户端 IP 全部相同
#
# 后端只信任 TRUSTED_PROXY_NETWORKS 指定网段转发来的这些头，
# 因此外部伪造的 X-Forwarded-For 不会被采信。
# ─────────────────────────────────────────────────────────────────────

proxy_http_version 1.1;

proxy_set_header Host              $host;
proxy_set_header X-Real-IP         $remote_addr;
proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host  $host;

# WebSocket / SSE 预留
proxy_set_header Upgrade    $http_upgrade;
proxy_set_header Connection $connection_upgrade;

proxy_connect_timeout 10s;
proxy_send_timeout    60s;
proxy_read_timeout    60s;

# 关闭代理缓冲对流式响应更友好；下载走 X-Accel-Redirect 不经此路径
proxy_buffering on;
proxy_buffer_size 8k;
proxy_buffers 8 8k;
