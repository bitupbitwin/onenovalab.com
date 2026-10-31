using Microsoft.EntityFrameworkCore;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Domain.Modules.Ops;

namespace OneNovaLab.Infrastructure.Persistence;

/// <summary>跨实例持久配额；事务级锁确保并发请求不会同时越过额度。</summary>
public sealed class AiQuotaStore(AppDbContext db, IClock? clock = null)
{
    private const int StepDaily = 3;
    private const int IpDaily = 10;
    private const int SiteDaily = 200;
    private static DateOnly _lastPrunedDay;
    private readonly IClock _clock = clock ?? new SystemClock();

    public async Task<(bool Allowed, int RemainingStep)> ReservePetImage(string fingerprint, string step, CancellationToken ct)
    {
        // 按北京时间自然日重置，避免“明天再来”到早上 8 点才生效。
        var day = DateOnly.FromDateTime(_clock.UtcNow.UtcDateTime.AddHours(8));
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(7410928)", ct);

        var site = await Get(day, "site", "site", ct);
        var ip = await Get(day, "ip", fingerprint, ct);
        var perStep = await Get(day, step, fingerprint, ct);
        if (site.Count >= SiteDaily || ip.Count >= IpDaily || perStep.Count >= StepDaily)
            return (false, Math.Max(0, StepDaily - perStep.Count));

        site.Count++;
        ip.Count++;
        perStep.Count++;
        await db.SaveChangesAsync(ct);
        // 数据最多保留七天；按自然日节流清理，减少每次请求的 DELETE 开销。
        if (_lastPrunedDay != day)
        {
            await db.AiQuotaUsages.Where(x => x.Day < day.AddDays(-7)).ExecuteDeleteAsync(ct);
            _lastPrunedDay = day;
        }
        await tx.CommitAsync(ct);
        return (true, StepDaily - perStep.Count);
    }

    private async Task<AiQuotaUsage> Get(DateOnly day, string scope, string fingerprint, CancellationToken ct)
    {
        var row = await db.AiQuotaUsages.FindAsync([day, scope, fingerprint], ct);
        if (row is not null) return row;
        row = new AiQuotaUsage { Day = day, Scope = scope, Fingerprint = fingerprint };
        db.AiQuotaUsages.Add(row);
        return row;
    }
}
