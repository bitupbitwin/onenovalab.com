using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using OneNovaLab.Infrastructure.Owner;
using OneNovaLab.Infrastructure.Persistence;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OneNovaLab.Api.Endpoints.Owner;

namespace OneNovaLab.IntegrationTests;

// 现有站长登录闸门是进程级的，避免并行测试相互触发 login_busy。
[CollectionDefinition("Resume login", DisableParallelization = true)]
public class ResumeLoginCollection { }

[Collection("Resume login")]
public class ResumeTests
{
    private sealed class InMemoryBlobs : IResumeBlobs
    {
        private readonly Dictionary<string, byte[]> data = [];
        public Task<byte[]?> Read(string key, CancellationToken ct) => Task.FromResult(data.GetValueOrDefault(key));
        public Task<bool> Insert(string key, byte[] value, CancellationToken ct) => Task.FromResult(data.TryAdd(key, value));
        public Task<bool> Publish(byte[]? previous, byte[] next, string[] required, CancellationToken ct)
        {
            if (data.GetValueOrDefault("current") != previous || required.Any(key => !data.ContainsKey(key)))
                return Task.FromResult(false);
            data["current"] = next;
            return Task.FromResult(true);
        }
    }

    [Fact]
    public async Task ResumeAccessIsScopedToAnEditionAndSeparateFromOwner()
    {
        var dir = Directory.CreateTempSubdirectory();
        try
        {
            var connection = Environment.GetEnvironmentVariable("AI_QUOTA_TEST_DATABASE_URL");
            var realDb = !string.IsNullOrWhiteSpace(connection);
            if (!realDb) Assert.NotEqual("true", Environment.GetEnvironmentVariable("CI"));
            using var factory = new StockAuthFactory(true);
            using var app = factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, c) =>
                c.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["DATABASE_URL"] = connection ?? "Host=127.0.0.1;Database=unused",
                    ["RESUME_KEY_ROOT"] = Path.Combine(dir.FullName, "keys"),
                })).ConfigureServices(services =>
                {
                    if (!realDb) services.AddSingleton<IResumeBlobs, InMemoryBlobs>();
                    else services.AddSingleton(new DbContextOptionsBuilder<AppDbContext>()
                        .UseNpgsql(connection, pg => pg.MigrationsHistoryTable("__ef_migrations_history", AppDbContext.SchemaOps))
                        .UseSnakeCaseNamingConvention().Options);
                }));
            if (realDb)
            {
                await using var scope = app.Services.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                if (connection != db.Database.GetConnectionString()) throw new InvalidOperationException("Test database mismatch");
                await db.Database.MigrateAsync();
                Assert.False(await db.Set<ResumeBlob>().AnyAsync());
            }
            var options = new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") };
            using var owner = app.CreateClient(options);
            using var hr = app.CreateClient(options);
            const string profile = "/api/v1/resume/profile", image = "/api/v1/resume/media/full-1";
            const string login = "/api/v1/resume/login";
            var version = Guid.NewGuid();
            var admin = "/api/v1/admin/uploads/resume/" + version;
            var pin = new { pin = "021846" };
            var body = new { pin = pin.pin, profile = new { name = "test" }, images = new[] { "full-1" } };
            byte[] bytes = [255, 216, 255, 1, 2, 3, 4, 5, 6, 7, 8, 9];
            Assert.Equal(HttpStatusCode.Forbidden, (await hr.PostAsJsonAsync(login, pin)).StatusCode);
            hr.DefaultRequestHeaders.Add("X-Resume-Request", "1");
            hr.DefaultRequestHeaders.Add("X-OneNova-Owner", "1");
            owner.DefaultRequestHeaders.Add("X-OneNova-Owner", "1");
            (await owner.PostAsJsonAsync("/api/v1/me/login", new { password = StockAuthFactory.Password })).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(admin + "/publish", body)).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsync(admin + "/media/other", new ByteArrayContent(bytes))).StatusCode);
            (await owner.PutAsync(admin + "/media/full-1", new ByteArrayContent(bytes))).EnsureSuccessStatusCode();
            (await owner.PostAsJsonAsync(admin + "/publish", body)).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(admin + "/publish", body)).StatusCode);
            Assert.Contains("\"owner\":true", await owner.GetStringAsync(profile));
            Assert.Equal(bytes, await owner.GetByteArrayAsync(image));
            Assert.Equal(HttpStatusCode.NotFound, (await hr.GetAsync(image)).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await hr.GetAsync(profile)).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, (await hr.PostAsJsonAsync(login, new { pin = "123" })).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await hr.PostAsJsonAsync(login, new { pin = "000000" })).StatusCode);
            var response = await hr.PostAsJsonAsync(login, pin);
            response.EnsureSuccessStatusCode();
            var cookie = string.Join(";", response.Headers.GetValues("Set-Cookie")).ToLowerInvariant();
            Assert.Contains("httponly", cookie);
            Assert.Contains("secure", cookie);
            Assert.Contains("path=/api/v1/resume", cookie);
            Assert.Contains("\"owner\":false", await hr.GetStringAsync(profile));
            Assert.True((await hr.GetAsync(image)).Headers.CacheControl?.NoStore);
            Assert.Equal(bytes, await hr.GetByteArrayAsync(image));
            Assert.Equal(HttpStatusCode.Unauthorized, (await hr.PostAsJsonAsync(admin + "/publish", body)).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await hr.GetAsync("/api/v1/me/progress/demo")).StatusCode);
            var store = app.Services.GetRequiredService<ResumeStorage>();
            var first = (await store.Read(default))!;
            var next = first with { Version = Guid.NewGuid() };
            await store.AddImage(next.Version, "full-1", bytes, default);
            Assert.True(await store.Publish(next, version, default));
            Assert.Equal(HttpStatusCode.NotFound, (await hr.GetAsync(image)).StatusCode);
            (await hr.PostAsJsonAsync(login, pin)).EnsureSuccessStatusCode();
            (await hr.PostAsJsonAsync("/api/v1/resume/logout", new { })).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Unauthorized, (await hr.GetAsync(profile)).StatusCode);
            for (var i = 0; i < 10; i++) store.Attempts.RecordFailure();
            Assert.Equal(HttpStatusCode.TooManyRequests, (await hr.PostAsJsonAsync(login, pin)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync(profile)).StatusCode);
        }
        finally { dir.Delete(true); }
    }
}
