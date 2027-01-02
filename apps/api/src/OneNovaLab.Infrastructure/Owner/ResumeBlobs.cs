using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.Infrastructure.Owner;

public interface IResumeBlobs
{
    Task<byte[]?> Read(string key, CancellationToken ct);
    Task<bool> Insert(string key, byte[] value, CancellationToken ct);
    Task<bool> Publish(byte[]? previous, byte[] next, string[] required, CancellationToken ct);
}

// Each request owns a short-lived DbContext. Neither the database nor its backups contain the keys.
public sealed class ResumeBlobs(IServiceScopeFactory scopes) : IResumeBlobs
{
    public async Task<byte[]?> Read(string key, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<ResumeBlob>().Where(b => b.Id == key).Select(b => b.Ciphertext).SingleOrDefaultAsync(ct);
    }

    public async Task<bool> Insert(string key, byte[] value, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Database.ExecuteSqlInterpolatedAsync(
            $"INSERT INTO content.resume_blobs (id, ciphertext) VALUES ({key}, {value}) ON CONFLICT DO NOTHING", ct) == 1;
    }

    public async Task<bool> Publish(byte[]? previous, byte[] next, string[] required, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(7410931)", ct);
        var rows = db.Set<ResumeBlob>();
        var current = await rows.SingleOrDefaultAsync(b => b.Id == "current", ct);
        if (current is null ? previous is not null : previous is null || !current.Ciphertext.SequenceEqual(previous))
            return false;
        if (await rows.CountAsync(b => required.Contains(b.Id), ct) != required.Length) return false;
        if (current is null) rows.Add(new ResumeBlob { Id = "current", Ciphertext = next });
        else current.Ciphertext = next;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return true;
    }
}
