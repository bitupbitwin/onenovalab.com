namespace OneNovaLab.Infrastructure.Stock;

// 私有工作台允许 6 位数字密码，按 IP 限流挡不住多 IP 轮换猜测。
// 全站累计：任意来源在一小时内输错 10 次，登录暂停一小时，最坏每天约 240 次尝试。
// 状态只在 API 进程内存中，单实例部署；重启 API 会清零，负责人被锁时可借此提前恢复。
public sealed class StockLoginGuard(Func<DateTimeOffset>? clock = null)
{
    public const int MaxFailures = 10;
    public static readonly TimeSpan Window = TimeSpan.FromHours(1);
    public static readonly TimeSpan LockDuration = TimeSpan.FromHours(1);

    private readonly Func<DateTimeOffset> _now = clock ?? (() => DateTimeOffset.UtcNow);
    private readonly Queue<DateTimeOffset> _failures = new();
    private readonly object _gate = new();
    private DateTimeOffset _lockedUntil = DateTimeOffset.MinValue;

    public bool IsLocked()
    {
        lock (_gate) return _now() < _lockedUntil;
    }

    public void RecordFailure()
    {
        lock (_gate)
        {
            var now = _now();
            while (_failures.Count > 0 && now - _failures.Peek() >= Window) _failures.Dequeue();
            _failures.Enqueue(now);
            if (_failures.Count < MaxFailures) return;
            _lockedUntil = now + LockDuration;
            _failures.Clear();
        }
    }

    public void RecordSuccess()
    {
        lock (_gate) _failures.Clear();
    }
}
