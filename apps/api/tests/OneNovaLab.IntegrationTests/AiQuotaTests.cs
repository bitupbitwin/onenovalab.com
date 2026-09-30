using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.IntegrationTests;

public class AiQuotaTests
{
    private const string Token = "local-test-token-only-0123456789abcdef0123456789abcdef";

    [Fact]
    public async Task EndpointIsClosedWithoutSharedToken()
    {
        using var app = new QuotaFactory(null);
        using var client = app.CreateClient();
        var response = await client.PostAsJsonAsync("/api/v1/ai/quota/pet-image", new { step = "canonical", fingerprint = new string('a', 64) });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task EndpointRejectsInvalidInputBeforeDatabaseAccess()
    {
        using var app = new QuotaFactory(Token);
        using var client = app.CreateClient();
        client.DefaultRequestHeaders.Authorization = new("Bearer", Token);
        var response = await client.PostAsJsonAsync("/api/v1/ai/quota/pet-image", new { step = "other", fingerprint = new string('a', 64) });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task WrongTokenCannotReserveQuota()
    {
        using var app = new QuotaFactory(Token);
        using var client = app.CreateClient();
        client.DefaultRequestHeaders.Authorization = new("Bearer", new string('x', 48));
        var response = await client.PostAsJsonAsync("/api/v1/ai/quota/pet-image", new { step = "canonical", fingerprint = new string('a', 64) });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task PersistentCounterSurvivesContextsAndSerializesConcurrentRequests()
    {
        var connection = Environment.GetEnvironmentVariable("AI_QUOTA_TEST_DATABASE_URL");
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.NotEqual("true", Environment.GetEnvironmentVariable("CI"));
            return; // 本地未启动数据库时跳过；CI 必须提供隔离 PostgreSQL 服务。
        }

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connection, pg => pg.MigrationsHistoryTable("__ef_migrations_history", AppDbContext.SchemaOps))
            .UseSnakeCaseNamingConvention().Options;
        await using (var db = new AppDbContext(options, new TestClock()))
        {
            await db.Database.MigrateAsync();
            await db.AiQuotaUsages.ExecuteDeleteAsync();
        }

        var attempts = await Task.WhenAll(Enumerable.Range(0, 12).Select(async _ =>
        {
            await using var db = new AppDbContext(options, new TestClock());
            return await new AiQuotaStore(db).ReservePetImage(new string('a', 64), "canonical", CancellationToken.None);
        }));
        Assert.Equal(3, attempts.Count(x => x.Allowed));
        Assert.All(attempts.Where(x => !x.Allowed), x => Assert.Equal(0, x.RemainingStep));

        await using (var db = new AppDbContext(options, new TestClock()))
        {
            var day = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(8));
            var site = await db.AiQuotaUsages.SingleAsync(x => x.Day == day && x.Scope == "site");
            Assert.Equal(3, site.Count);
            site.Count = 199;
            await db.SaveChangesAsync();
        }
        await using (var db = new AppDbContext(options, new TestClock()))
            Assert.True((await new AiQuotaStore(db).ReservePetImage(new string('b', 64), "cartoon", CancellationToken.None)).Allowed);
        await using (var db = new AppDbContext(options, new TestClock()))
            Assert.False((await new AiQuotaStore(db).ReservePetImage(new string('c', 64), "cartoon", CancellationToken.None)).Allowed);
    }

    private sealed class TestClock : IClock
    {
        public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
    }

    private sealed class QuotaFactory(string? token) : WebApplicationFactory<Program>
    {
        protected override IHost CreateHost(IHostBuilder builder)
        {
            builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DATABASE_URL"] = "postgres://test:test@127.0.0.1:5432/unused",
                ["API_PATH_BASE"] = "/api",
                ["LOG_FILE_ROOT"] = Path.Combine(Path.GetTempPath(), "onenovalab-tests"),
                ["AI_QUOTA_INTERNAL_TOKEN"] = token,
            }));
            builder.UseEnvironment("Production");
            return base.CreateHost(builder);
        }
    }
}
