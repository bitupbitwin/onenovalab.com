using Microsoft.EntityFrameworkCore;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Domain.Modules.Stock;
using OneNovaLab.Infrastructure.Persistence;
namespace OneNovaLab.Infrastructure.Stock;

public sealed class StockJobStore(AppDbContext db, IClock? clock = null)
{
    public const int MaxReportBytes = 512 * 1024;
    public const int MaxDailyJobs = 10;
    public const int MaxDailyLlmJobs = 5;
    public const int RetentionDays = 15;
    public static readonly string[] Methods = ["structure-scanner", "trading-agents", "stock-analysis"];
    private readonly IClock _clock = clock ?? new SystemClock();
    // A transaction-scoped PostgreSQL lock serializes queue mutations across API replicas.
    private Task Lock(CancellationToken ct) => db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(7410927)", ct);
    private async Task Expire(CancellationToken ct, bool pruneHistory = true)
    {
        var now = _clock.UtcNow;
        await db.StockJobs.Where(x => x.Status == "running" &&
            (x.LeaseUntil < now || x.StartedAt < now.AddMinutes(-20))).ExecuteUpdateAsync(s => s
            .SetProperty(x => x.Status, "failed").SetProperty(x => x.ErrorCode, "worker_interrupted")
            .SetProperty(x => x.FinishedAt, now).SetProperty(x => x.LeaseToken, (Guid?)null), ct);
        await db.StockJobs.Where(x => x.Status == "queued" && x.CreatedAt < now.AddHours(-1))
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "failed").SetProperty(x => x.ErrorCode, "queue_expired")
                .SetProperty(x => x.FinishedAt, now), ct);
        // Personal reports are retained for RetentionDays. Never remove an active task.
        if (pruneHistory)
        {
            await db.StockJobs.Where(x => x.FinishedAt < now.AddDays(-RetentionDays)).ExecuteDeleteAsync(ct);
        }
    }
    public async Task<(StockJob? Job, string? Error)> Create(string owner, Guid requestId, string method, string ticker, DateOnly date, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); await Lock(ct); await Expire(ct);
        var now = _clock.UtcNow;
        var old = await db.StockJobs.SingleOrDefaultAsync(x => x.OwnerId == owner && x.RequestId == requestId, ct);
        if (old is not null)
            return (old.Method == method && old.Ticker == ticker && old.RequestedDate == date) ? (old, null) : (null, "request_conflict");
        var worker = await db.StockWorkerStates.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1, ct);
        if (worker is null || worker.LastSeen < now.AddSeconds(-90)) return (null, "worker_offline");
        if (!worker.CapacityAvailable) return (null, "capacity_busy");
        if (!worker.Methods.Split(',').Contains(method)) return (null, "method_unconfigured");
        if (await db.StockJobs.CountAsync(x => x.Status == "running" || x.Status == "queued", ct) >= 3) return (null, "queue_full");
        var day = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
        if (await db.StockJobs.CountAsync(x => x.CreatedAt >= day, ct) >= MaxDailyJobs) return (null, "daily_limit");
        if (method == "trading-agents" && await db.StockJobs.CountAsync(x => x.CreatedAt >= day && x.Method == method, ct) >= MaxDailyLlmJobs) return (null, "llm_daily_limit");
        var job = new StockJob { Id = Guid.NewGuid(), OwnerId = owner, RequestId = requestId, Method = method, Ticker = ticker,
            RequestedDate = date, CreatedAt = now };
        db.StockJobs.Add(job); await db.SaveChangesAsync(ct); await tx.CommitAsync(ct); return (job, null);
    }
    public async Task<(StockWorkerState? Worker, List<StockJob> Jobs)> List(string owner, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); await Lock(ct); await Expire(ct, pruneHistory: false); await tx.CommitAsync(ct);
        var worker = await db.StockWorkerStates.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1, ct);
        var jobs = await db.StockJobs.AsNoTracking().Where(x => x.OwnerId == owner).OrderByDescending(x => x.CreatedAt).Take(30)
            .Select(x => new StockJob { Id=x.Id,Method=x.Method,Ticker=x.Ticker,RequestedDate=x.RequestedDate,Status=x.Status,
                CreatedAt=x.CreatedAt,StartedAt=x.StartedAt,FinishedAt=x.FinishedAt,ErrorCode=x.ErrorCode }).ToListAsync(ct);
        return (worker, jobs);
    }
    public Task<StockJob?> Report(string owner, Guid id, CancellationToken ct) =>
        db.StockJobs.AsNoTracking().SingleOrDefaultAsync(x => x.OwnerId == owner && x.Id == id && x.Status == "completed", ct);
    public async Task<StockJob?> Claim(string[] methods, bool capacity, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); await Lock(ct); await Expire(ct);
        var now = _clock.UtcNow;
        var worker = await db.StockWorkerStates.SingleOrDefaultAsync(x => x.Id == 1, ct);
        if (worker is null) { worker = new(); db.StockWorkerStates.Add(worker); }
        worker.LastSeen = now; worker.Methods = string.Join(',', methods); worker.CapacityAvailable = capacity;
        StockJob? job = null;
        if (capacity && !await db.StockJobs.AnyAsync(x => x.Status == "running", ct))
        {
            job = await db.StockJobs.Where(x => x.Status == "queued" && methods.Contains(x.Method)).OrderBy(x => x.CreatedAt).FirstOrDefaultAsync(ct);
            if (job is not null) { job.Status="running"; job.StartedAt=now; job.LeaseUntil=now.AddSeconds(90); job.LeaseToken=Guid.NewGuid(); }
        }
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct); return job;
    }
    public async Task<bool> Heartbeat(Guid id, Guid token, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); await Lock(ct); await Expire(ct, pruneHistory: false);
        var now = _clock.UtcNow;
        var job = await db.StockJobs.SingleOrDefaultAsync(x => x.Id == id && x.LeaseToken == token && x.Status == "running", ct);
        if (job is null) return false;
        job.LeaseUntil = now.AddSeconds(90);
        var worker = await db.StockWorkerStates.SingleOrDefaultAsync(x => x.Id == 1, ct);
        if (worker is not null) worker.LastSeen = now;
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct); return true;
    }
    public async Task<bool> Complete(Guid id, Guid token, string? report, string? error, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); await Lock(ct); await Expire(ct);
        var now = _clock.UtcNow;
        var job = await db.StockJobs.SingleOrDefaultAsync(x => x.Id == id && x.LeaseToken == token && x.Status == "running", ct);
        if (job is null) return false;
        job.Status = report is null ? "failed" : "completed"; job.Report = report; job.ErrorCode = report is null ? error : null;
        job.FinishedAt = now; job.LeaseToken = null; job.LeaseUntil = null;
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct); return true;
    }
    public async Task<bool> Cancel(string owner, Guid id, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); await Lock(ct);
        var n = await db.StockJobs.Where(x => x.OwnerId == owner && x.Id == id && x.Status == "queued")
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "cancelled").SetProperty(x => x.FinishedAt, _clock.UtcNow), ct);
        await tx.CommitAsync(ct); return n == 1;
    }
}
