using Microsoft.EntityFrameworkCore;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Domain.Modules.Learn;
using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.Infrastructure.Learn;

/// <summary>站长学习进度的读写。保存按「以最后一次修改为准」：比已存的修改时间旧的写入被拒。</summary>
public sealed class LearnProgressStore(AppDbContext db, IClock clock)
{
    public Task<LearnProgress?> Get(string slug, CancellationToken ct) =>
        db.LearnProgresses.AsNoTracking().FirstOrDefaultAsync(x => x.ModuleSlug == slug, ct);

    public async Task<(LearnProgress Row, bool Accepted)> Save(string slug, string data, DateTimeOffset modifiedAt, CancellationToken ct)
    {
        // 同一时刻两台设备同时上传：事务级锁让比较与写入成为一步，后到的按修改时间判定
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(7410929)", ct);

        var row = await db.LearnProgresses.FirstOrDefaultAsync(x => x.ModuleSlug == slug, ct);
        if (row is not null && modifiedAt < row.ModifiedAt) return (row, false);
        if (row is null)
        {
            row = new LearnProgress { ModuleSlug = slug };
            db.LearnProgresses.Add(row);
        }
        row.Data = data;
        row.ModifiedAt = modifiedAt;
        row.Version++;
        row.UpdatedAt = clock.UtcNow;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return (row, true);
    }
}
