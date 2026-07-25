namespace OneNovaLab.Domain.Modules.Ops;

/// <summary>
/// 站点设置。键值对 + jsonb，让首页文案、导航、页脚、备案号等由后台驱动，
/// 新增配置不改前端代码（蓝图 §14.3）。
///
/// 主键是 <see cref="Key"/> 而非 uuid —— 配置项按语义键访问，没有独立 id 的意义。
/// </summary>
public class SiteSetting
{
    public required string Key { get; set; }

    /// <summary>jsonb。标量、对象、数组都放这里，避免为每种配置加列。</summary>
    public required string Value { get; set; }

    /// <summary>是否可通过 <c>GET /api/v1/site/settings</c> 公开返回。默认否。</summary>
    public bool IsPublic { get; set; }

    public string? Description { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public Guid? UpdatedBy { get; set; }
}
