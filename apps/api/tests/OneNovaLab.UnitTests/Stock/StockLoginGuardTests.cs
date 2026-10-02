using OneNovaLab.Infrastructure.Stock;

namespace OneNovaLab.UnitTests.Stock;

public class StockLoginGuardTests
{
    private DateTimeOffset _now = new(2026, 10, 2, 12, 0, 0, TimeSpan.Zero);

    private StockLoginGuard NewGuard() => new(() => _now);

    [Fact]
    public void LocksAfterTenFailuresWithinAnHour()
    {
        var guard = NewGuard();
        for (var i = 0; i < StockLoginGuard.MaxFailures - 1; i++) guard.RecordFailure();
        Assert.False(guard.IsLocked());

        guard.RecordFailure();
        Assert.True(guard.IsLocked());
    }

    [Fact]
    public void UnlocksAfterLockDuration()
    {
        var guard = NewGuard();
        for (var i = 0; i < StockLoginGuard.MaxFailures; i++) guard.RecordFailure();

        _now += StockLoginGuard.LockDuration - TimeSpan.FromSeconds(1);
        Assert.True(guard.IsLocked());
        _now += TimeSpan.FromSeconds(1);
        Assert.False(guard.IsLocked());
    }

    [Fact]
    public void FailuresOlderThanTheWindowDoNotCount()
    {
        var guard = NewGuard();
        for (var i = 0; i < StockLoginGuard.MaxFailures - 1; i++) guard.RecordFailure();

        _now += StockLoginGuard.Window;
        guard.RecordFailure();
        Assert.False(guard.IsLocked());
    }

    [Fact]
    public void SuccessClearsEarlierFailures()
    {
        var guard = NewGuard();
        for (var i = 0; i < StockLoginGuard.MaxFailures - 1; i++) guard.RecordFailure();

        guard.RecordSuccess();
        guard.RecordFailure();
        Assert.False(guard.IsLocked());
    }
}
