using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OneNovaLab.Api.Endpoints.Owner;
using OneNovaLab.Infrastructure.Owner;

namespace OneNovaLab.IntegrationTests;

// 站长登录有进程级并发限制，不能与其他鉴权用例同时登录。
[Collection("Family database")]
public class FamilyDocumentsTests
{
    private const string Initial = """
        {"format":1,"plan":{"family":{"nick":"测试","birth":"2020-01-01"},"notes":[],"extra":[],"events":[],"checks":{}},"statement":{"charges":[],"orders":[]}}
        """;

    private sealed class MemoryStore : IFamilyStore
    {
        private byte[]? stored;
        private int revision;
        public Task<(byte[]?, int)> Read(CancellationToken ct) => Task.FromResult((stored, revision));
        public Task<bool> TrySave(byte[] box, int version, CancellationToken ct)
        {
            if (version != revision) return Task.FromResult(false);
            stored = box;
            revision++;
            return Task.FromResult(true);
        }
    }

    [Fact]
    public async Task OwnerGetsGuideAndEditsDirectlyWithVersionAndLogoutProtection()
    {
        var root = Directory.CreateTempSubdirectory("family-api-");
        try
        {
            await File.WriteAllTextAsync(Path.Combine(root.FullName, "initial.json"), Initial);
            await File.WriteAllTextAsync(Path.Combine(root.FullName, "handbook.json"), """{"pages":["测试手册"]}""");
            using var factory = new StockAuthFactory(true);
            using var app = factory.WithWebHostBuilder(builder =>
            {
                builder.UseSetting("FAMILY_PRIVATE_ROOT", root.FullName);
                builder.ConfigureServices(s => s.AddSingleton<IFamilyStore, MemoryStore>());
            });
            using var client = app.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
            const string path = "/api/v1/me/family";
            client.DefaultRequestHeaders.Add("X-OneNova-Owner", "1");
            var login = await client.PostAsJsonAsync("/api/v1/me/login", new { password = StockAuthFactory.Password });
            login.EnsureSuccessStatusCode();
            var response = await client.GetAsync(path);
            response.EnsureSuccessStatusCode();
            Assert.Equal("no-store", response.Headers.CacheControl?.ToString());
            var first = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(0, first.GetProperty("version").GetInt32());
            Assert.Equal("测试手册", first.GetProperty("handbook").GetProperty("pages")[0].GetString());
            var edit = new { version = 0, data = JsonSerializer.Deserialize<JsonElement>(Initial.Replace("测试", "修改")) };
            Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync(path, edit)).StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(path, edit)).StatusCode);
            var saved = await client.GetFromJsonAsync<JsonElement>(path);
            Assert.Equal(1, saved.GetProperty("version").GetInt32());
            Assert.True(JsonElement.DeepEquals(edit.data, saved.GetProperty("data")));
            var record = JsonNode.Parse(edit.data.GetRawText())!;
            var guide = JsonNode.Parse("""
                {"emergency":{"title":"提醒","meta":"","rows":[]},
                "pages":[{"title":"测试","label":"目录","intro":"","sections":[
                  {"title":"清单","meta":"","checklist":true,"rows":[["确认","测试正文","a"]]}
                ]}]}
                """)!;
            record["handbook"] = guide;
            var changed = new { version = 1, data = record };
            Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync(path, changed)).StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(path, changed)).StatusCode);
            // 旧页面省略手册，即使拿到当前版本号也不能把手册恢复成原始文件。
            Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(path, new { version = 2, edit.data })).StatusCode);
            File.Delete(Path.Combine(root.FullName, "handbook.json"));
            var updated = await client.GetFromJsonAsync<JsonElement>(path);
            Assert.True(JsonElement.DeepEquals(JsonSerializer.SerializeToElement(record), updated.GetProperty("data")));
            var rows = guide["pages"]![0]!["sections"]![0]!["rows"]!.AsArray();
            rows.Add(rows[0]!.DeepClone());
            Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(path, new { version = 2, data = record })).StatusCode);
            rows.Clear();
            Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync(path, new { version = 2, data = record })).StatusCode);
            var afterDelete = await client.GetFromJsonAsync<JsonElement>(path);
            Assert.True(JsonElement.DeepEquals(JsonSerializer.SerializeToElement(record), afterDelete.GetProperty("data")));
            await client.PostAsJsonAsync("/api/v1/me/logout", new { });
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsJsonAsync(path, changed)).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(path)).StatusCode);
        }
        finally
        {
            root.Delete(true);
        }
    }

    [Fact]
    public async Task EmptyAccountUsesSeedAndSavedDataSurvivesRestartWithoutSeed()
    {
        using var app = new StockAuthFactory(true);
        var env = app.Services.GetRequiredService<IWebHostEnvironment>();
        var root = Directory.CreateTempSubdirectory("family-tests-");
        try
        {
            var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["FAMILY_PRIVATE_ROOT"] = root.FullName,
            }).Build();
            var initial = Path.Combine(root.FullName, "initial.json");
            await File.WriteAllTextAsync(initial, Initial);
            var docs = new FamilyDocuments(config, env);
            docs.CheckKeyRing();
            Assert.NotEmpty(Directory.GetFiles(Path.Combine(root.FullName, ".keys"), "*.xml"));
            var data = await docs.Open(null, default);
            Assert.True(FamilyDocuments.Valid(data));
            Assert.False(FamilyDocuments.Valid(data.GetProperty("plan")));
            var box = docs.Protect(data);
            Assert.NotEqual(box, docs.Protect(data));
            File.Delete(initial);
            var restarted = new FamilyDocuments(config, env);
            Assert.True(JsonElement.DeepEquals(data, await restarted.Open(box, default)));
            box[^1] ^= 1;
            await Assert.ThrowsAsync<CryptographicException>(() => restarted.Open(box, default));
            await Assert.ThrowsAsync<FileNotFoundException>(() => restarted.Open(null, default));
        }
        finally
        {
            root.Delete(true);
        }
    }
}
