namespace OneNovaLab.Domain.Modules.Learn;

/// <summary>
/// 站长本人的学习模块进度（ADR-0019）。一个模块一行。
/// 网站不开放注册，只有站长能登录，因此没有用户列；将来真要多人使用必须先加用户列并重新做合规评估。
/// </summary>
public sealed class LearnProgress
{
    public string ModuleSlug { get; set; } = string.Empty;

    /// <summary>该模块在浏览器 localStorage 里的键值，JSON 对象 { "键": "值" }，原样存取。</summary>
    public string Data { get; set; } = "{}";

    /// <summary>客户端记录的最后修改时间。「以最后一次修改为准」比较的就是它。</summary>
    public DateTimeOffset ModifiedAt { get; set; }

    /// <summary>每次成功保存加一，客户端据此判断本机是否已经是最新。</summary>
    public int Version { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}
