using System.Globalization;
using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

// ASP.NET Core 10 起 Microsoft.AspNetCore.HttpOverrides.IPNetwork 与
// ForwardedHeadersOptions.KnownNetworks 均已弃用（ASPDEPR005），
// 改用 System.Net.IPNetwork 与 KnownIPNetworks。两个命名空间下同名，需显式指定。
using IPNetwork = System.Net.IPNetwork;

namespace OneNovaLab.Api.Configuration;

/// <summary>
/// Forwarded Headers 配置（ADR-0009）。
///
/// 生产链路是：浏览器 ──HTTPS──► Nginx 容器（终止 TLS）──明文 HTTP──► api 容器。
/// ASP.NET Core 默认不信任任何代理头，因此不配置会导致：
///   · Request.Scheme 恒为 http        → Cookie Secure 判断与绝对 URL 生成错误
///   · Request.Host 为容器名           → Location 头、OpenAPI servers 指向内网地址
///   · RemoteIpAddress 恒为 Nginx IP   → 限流按 Nginx 计数（全站共用一个配额），
///                                        审计日志 IP 全部相同，追溯价值归零
///
/// 反过来，信任范围配得过宽同样危险：任何人都能伪造 X-Forwarded-For 绕过限流、
/// 污染审计日志。因此这里显式限定可信网段并把转发层数固定为 1。
/// </summary>
public static class ForwardedHeadersSetup
{
    /// <summary>Docker 默认 bridge 网络所在网段。</summary>
    private const string DefaultTrustedNetworks = "172.16.0.0/12";

    public static IServiceCollection AddForwardedHeaders(
        this IServiceCollection services,
        IConfiguration configuration,
        ILogger? logger = null)
    {
        var networks = ParseNetworks(
            configuration["TRUSTED_PROXY_NETWORKS"] ?? DefaultTrustedNetworks,
            logger);

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor
                                       | ForwardedHeaders.XForwardedProto
                                       | ForwardedHeaders.XForwardedHost;

            // 只信任一层代理（Nginx）。放宽会让伪造的多层转发链被采信。
            options.ForwardLimit = 1;

            // 默认只信任回环地址；容器网络中 Nginx 不是回环，必须显式配置。
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
            foreach (var network in networks)
            {
                options.KnownIPNetworks.Add(network);
            }
        });

        return services;
    }

    /// <summary>解析 CIDR 列表。单条格式错误只跳过该条并告警，不影响其余配置。</summary>
    private static List<IPNetwork> ParseNetworks(string value, ILogger? logger)
    {
        var result = new List<IPNetwork>();

        foreach (var entry in value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var parts = entry.Split('/', 2);

            if (parts.Length == 2 &&
                IPAddress.TryParse(parts[0], out var address) &&
                int.TryParse(parts[1], NumberStyles.Integer, CultureInfo.InvariantCulture, out var prefixLength))
            {
                result.Add(new IPNetwork(address, prefixLength));
                continue;
            }

            logger?.LogWarning(
                "TRUSTED_PROXY_NETWORKS 中的条目 {Entry} 不是合法 CIDR，已忽略。", entry);
        }

        if (result.Count == 0)
        {
            logger?.LogWarning(
                "TRUSTED_PROXY_NETWORKS 未解析出任何可信网段，代理头将不被采信；" +
                "若本服务部署在反向代理之后，限流与审计日志的客户端 IP 会全部错误。");
        }

        return result;
    }
}
