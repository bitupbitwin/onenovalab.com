using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace OneNovaLab.IntegrationTests;

/// <summary>
/// 健康检查与 PathBase 契约的集成测试。
///
/// 只覆盖不依赖数据库的路径 —— 需要真实 PostgreSQL 的测试
/// （Catalog / Downloads 等）在 M1 用 Testcontainers 补齐。
/// </summary>
public class HealthEndpointsTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public HealthEndpointsTests(ApiFactory factory) => _factory = factory;

    [Fact]
    public async Task Health_ReturnsHealthyPayload()
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var payload = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.NotNull(payload);
        Assert.Equal("healthy", payload["status"]);
    }

    /// <summary>
    /// UsePathBase 本身是宽容的：不带前缀的请求也会向下匹配。
    /// PathBaseGuardMiddleware 把「路径必须带 /api」变成强制约束（ADR-0006），
    /// 避免调用方无意中依赖上不带前缀的路径。
    /// </summary>
    [Theory]
    [InlineData("/health")]
    [InlineData("/health/ready")]
    [InlineData("/openapi/v1.json")]
    public async Task RequestsWithoutPathBase_AreRejected(string path)
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task OpenApiDocument_IsServedUnderPathBase()
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/openapi/v1.json");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    protected override IHost CreateHost(IHostBuilder builder)
    {
        // 连接串必须存在（Program.cs 启动即校验），但这些用例不实际连库
        builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                ["DATABASE_URL"] = "postgres://test:test@127.0.0.1:5432/onenovalab_test",
                ["API_PATH_BASE"] = "/api",
                ["LOG_FILE_ROOT"] = Path.Combine(Path.GetTempPath(), "onenovalab-tests"),
            }));

        builder.UseEnvironment("Development");
        return base.CreateHost(builder);
    }
}
