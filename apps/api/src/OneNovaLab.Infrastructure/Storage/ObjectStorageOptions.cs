namespace OneNovaLab.Infrastructure.Storage;

/// <summary>
/// 对象存储配置（ADR-0010）。
///
/// ⚠ Endpoint 与 Bucket 当前为 TBD —— 待产品负责人在阿里云控制台创建后提供，
///   不得猜测填写。AccessKey 只经环境变量 / Secret 注入，绝不入 Git。
/// </summary>
public sealed class ObjectStorageOptions
{
    public const string ProviderAliyunOss = "aliyun-oss";
    public const string ProviderLocal = "local";

    /// <summary><c>aliyun-oss</c> | <c>local</c>。</summary>
    public string Provider { get; set; } = ProviderLocal;

    /// <summary>例如 oss-cn-shanghai.aliyuncs.com。**TBD**。</summary>
    public string Endpoint { get; set; } = string.Empty;

    /// <summary>Bucket 名称。**TBD**。Bucket 必须为私有权限。</summary>
    public string Bucket { get; set; } = string.Empty;

    public string Region { get; set; } = "cn-shanghai";

    /// <summary>[SECRET] 建议使用仅授权本 Bucket 的 RAM 子账号，不要用主账号。</summary>
    public string AccessKeyId { get; set; } = string.Empty;

    /// <summary>[SECRET]</summary>
    public string AccessKeySecret { get; set; } = string.Empty;

    /// <summary>签名 URL 有效期（秒）。仅保护发起下载，传输开始后不受影响。</summary>
    public int SignedUrlLifetimeSeconds { get; set; } = 300;

    /// <summary>是否使用 HTTPS 访问 OSS。生产必须为 true。</summary>
    public bool UseHttps { get; set; } = true;

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Endpoint)
        && !string.IsNullOrWhiteSpace(Bucket)
        && !string.IsNullOrWhiteSpace(AccessKeyId)
        && !string.IsNullOrWhiteSpace(AccessKeySecret)
        && !IsPlaceholder(Endpoint)
        && !IsPlaceholder(Bucket);

    /// <summary>把「配置项还没填」和「填了个占位符」当作同一件事，避免带着 TBD 上线。</summary>
    private static bool IsPlaceholder(string value) =>
        value.Equals("TBD", StringComparison.OrdinalIgnoreCase)
        || value.Equals("CHANGE_ME", StringComparison.OrdinalIgnoreCase);
}
