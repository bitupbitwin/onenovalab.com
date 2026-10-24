using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace OneNovaLab.Infrastructure.Learn;

/// <summary>
/// 学习进度的入参校验（ADR-0019）。只收「模块 slug → 若干个 localStorage 键值」，
/// 不认识具体模块：哪些键要同步由前端注册表决定，这里只管形状与体积。
/// </summary>
public static partial class LearnProgressRules
{
    public const int MaxBytes = 256 * 1024;
    public const int MaxKeys = 8;
    /// <summary>客户端时钟最多允许比服务器快这么多；再快就拒收，免得一台时钟错乱的设备永远「最新」。</summary>
    public static readonly TimeSpan MaxClockSkew = TimeSpan.FromMinutes(5);

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex SlugPattern();

    [GeneratedRegex("^[A-Za-z0-9:_.-]{1,64}$")]
    private static partial Regex KeyPattern();

    public static bool IsValidSlug(string? slug) =>
        slug is { Length: > 0 and <= 40 } && SlugPattern().IsMatch(slug);

    /// <summary>合法时返回规范化后的 JSON 字符串，不合法返回 null。</summary>
    public static string? Normalize(JsonElement data)
    {
        if (data.ValueKind != JsonValueKind.Object) return null;
        var values = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach (var property in data.EnumerateObject())
        {
            if (values.Count >= MaxKeys || !KeyPattern().IsMatch(property.Name)) return null;
            if (property.Value.ValueKind != JsonValueKind.String) return null;
            values[property.Name] = property.Value.GetString()!;
        }
        var json = JsonSerializer.Serialize(values);
        return Encoding.UTF8.GetByteCount(json) <= MaxBytes ? json : null;
    }

    public static bool IsAcceptableModifiedAt(DateTimeOffset modifiedAt, DateTimeOffset now) =>
        modifiedAt > new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero) && modifiedAt <= now + MaxClockSkew;
}
