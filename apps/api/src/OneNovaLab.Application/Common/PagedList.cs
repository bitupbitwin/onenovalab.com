namespace OneNovaLab.Application.Common;

/// <summary>
/// 分页响应包络。单资源响应不加包络（技术实施方案 §8.1）。
/// </summary>
public sealed record PagedList<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    long Total)
{
    public int TotalPages => PageSize <= 0 ? 0 : (int)Math.Ceiling(Total / (double)PageSize);

    public static PagedList<T> Empty(int page, int pageSize) =>
        new([], page, pageSize, 0);
}

/// <summary>分页请求参数。<see cref="PageSize"/> 上限由 <see cref="MaxPageSize"/> 强制。</summary>
public sealed record PageRequest
{
    public const int MaxPageSize = 100;
    public const int DefaultPageSize = 20;

    public int Page { get; init; } = 1;

    public int PageSize { get; init; } = DefaultPageSize;

    public PageRequest Normalized() => this with
    {
        Page = Page < 1 ? 1 : Page,
        PageSize = PageSize is < 1 or > MaxPageSize ? DefaultPageSize : PageSize,
    };

    public int Skip => (Page - 1) * PageSize;
}
