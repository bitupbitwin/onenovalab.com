using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using OneNovaLab.Application.Abstractions;

namespace OneNovaLab.Infrastructure.Storage;

/// <summary>
/// 阿里云 OSS 签名 URL 提供者（ADR-0010）。
///
/// 生成短时效预签名 URL，浏览器 302 跳转后直接从 OSS 下载 ——
/// 安装包字节不经过 3 Mbps 的 ECS 带宽。
///
/// 使用 OSS 的 URL 签名（HMAC-SHA1）：
///   Signature = Base64( HMAC-SHA1( AccessKeySecret, CanonicalString ) )
///   CanonicalString = VERB \n Content-MD5 \n Content-Type \n Expires \n CanonicalizedResource
/// 其中 CanonicalizedResource = /BucketName/ObjectKey[?子资源按字典序]
///
/// ⚠ **签名算法尚未对真实 Bucket 验证**（Bucket / Endpoint / AccessKey 均为 TBD）。
///   签名写错的表现是 OSS 返回 403 SignatureDoesNotMatch，本地无法伪造验证。
///   首次接入真实 Bucket 时必须实际下载一次确认。
/// </summary>
public sealed class AliyunOssDownloadTicketProvider(
    IOptions<ObjectStorageOptions> options,
    IClock clock) : IDownloadTicketProvider
{
    private readonly ObjectStorageOptions _options = options.Value;

    public string Kind => "oss";

    public Task<DownloadTicket> CreateAsync(
        DownloadTicketRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!_options.IsConfigured)
        {
            throw new InvalidOperationException(
                "对象存储未配置完成。请设置 OSS_ENDPOINT / OSS_BUCKET / OSS_ACCESS_KEY_ID / " +
                "OSS_ACCESS_KEY_SECRET（当前仍为空或 TBD）。");
        }

        var lifetime = request.Lifetime
                       ?? TimeSpan.FromSeconds(_options.SignedUrlLifetimeSeconds);
        var expiresAt = clock.UtcNow.Add(lifetime);
        var expires = expiresAt.ToUnixTimeSeconds();

        var objectKey = NormalizeObjectKey(request.StoragePath);

        // 强制浏览器下载并使用正确文件名。该参数是子资源，必须参与签名。
        var disposition = BuildContentDisposition(request.FileName);
        var subResource = "response-content-disposition=" + disposition;

        var canonicalizedResource =
            $"/{_options.Bucket}/{objectKey}?{subResource}";

        var canonicalString = string.Join('\n',
            "GET",
            string.Empty,             // Content-MD5
            string.Empty,             // Content-Type
            expires.ToString(CultureInfo.InvariantCulture),
            canonicalizedResource);

        var signature = Sign(canonicalString, _options.AccessKeySecret);

        // ⚠ 必须用公网 Endpoint：URL 交给用户浏览器，浏览器到不了 -internal。
        // 内网 Endpoint 只用于服务端操作（EffectiveServerEndpoint）。
        // 配置了自定义下载域名时用它（.apk 只能从自定义域名下载）。
        var scheme = _options.UseHttps ? "https" : "http";
        var url =
            $"{scheme}://{_options.EffectivePublicHost}/{Uri.EscapeDataString(objectKey).Replace("%2F", "/", StringComparison.Ordinal)}" +
            $"?response-content-disposition={Uri.EscapeDataString(disposition)}" +
            $"&OSSAccessKeyId={Uri.EscapeDataString(_options.AccessKeyId)}" +
            $"&Expires={expires.ToString(CultureInfo.InvariantCulture)}" +
            $"&Signature={Uri.EscapeDataString(signature)}";

        return Task.FromResult(new DownloadTicket(DownloadTicketKind.Redirect, url, expiresAt));
    }

    internal static string Sign(string canonicalString, string accessKeySecret)
    {
        var key = Encoding.UTF8.GetBytes(accessKeySecret);
        var data = Encoding.UTF8.GetBytes(canonicalString);
        return Convert.ToBase64String(HMACSHA1.HashData(key, data));
    }

    internal static string NormalizeObjectKey(string storagePath)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(storagePath);

        var key = storagePath.Replace('\\', '/').TrimStart('/');

        // Object Key 不允许出现 ../，否则可能被构造成指向其他前缀的对象
        if (key.Split('/').Any(segment => segment is ".." or "."))
            throw new InvalidOperationException($"非法的 Object Key：{storagePath}");

        return key;
    }

    /// <summary>
    /// 构造 Content-Disposition。文件名可能含中文或空格，
    /// 用 RFC 5987 的 filename* 保证各浏览器都能拿到正确名字。
    /// </summary>
    internal static string BuildContentDisposition(string fileName)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(fileName);

        // 去掉路径分隔符与引号，防止头注入
        var safe = fileName
            .Replace('\\', '_')
            .Replace('/', '_')
            .Replace("\"", string.Empty, StringComparison.Ordinal)
            .Replace("\r", string.Empty, StringComparison.Ordinal)
            .Replace("\n", string.Empty, StringComparison.Ordinal);

        var asciiFallback = new string(safe.Where(char.IsAscii).ToArray());
        if (string.IsNullOrWhiteSpace(asciiFallback))
        {
            asciiFallback = "download";
        }

        return $"attachment; filename=\"{asciiFallback}\"; filename*=UTF-8''{Uri.EscapeDataString(safe)}";
    }
}
