# ADR-0009: 启用 Forwarded Headers 以正确识别 HTTPS 与客户端 IP

- 状态：已接受
- 日期：2026-07-26
- 决策者：首席架构师（校准审计发现的 P0 缺陷）

## 背景

2026-07-26 的全仓库校准审计发现：`OneNovaLab.Api` 没有配置 `UseForwardedHeaders`。

在真实生产架构下，请求链路是：

```
浏览器 ──HTTPS──► Nginx 容器（终止 TLS）──明文 HTTP──► api 容器
```

ASP.NET Core 默认**不信任**任何代理头。因此 API 看到的是 Nginx 转发过来的明文 HTTP 请求，而不是用户真实发起的 HTTPS 请求。

具体后果：

| 属性 | 错误值 | 影响 |
|---|---|---|
| `Request.Scheme` | 恒为 `http` | 依赖 scheme 的判断（Cookie `Secure`、绝对 URL 生成）全部错误 |
| `Request.Host` | 容器名或内网地址 | `Location` 响应头、OpenAPI `servers`、任何服务端生成的绝对 URL 指向内网地址 |
| `Connection.RemoteIpAddress` | Nginx 容器的内网 IP | **限流按 Nginx IP 计数，等于全站共用一个配额**；`login_records.ip` 与 `product_downloads.ip` 记录的全是同一个内网地址，审计与风控价值归零 |

最后一条是最严重的：登录限流形同虚设，攻击者可以无视 5 次/分钟的限制。

## 决策

在 `Program.cs` 中，于**所有其他中间件之前**启用 Forwarded Headers：

```csharp
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders =
        ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost;

    // 只信任一层代理：Nginx。多写会让伪造的 X-Forwarded-For 被采信。
    options.ForwardedForHeaderName = "X-Forwarded-For";
    options.ForwardedHostHeaderName = "X-Forwarded-Host";
    options.ForwardedProtoHeaderName = "X-Forwarded-Proto";
    options.ForwardLimit = 1;

    // 默认只信任回环地址；容器网络中 Nginx 不是回环，必须显式配置可信网段。
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
    foreach (var network in trustedProxyNetworks)
    {
        options.KnownNetworks.Add(network);
    }
});

// 必须是管道第一个中间件
app.UseForwardedHeaders();
```

可信网段由环境变量 `TRUSTED_PROXY_NETWORKS` 提供（CIDR 逗号分隔），默认 Docker 默认网段 `172.16.0.0/12`。

Nginx 侧必须成对配置：

```nginx
proxy_set_header Host              $host;
proxy_set_header X-Real-IP         $remote_addr;
proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host  $host;
```

## 理由

- **限流必须按真实客户端 IP 计数**，否则登录限流、下载限流、反馈限流全部失效。
- 审计日志（`login_records`、`product_downloads`、`audit_logs`）记录的 IP 必须是真实来源，否则安全事件无法追溯。
- `Request.Scheme` 正确后，Cookie `Secure` 属性、绝对 URL 生成、OpenAPI 文档中的 server 地址才会正确。

## 放弃的方案

| 方案 | 放弃原因 |
|---|---|
| 不启用，接受默认行为 | 限流失效 + 审计 IP 全部错误，不可接受 |
| `KnownNetworks` 保留默认（仅回环） | 容器网络中 Nginx 不是回环地址，配置不会生效 |
| 清空 `KnownProxies` 并信任所有代理 | **危险**：任何人都能通过伪造 `X-Forwarded-For` 绕过限流、污染审计日志 |
| `ForwardLimit = null`（不限层数） | 同上，允许伪造多层代理链 |
| 只在 Nginx 层做全部限流 | Nginx 限流是必要的一层，但应用层需要按用户/按业务的细粒度限流，仍需真实 IP |

## 后果

**正面**：限流按真实 IP 生效；审计日志可追溯；`Request.Scheme` 与绝对 URL 正确。

**负面**：
- 引入了一个**信任边界**。若可信网段配置过宽，反而给了伪造 `X-Forwarded-For` 的空间。因此 `ForwardLimit = 1` 与显式网段配置是必须的，不能图省事放宽。
- 本地直接运行（不经 Nginx）时，若客户端发送了 `X-Forwarded-*` 头且来源在可信网段内，会被采信 —— 开发环境应保持默认网段，不要放宽到 `0.0.0.0/0`。

## 推翻条件

- 若未来在 Nginx 前再加一层 CDN 或负载均衡，`ForwardLimit` 需相应调整为 2，并把该层的出口网段加入可信列表。
- 若迁移到不经反向代理的部署方式（应用直接监听 443），本 ADR 失效。
