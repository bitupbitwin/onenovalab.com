using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Domain.Modules.Learn;
using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.Infrastructure.Owner;

public interface IFamilyStore
{
    Task<(byte[]? Box, int Version)> Read(CancellationToken ct);
    Task<bool> TrySave(byte[] box, int version, CancellationToken ct);
}

/// <summary>站长的小家计划密文。复用已有 JSONB 表，保留键含冒号，学习进度的 slug 校验不会放行。</summary>
public sealed class FamilyStore(AppDbContext db, IClock clock) : IFamilyStore
{
    // 旧口令密文保留在 owner:family，不覆盖、不尝试用服务端密钥打开。
    private const string Key = "owner:family:v2";
    public const int MaxBytes = 256 * 1024;

    public async Task<(byte[]? Box, int Version)> Read(CancellationToken ct)
    {
        var row = await db.LearnProgresses.AsNoTracking().SingleOrDefaultAsync(x => x.ModuleSlug == Key, ct);
        if (row is null) return (null, 0);
        return (JsonSerializer.Deserialize<byte[]>(row.Data) ?? throw new InvalidDataException(), row.Version);
    }

    public async Task<bool> TrySave(byte[] box, int version, CancellationToken ct)
    {
        // 事务锁同时保护首次插入和多设备更新。版本不一致时拒绝覆盖。
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(7410930)", ct);
        var row = await db.LearnProgresses.SingleOrDefaultAsync(x => x.ModuleSlug == Key, ct);
        if ((row?.Version ?? 0) != version) return false;
        if (row is null)
        {
            row = new LearnProgress { ModuleSlug = Key };
            db.LearnProgresses.Add(row);
        }
        row.Data = JsonSerializer.Serialize(box);
        row.ModifiedAt = row.UpdatedAt = clock.UtcNow;
        row.Version++;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return true;
    }
}
