namespace OneNovaLab.Application.Abstractions;

/// <summary>
/// 下载票据提供者（ADR-0010）。
///
/// API 只负责鉴权、记账与「申请一张票据」，**绝不代理安装包内容** ——
/// 生产服务器带宽仅 3 Mbps，本机直传会让下载与网站可用性互相拖垮。
///
/// 实现按 <c>OBJECT_STORAGE_PROVIDER</c> 选择：
///   aliyun-oss → 返回 OSS 短时效签名 URL（302 重定向，字节不经 ECS）
///   local      → 返回 Nginx X-Accel-Redirect 内部路径（仅本地开发与小文件验证）
/// </summary>
public interface IDownloadTicketProvider
{
    /// <summary>对应 <c>catalog.product_assets.storage_kind</c>。</summary>
    string Kind { get; }

    Task<DownloadTicket> CreateAsync(
        DownloadTicketRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record DownloadTicketRequest
{
    /// <summary>OSS Object Key，或 local 模式下相对于下载根目录的路径。</summary>
    public required string StoragePath { get; init; }

    /// <summary>对外呈现的文件名，用于 Content-Disposition。</summary>
    public required string FileName { get; init; }

    /// <summary>签名有效期。仅保护「发起」下载；传输开始后不会因过期中断。</summary>
    public TimeSpan? Lifetime { get; init; }
}

public enum DownloadTicketKind
{
    /// <summary>302 跳转到 <see cref="DownloadTicket.Location"/>（OSS 签名 URL）。</summary>
    Redirect = 0,

    /// <summary>返回 <c>X-Accel-Redirect</c> 头，由 Nginx 传输字节。</summary>
    InternalAccel = 1,
}

public sealed record DownloadTicket(
    DownloadTicketKind Kind,
    string Location,
    DateTimeOffset? ExpiresAt);
