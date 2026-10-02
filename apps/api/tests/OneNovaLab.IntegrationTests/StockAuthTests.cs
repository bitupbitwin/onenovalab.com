using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using OneNovaLab.Infrastructure.Security;
using OneNovaLab.Infrastructure.Stock;
namespace OneNovaLab.IntegrationTests;
public class StockAuthTests
{
    [Theory]
    [InlineData("/jobs")]
    [InlineData("/jobs/11111111-1111-1111-1111-111111111111/report")]
    public async Task PrivateDataRequiresLogin(string path)
    {
        using var app=new StockAuthFactory(); using var client=app.CreateClient();
        var response=await client.GetAsync("/api/v1/stock"+path);
        Assert.Equal(HttpStatusCode.Unauthorized,response.StatusCode);
        Assert.Equal("no-store",response.Headers.CacheControl?.ToString());
    }
    [Fact]
    public async Task MissingConfigurationIsClosed()
    {
        using var app=new StockAuthFactory(); using var client=app.CreateClient();
        client.DefaultRequestHeaders.Add("X-Stock-Request","1");
        var r=await client.PostAsJsonAsync("/api/v1/stock/login",new {password="local-test-password"});
        Assert.Equal(HttpStatusCode.ServiceUnavailable,r.StatusCode);
    }
    [Fact]
    public async Task LoginRejectsRequestsWithoutCsrfHeader()
    {
        using var app=new StockAuthFactory(true); using var client=app.CreateClient();
        var r=await client.PostAsJsonAsync("/api/v1/stock/login",new {password=StockAuthFactory.Password});
        Assert.Equal(HttpStatusCode.Forbidden,r.StatusCode);
    }
    [Fact]
    public async Task OwnerCookieIsPrivateAndLogoutClearsIt()
    {
        using var app=new StockAuthFactory(true); using var client=app.CreateClient(new(){BaseAddress=new Uri("https://localhost")});
        client.DefaultRequestHeaders.Add("X-Stock-Request","1");
        var r=await client.PostAsJsonAsync("/api/v1/stock/login",new {password=StockAuthFactory.Password});
        Assert.Equal(HttpStatusCode.OK,r.StatusCode);
        var cookie=string.Join(";",r.Headers.GetValues("Set-Cookie")).ToLowerInvariant();
        Assert.Contains("httponly",cookie); Assert.Contains("secure",cookie); Assert.Contains("samesite=strict",cookie);
        var state=await client.GetStringAsync("/api/v1/stock/session"); Assert.Contains("\"authenticated\":true",state);
        var logout=await client.PostAsJsonAsync("/api/v1/stock/logout",new{}); Assert.Equal(HttpStatusCode.NoContent,logout.StatusCode);
        state=await client.GetStringAsync("/api/v1/stock/session"); Assert.Contains("\"authenticated\":false",state);
    }
    [Fact]
    public async Task SixDigitPasswordCanLogIn()
    {
        using var app=new StockAuthFactory(true,"123456"); using var client=app.CreateClient(new(){BaseAddress=new Uri("https://localhost")});
        client.DefaultRequestHeaders.Add("X-Stock-Request","1");
        var r=await client.PostAsJsonAsync("/api/v1/stock/login",new {password="123456"});
        Assert.Equal(HttpStatusCode.OK,r.StatusCode);
    }
    [Fact]
    public async Task GlobalLockRejectsEvenTheCorrectPassword()
    {
        using var app=new StockAuthFactory(true); using var client=app.CreateClient(new(){BaseAddress=new Uri("https://localhost")});
        client.DefaultRequestHeaders.Add("X-Stock-Request","1");
        // 失败来自不同 IP 时按 IP 限流不会触发，这里直接记入全站计数。
        var guard=app.Services.GetRequiredService<StockLoginGuard>();
        for(var i=0;i<StockLoginGuard.MaxFailures;i++) guard.RecordFailure();
        var r=await client.PostAsJsonAsync("/api/v1/stock/login",new {password=StockAuthFactory.Password});
        Assert.Equal(HttpStatusCode.TooManyRequests,r.StatusCode);
        Assert.Contains("login_locked",await r.Content.ReadAsStringAsync());
    }
    [Fact]
    public async Task WrongPasswordsCountTowardsTheGlobalLock()
    {
        using var app=new StockAuthFactory(true); using var client=app.CreateClient(new(){BaseAddress=new Uri("https://localhost")});
        client.DefaultRequestHeaders.Add("X-Stock-Request","1");
        var guard=app.Services.GetRequiredService<StockLoginGuard>();
        for(var i=0;i<StockLoginGuard.MaxFailures-1;i++) guard.RecordFailure();
        var wrong=await client.PostAsJsonAsync("/api/v1/stock/login",new {password="000000"});
        Assert.Equal(HttpStatusCode.Unauthorized,wrong.StatusCode);
        Assert.True(guard.IsLocked());
    }
    [Fact]
    public async Task WorkerEndpointCannotUseOwnerCookie()
    {
        using var app=new StockAuthFactory(true); using var client=app.CreateClient();
        client.DefaultRequestHeaders.Add("X-Stock-Request","1");
        await client.PostAsJsonAsync("/api/v1/stock/login",new {password=StockAuthFactory.Password});
        var r=await client.PostAsJsonAsync("/api/v1/stock/worker/claim",new {methods=new[]{"structure-scanner"}});
        Assert.Equal(HttpStatusCode.Unauthorized,r.StatusCode);
    }
}
public sealed class StockAuthFactory(bool configured=false,string password=StockAuthFactory.Password):WebApplicationFactory<Program>
{
    public const string Password="local-test-password-not-for-production";
    protected override IHost CreateHost(IHostBuilder builder)
    {
        builder.ConfigureHostConfiguration(c=>c.AddInMemoryCollection(new Dictionary<string,string?>{
            ["DATABASE_URL"]="postgres://test:test@127.0.0.1:5432/unused",
            ["API_PATH_BASE"]="/api",["LOG_FILE_ROOT"]=Path.Combine(Path.GetTempPath(),"onenovalab-tests"),
            ["STOCK_OWNER_PASSWORD_HASH"]=configured?new Pbkdf2PasswordHasher().Hash(password):null,
        }));
        builder.UseEnvironment("Production"); return base.CreateHost(builder);
    }
}
