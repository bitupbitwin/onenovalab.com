using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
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
    [Fact]
    public async Task ResumeAccessIsScopedToAnEditionAndSeparateFromOwner()
    {
        var dir = Directory.CreateTempSubdirectory();
        try
        {
            using var factory = new StockAuthFactory(true);
            using var app = factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, c) =>
                c.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["STORAGE_LOCAL_UPLOADS_ROOT"] = dir.FullName,
                    ["RESUME_KEY_ROOT"] = Path.Combine(dir.FullName, "keys"),
                })));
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
