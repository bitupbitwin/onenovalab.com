using Microsoft.EntityFrameworkCore;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Infrastructure.Owner;
using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.IntegrationTests;

[CollectionDefinition("Family database", DisableParallelization = true)]
public class FamilyDatabaseCollection { }

[Collection("Family database")]
public class FamilyStoreTests
{
    private sealed class Clock : IClock
    {
        public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
    }

    [Fact]
    public async Task FamilyUpdatesAreAtomicAndDoNotOverwriteAnotherDevice()
    {
        var connection = Environment.GetEnvironmentVariable("AI_QUOTA_TEST_DATABASE_URL");
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.NotEqual("true", Environment.GetEnvironmentVariable("CI"));
            return;
        }
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connection, pg => pg.MigrationsHistoryTable("__ef_migrations_history", AppDbContext.SchemaOps))
            .UseSnakeCaseNamingConvention().Options;
        var clock = new Clock();
        await using var db = new AppDbContext(options, clock);
        await db.Database.MigrateAsync();
        var store = new FamilyStore(db, clock);
        var publicKey = await new FamilyImport(db, clock).PublicKey(default);
        await using var second = new AppDbContext(options, clock);
        Assert.Equal(publicKey, await new FamilyImport(second, clock).PublicKey(default));
        using var rsa = System.Security.Cryptography.RSA.Create();
        var spki = Convert.FromBase64String(publicKey);
        rsa.ImportSubjectPublicKeyInfo(spki, out var consumed);
        Assert.Equal(spki.Length, consumed);
        Assert.Equal(3072, rsa.KeySize);
        var (_, version) = await store.Read(default);
        var attempts = await Task.WhenAll(Enumerable.Range(1, 2).Select(async n =>
        {
            await using var other = new AppDbContext(options, clock);
            var payload = Enumerable.Repeat((byte)n, 70).ToArray();
            var saved = await new FamilyStore(other, clock).TrySave(payload, version, default);
            return (saved, payload);
        }));
        var (box, actual) = await store.Read(default);
        Assert.Equal(version + 1, actual);
        Assert.Equal(Assert.Single(attempts, t => t.saved).payload, box);
    }
}
