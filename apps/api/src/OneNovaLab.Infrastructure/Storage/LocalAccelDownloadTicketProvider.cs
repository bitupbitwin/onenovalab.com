using Microsoft.Extensions.Options;
using OneNovaLab.Application.Abstractions;

namespace OneNovaLab.Infrastructure.Storage;

/// <summary>
/// 本地磁盘下载票据：返回 Nginx <c>X-Accel-Redirect</c> 内部路径。
///
/// ⚠ **仅用于本地开发与小文件验证**（ADR-0010）。
///   生产带宽 3 Mbps，本机直传安装包会占满全站带宽 ——
///   正式下载中心必须使用 OSS 签名 URL。
/// </summary>
public sealed class LocalAccelDownloadTicketProvider(
    IOptions<LocalStorageOptions> options) : IDownloadTicketProvider
{
    private readonly LocalStorageOptions _options = options.Value;

    public string Kind => "local";

    public Task<DownloadTicket> CreateAsync(
        DownloadTicketRequest request,
        CancellationToken cancellationToken = default)
    {
        var relativePath = AliyunOssDownloadTicketProvider.NormalizeObjectKey(request.StoragePath);
        var location = _options.AccelPrefix.TrimEnd('/') + "/" + relativePath;

        // X-Accel-Redirect 无时效概念：Nginx 直接读文件，不存在过期
        return Task.FromResult(new DownloadTicket(DownloadTicketKind.InternalAccel, location, null));
    }
}
