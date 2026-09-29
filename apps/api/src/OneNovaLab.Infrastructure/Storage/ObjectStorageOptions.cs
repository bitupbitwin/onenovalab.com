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

    /// <summary>
    /// 公网 Endpoint，例如 oss-cn-shanghai.aliyuncs.com。
    ///
    /// ⚠ **签名下载 URL 必须使用本字段**：URL 是发给用户浏览器的，
    /// 浏览器在公网，到不了内网 Endpoint。
    /// </summary>
    public string Endpoint { get; set; } = string.Empty;

    /// <summary>
    /// 内网 Endpoint，例如 oss-cn-shanghai-internal.aliyuncs.com。
    ///
    /// 仅供**服务端**在同地域 ECS 上直接操作 OSS 时使用（上传、删除、HEAD 校验）：
    /// 走内网不计公网流量，也不占用 3 Mbps 带宽。
    /// 留空则回退到公网 Endpoint（例如开发机上没有内网可达性）。
    ///
    /// OSS V1 签名只覆盖 /bucket/key，不含 Host，因此同一签名对两个 Endpoint 都有效。
    /// </summary>
    public string InternalEndpoint { get; set; } = string.Empty;

    /// <summary>服务端操作实际使用的 Endpoint。</summary>
    public string EffectiveServerEndpoint =>
        string.IsNullOrWhiteSpace(InternalEndpoint) ? Endpoint : InternalEndpoint;

    /// <summary>
    /// 可选的自定义下载域名（仅主机名），例如 dl.onenovalab.com。
    ///
    /// 该域名须已在 OSS「域名管理」绑定到本 Bucket 并托管 HTTPS 证书。
    /// OSS 在默认域名 *.aliyuncs.com 上禁止下载 .apk（ApkDownloadForbidden），
    /// 自定义域名不受此限制。签名不变：CanonicalizedResource 仍是 /bucket/key。
    /// 留空则使用 {Bucket}.{Endpoint}。
    /// </summary>
    public string PublicHost { get; set; } = string.Empty;

    /// <summary>签名下载 URL 实际使用的主机名。</summary>
    public string EffectivePublicHost =>
        string.IsNullOrWhiteSpace(PublicHost) ? $"{Bucket}.{Endpoint}" : PublicHost.Trim().TrimEnd('/');

    /// <summary>Bucket 名称。必须为私有权限且开启阻止公共访问。</summary>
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
