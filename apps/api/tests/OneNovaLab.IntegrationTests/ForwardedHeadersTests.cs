using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace OneNovaLab.IntegrationTests;

/// <summary>
/// Forwarded Headers 行为验证（ADR-0009）。
///
/// 关注两件事：
///   1. 来自可信网段的代理头被采信 —— 否则限流与审计 IP 全部错误；
///   2. 来自不可信来源的代理头被忽略 —— 否则任何人都能伪造 X-Forwarded-For 绕过限流。
///
/// 必须显式模拟连接来源 IP：<c>TestServer</c> 的 <c>RemoteIpAddress</c> 默认为 null，
/// 而 <c>ForwardedHeadersMiddleware</c> 对首跳允许 null（兼容不提供该属性的服务器），
/// 此时可信网段检查会被跳过 —— 不设置来源 IP 的测试无法验证信任边界。
/// </summary>
public class ForwardedHeadersTests
{
    private const string ProxyIp = "172.20.0.5";      // 模拟 Nginx 容器
    private const string AttackerIp = "203.0.113.99"; // 模拟直连的外部来源
    private const string ClaimedClientIp = "198.51.100.7";

    [Fact]
    public async Task ProxyHeadersFromTrustedNetwork_AreApplied()
    {
        using var factory = new EchoApiFactory(trustedNetworks: "172.16.0.0/12", remoteIp: ProxyIp);
        using var client = factory.CreateClient();

        var response = await client.SendAsync(BuildProxiedRequest());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("https", Echo(response, "X-Echo-Scheme"));
        Assert.Equal("onenovalab.com", Echo(response, "X-Echo-Host"));
        Assert.Equal(ClaimedClientIp, Echo(response, "X-Echo-RemoteIp"));
    }

    [Fact]
    public async Task ProxyHeadersFromUntrustedSource_AreIgnored()
    {
        // 攻击者直连并伪造代理头。来源不在可信网段内，必须全部忽略。
        using var factory = new EchoApiFactory(trustedNetworks: "172.16.0.0/12", remoteIp: AttackerIp);
        using var client = factory.CreateClient();

        var response = await client.SendAsync(BuildProxiedRequest());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("http", Echo(response, "X-Echo-Scheme"));
        Assert.Equal(AttackerIp, Echo(response, "X-Echo-RemoteIp"));
    }

    [Fact]
    public async Task WithoutProxyHeaders_RequestIsUnchanged()
    {
        using var factory = new EchoApiFactory(trustedNetworks: "172.16.0.0/12", remoteIp: ProxyIp);
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/health");

        Assert.Equal("http", Echo(response, "X-Echo-Scheme"));
        Assert.Equal(ProxyIp, Echo(response, "X-Echo-RemoteIp"));
    }

    [Fact]
    public async Task MalformedTrustedNetworkEntry_DoesNotBreakStartup()
    {
        // 单条 CIDR 写错不应让整个服务起不来，其余条目仍需生效
        using var factory = new EchoApiFactory(
            trustedNetworks: "not-a-cidr, 172.16.0.0/12",
            remoteIp: ProxyIp);
        using var client = factory.CreateClient();

        var response = await client.SendAsync(BuildProxiedRequest());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("https", Echo(response, "X-Echo-Scheme"));
    }

    private static HttpRequestMessage BuildProxiedRequest()
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/health");
        request.Headers.Add("X-Forwarded-Proto", "https");
        request.Headers.Add("X-Forwarded-Host", "onenovalab.com");
        request.Headers.Add("X-Forwarded-For", ClaimedClientIp);
        return request;
    }

    private static string? Echo(HttpResponseMessage response, string header) =>
        response.Headers.TryGetValues(header, out var values) ? values.FirstOrDefault() : null;
}

public sealed class EchoApiFactory(string trustedNetworks, string remoteIp) : WebApplicationFactory<Program>
{
    protected override IHost CreateHost(IHostBuilder builder)
    {
        builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                ["DATABASE_URL"] = "postgres://test:test@127.0.0.1:5432/onenovalab_test",
                ["API_PATH_BASE"] = "/api",
                ["TRUSTED_PROXY_NETWORKS"] = trustedNetworks,
                ["LOG_FILE_ROOT"] = Path.Combine(Path.GetTempPath(), "onenovalab-tests"),
            }));

        // 用 IStartupFilter 在真实管道最前面插入中间件，而不是替换管道 ——
        // 必须观察到 UseForwardedHeaders 真正生效后的结果。
        builder.ConfigureServices(services =>
            services.AddSingleton<IStartupFilter>(new EchoStartupFilter(IPAddress.Parse(remoteIp))));

        builder.UseEnvironment("Development");
        return base.CreateHost(builder);
    }
}

/// <summary>
/// 位于管道最前：先设置模拟的连接来源 IP（TestServer 默认为 null），
/// 再通过 <c>Response.OnStarting</c> 在响应开始时读取请求属性 —— 那时
/// <c>UseForwardedHeaders</c> 已就地改写了 Scheme / Host / RemoteIpAddress，
/// 读到的即「API 最终看到的值」。
/// </summary>
public sealed class EchoStartupFilter(IPAddress remoteIp) : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(async (context, nextMiddleware) =>
        {
            context.Connection.RemoteIpAddress = remoteIp;

            context.Response.OnStarting(() =>
            {
                context.Response.Headers["X-Echo-Scheme"] = context.Request.Scheme;
                context.Response.Headers["X-Echo-Host"] = context.Request.Host.Host;
                context.Response.Headers["X-Echo-RemoteIp"] =
                    context.Connection.RemoteIpAddress?.ToString() ?? "none";
                return Task.CompletedTask;
            });

            await nextMiddleware();
        });

        next(app);
    };
}
