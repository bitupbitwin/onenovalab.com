using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace OneNovaLab.IntegrationTests;

/// <summary>
/// 下载票据端点：302 到 OSS 签名 URL、路径白名单、未配置时 503、按 IP 限流。
/// 签名本身的算法由 UnitTests 覆盖；真实 Bucket 的可用性只能上线后实测。
/// </summary>
public class DownloadEndpointsTests
{
    private const string ValidPath = "/api/v1/downloads/assets/xcom-plus/1.2.6/XComPlus-1.2.6-win-x64.exe";

    private static HttpClient NoRedirectClient(WebApplicationFactory<Program> factory) =>
        factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

    [Fact]
    public async Task ValidAsset_RedirectsToSignedOssUrl_AndIsNeverCached()
    {
        using var factory = new DownloadApiFactory(configured: true);
        using var client = NoRedirectClient(factory);

        var response = await client.GetAsync(ValidPath);

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        var location = response.Headers.Location?.ToString() ?? string.Empty;
        Assert.StartsWith(
            "https://test-bucket.oss-cn-shanghai.aliyuncs.com/downloads/xcom-plus/1.2.6/XComPlus-1.2.6-win-x64.exe?",
            location);
        Assert.Contains("Signature=", location);
        Assert.Contains("Expires=", location);
        Assert.Equal("no-store", response.Headers.CacheControl?.ToString());
    }

    [Theory]
    [InlineData("/api/v1/downloads/assets/Bad_Slug/1.0.0/App-1.0.0.exe")]
    [InlineData("/api/v1/downloads/assets/xcom-plus/latest/App.exe")]
    [InlineData("/api/v1/downloads/assets/xcom-plus/1.0.0/.env")]
    [InlineData("/api/v1/downloads/assets/xcom-plus/1.0.0/a..exe")]
    [InlineData("/api/v1/downloads/assets/xcom-plus/1.0.0/%E4%B8%AD%E6%96%87.exe")]
    [InlineData("/api/v1/downloads/assets/xcom-plus/1.0.0/..%2F..%2Fsecret.txt")]
    public async Task InvalidAssetPath_Returns404_WithoutSigning(string path)
    {
        using var factory = new DownloadApiFactory(configured: true);
        using var client = NoRedirectClient(factory);

        var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task UnconfiguredObjectStorage_Returns503()
    {
        using var factory = new DownloadApiFactory(configured: false);
        using var client = NoRedirectClient(factory);

        var response = await client.GetAsync(ValidPath);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    [Fact]
    public async Task ExceedingRateLimit_Returns429()
    {
        using var factory = new DownloadApiFactory(configured: true);
        using var client = NoRedirectClient(factory);

        for (var i = 0; i < 20; i++)
        {
            var ok = await client.GetAsync(ValidPath);
            Assert.Equal(HttpStatusCode.Redirect, ok.StatusCode);
        }

        var limited = await client.GetAsync(ValidPath);

        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
    }
}

public sealed class DownloadApiFactory(bool configured) : WebApplicationFactory<Program>
{
    protected override IHost CreateHost(IHostBuilder builder)
    {
        var settings = new Dictionary<string, string?>
        {
            ["DATABASE_URL"] = "postgres://test:test@127.0.0.1:5432/onenovalab_test",
            ["API_PATH_BASE"] = "/api",
            ["LOG_FILE_ROOT"] = Path.Combine(Path.GetTempPath(), "onenovalab-tests"),
            ["OBJECT_STORAGE_PROVIDER"] = "aliyun-oss",
        };

        if (configured)
        {
            settings["OSS_ENDPOINT"] = "oss-cn-shanghai.aliyuncs.com";
            settings["OSS_BUCKET"] = "test-bucket";
            settings["OSS_ACCESS_KEY_ID"] = "test-key-id";
            settings["OSS_ACCESS_KEY_SECRET"] = "test-key-secret";
        }

        builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(settings));
        builder.UseEnvironment("Development");
        return base.CreateHost(builder);
    }
}
