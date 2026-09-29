namespace OneNovaLab.Domain.Modules.Ops;

/// <summary>匿名 AI 生成配额。只保存每日作用域与加盐指纹，不保存原始 IP。</summary>
public sealed class AiQuotaUsage
{
    public DateOnly Day { get; set; }
    public string Scope { get; set; } = string.Empty;
    public string Fingerprint { get; set; } = string.Empty;
    public int Count { get; set; }
}
