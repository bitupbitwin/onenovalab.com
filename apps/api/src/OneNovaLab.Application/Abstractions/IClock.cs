namespace OneNovaLab.Application.Abstractions;

/// <summary>
/// 时间抽象。所有时间一律 UTC（技术实施方案 §6.1）。
/// 直接调用 <c>DateTimeOffset.UtcNow</c> 会让时间相关逻辑无法测试，一律走本接口。
/// </summary>
public interface IClock
{
    DateTimeOffset UtcNow { get; }
}

public sealed class SystemClock : IClock
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}
