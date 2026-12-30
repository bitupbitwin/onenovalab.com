using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using OneNovaLab.Infrastructure.Stock;

namespace OneNovaLab.IntegrationTests;

/// <summary>站长登录与进度接口的门禁（ADR-0019）。测试环境没有数据库，只验证到达数据库之前的每一道门。</summary>
public class OwnerAuthTests
{
    private static HttpClient Client(StockAuthFactory app)
    {
        var client = app.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
        client.DefaultRequestHeaders.Add("X-OneNova-Owner", "1");
        return client;
    }

    [Fact]
    public async Task FamilyUsesOwnerSessionNoStoreAndCsrf()
    {
        using var app = new StockAuthFactory(true); using var client = Client(app);
        const string path = "/api/v1/me/family";
        var r = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        Assert.Equal("no-store", r.Headers.CacheControl?.ToString());
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsJsonAsync(path, new { })).StatusCode);
        await client.PostAsJsonAsync("/api/v1/me/login", new { password = StockAuthFactory.Password });
        var invalid = new { version = 0, box = new byte[60] };
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(path, invalid)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/v1/me/progress/owner:family")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/v1/me/progress/owner:family:v2")).StatusCode);
        client.DefaultRequestHeaders.Remove("X-OneNova-Owner");
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync(path, invalid)).StatusCode);
    }

    [Fact]
    public async Task ProgressRequiresLogin()
    {
        using var app = new StockAuthFactory(true); using var client = Client(app);
        var r = await client.GetAsync("/api/v1/me/progress/baihuapu");
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        Assert.Equal("no-store", r.Headers.CacheControl?.ToString());
    }

    [Fact]
    public async Task WritesWithoutCsrfHeaderAreRejected()
    {
        using var app = new StockAuthFactory(true);
        using var client = app.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
        var r = await client.PostAsJsonAsync("/api/v1/me/login", new { password = StockAuthFactory.Password });
        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
    }

    [Fact]
    public async Task OwnerCookieIsSiteScopedAndLogoutClearsIt()
    {
        using var app = new StockAuthFactory(true); using var client = Client(app);
        var r = await client.PostAsJsonAsync("/api/v1/me/login", new { password = StockAuthFactory.Password });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var cookie = string.Join(";", r.Headers.GetValues("Set-Cookie")).ToLowerInvariant();
        Assert.Contains("onenova.owner.session=", cookie);
        Assert.Contains("httponly", cookie); Assert.Contains("secure", cookie); Assert.Contains("samesite=strict", cookie);
        Assert.Contains("path=/;", cookie);
        Assert.Contains("\"authenticated\":true", await client.GetStringAsync("/api/v1/me/session"));
        var logout = await client.PostAsJsonAsync("/api/v1/me/logout", new { });
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.Contains("\"authenticated\":false", await client.GetStringAsync("/api/v1/me/session"));
    }

    [Fact]
    public async Task InvalidModuleIsRejectedBeforeDatabaseAccess()
    {
        using var app = new StockAuthFactory(true); using var client = Client(app);
        await client.PostAsJsonAsync("/api/v1/me/login", new { password = StockAuthFactory.Password });
        var r = await client.GetAsync("/api/v1/me/progress/Not_Valid");
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        var put = await client.PutAsJsonAsync("/api/v1/me/progress/baihuapu", new { data = new { k = 1 }, modifiedAt = DateTimeOffset.UtcNow });
        Assert.Equal(HttpStatusCode.BadRequest, put.StatusCode);
    }

    [Fact]
    public async Task StockCookieDoesNotUnlockOwnerEndpoints()
    {
        using var app = new StockAuthFactory(true);
        using var client = app.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
        client.DefaultRequestHeaders.Add("X-Stock-Request", "1");
        client.DefaultRequestHeaders.Add("X-OneNova-Owner", "1");
        await client.PostAsJsonAsync("/api/v1/stock/login", new { password = StockAuthFactory.Password });
        var r = await client.GetAsync("/api/v1/me/progress/baihuapu");
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }

    [Fact]
    public async Task SharesTheStockWorkbenchGlobalLock()
    {
        using var app = new StockAuthFactory(true); using var client = Client(app);
        var guard = app.Services.GetRequiredService<StockLoginGuard>();
        for (var i = 0; i < StockLoginGuard.MaxFailures; i++) guard.RecordFailure();
        var r = await client.PostAsJsonAsync("/api/v1/me/login", new { password = StockAuthFactory.Password });
        Assert.Equal(HttpStatusCode.TooManyRequests, r.StatusCode);
        Assert.Contains("login_locked", await r.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task UnconfiguredPasswordKeepsLoginClosed()
    {
        using var app = new StockAuthFactory(); using var client = Client(app);
        var r = await client.PostAsJsonAsync("/api/v1/me/login", new { password = "local-test-password" });
        Assert.Equal(HttpStatusCode.ServiceUnavailable, r.StatusCode);
    }
}
