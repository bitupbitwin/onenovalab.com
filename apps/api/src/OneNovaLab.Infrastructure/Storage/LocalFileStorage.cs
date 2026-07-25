using System.Security.Cryptography;
using Microsoft.Extensions.Options;
using OneNovaLab.Application.Abstractions;

namespace OneNovaLab.Infrastructure.Storage;

public sealed class LocalStorageOptions
{
    public string DownloadsRoot { get; set; } = "/srv/downloads";

    /// <summary>Nginx <c>X-Accel-Redirect</c> 的内部路径前缀，需与 nginx conf 保持一致。</summary>
    public string AccelPrefix { get; set; } = "/internal-downloads/";
}

/// <summary>
/// 本地磁盘存储（D-09）。安装包不进 Git、不进镜像，只存服务器下载目录；
/// 后续迁移到 OSS/TOS 时增加实现并切换 STORAGE_KIND。
/// </summary>
public sealed class LocalFileStorage(IOptions<LocalStorageOptions> options) : IFileStorage
{
    private readonly LocalStorageOptions _options = options.Value;

    public string Kind => "local";

    public async Task<StoredFile> SaveAsync(
        string relativePath,
        Stream content,
        CancellationToken cancellationToken = default)
    {
        var fullPath = ResolveFullPath(relativePath);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);

        await using (var target = File.Create(fullPath))
        {
            await content.CopyToAsync(target, cancellationToken);
        }

        var info = new FileInfo(fullPath);
        var sha256 = await ComputeSha256Async(relativePath, cancellationToken);

        return new StoredFile(relativePath, info.Length, sha256);
    }

    public Task<bool> ExistsAsync(string relativePath, CancellationToken cancellationToken = default) =>
        Task.FromResult(File.Exists(ResolveFullPath(relativePath)));

    public Task DeleteAsync(string relativePath, CancellationToken cancellationToken = default)
    {
        var fullPath = ResolveFullPath(relativePath);
        if (File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }

        return Task.CompletedTask;
    }

    public async Task<string> ComputeSha256Async(string relativePath, CancellationToken cancellationToken = default)
    {
        await using var stream = File.OpenRead(ResolveFullPath(relativePath));
        var hash = await SHA256.HashDataAsync(stream, cancellationToken);
        return Convert.ToHexStringLower(hash);
    }

    public string GetInternalRedirectPath(string relativePath) =>
        _options.AccelPrefix + NormalizeRelativePath(relativePath).Replace('\\', '/');

    /// <summary>
    /// 解析并校验路径。防止 <c>../</c> 穿越到下载根目录之外 ——
    /// 路径片段可能来自后台输入，必须当作不可信数据处理。
    /// </summary>
    private string ResolveFullPath(string relativePath)
    {
        var root = Path.GetFullPath(_options.DownloadsRoot);
        var combined = Path.GetFullPath(Path.Combine(root, NormalizeRelativePath(relativePath)));

        if (!combined.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.Ordinal) &&
            !string.Equals(combined, root, StringComparison.Ordinal))
        {
            throw new InvalidOperationException($"路径越界，拒绝访问下载根目录之外的位置：{relativePath}");
        }

        return combined;
    }

    private static string NormalizeRelativePath(string relativePath)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(relativePath);
        return relativePath.TrimStart('/', '\\');
    }
}
