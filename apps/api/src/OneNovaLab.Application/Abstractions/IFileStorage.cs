namespace OneNovaLab.Application.Abstractions;

/// <summary>
/// 文件存储抽象。MVP 只有本地磁盘实现（D-09）；
/// 安装包总量增长后切换到阿里云 OSS 或火山引擎 TOS，只增加实现。
/// </summary>
public interface IFileStorage
{
    /// <summary>存储类型标识，对应 <c>catalog.product_assets.storage_kind</c>。</summary>
    string Kind { get; }

    Task<StoredFile> SaveAsync(
        string relativePath,
        Stream content,
        CancellationToken cancellationToken = default);

    Task<bool> ExistsAsync(string relativePath, CancellationToken cancellationToken = default);

    Task DeleteAsync(string relativePath, CancellationToken cancellationToken = default);

    /// <summary>
    /// 计算已存在文件的 SHA-256。哈希一律由服务端计算，不信任客户端提交的值（蓝图 §16）。
    /// </summary>
    Task<string> ComputeSha256Async(string relativePath, CancellationToken cancellationToken = default);

    /// <summary>
    /// 供 Nginx <c>X-Accel-Redirect</c> 使用的内部路径。
    /// API 只做鉴权与记账，字节由 Nginx 传输（技术实施方案 §7.4）。
    /// </summary>
    string GetInternalRedirectPath(string relativePath);
}

public sealed record StoredFile(string RelativePath, long SizeBytes, string Sha256);
