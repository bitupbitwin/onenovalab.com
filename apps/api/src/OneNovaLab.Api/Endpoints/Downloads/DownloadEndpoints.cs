using System.Text.RegularExpressions;
using OneNovaLab.Application.Abstractions;

namespace OneNovaLab.Api.Endpoints.Downloads;

/// <summary>
/// 安装包下载（ADR-0010）。PathBase 为 /api，因此对外路径是：
///   GET /api/v1/downloads/assets/{slug}/{version}/{fileName}
///
/// API 只签发票据、绝不代理字节：生产返回 302 到 OSS 短时效签名 URL。
///
/// M1 的 catalog.product_assets 表建好之前，资产由路径本身定位：
/// OSS 对象固定在 downloads/&lt;slug&gt;/&lt;version&gt;/&lt;fileName&gt;
/// （docs/runbook/publish-a-release.md §3）。三段都经白名单正则校验，
/// 且只能落在 downloads/ 前缀下 —— 调用方无法借此签出 Bucket 里的任意对象。
/// 接入数据库后只需把这里换成按 assetId 查表，前端链接格式不变。
/// </summary>
public static partial class DownloadEndpoints
{
    public const string RateLimitPolicy = "downloads";
    public const string ObjectPrefix = "downloads/";

    public static IEndpointRouteBuilder MapDownloadEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/v1/downloads/assets/{slug}/{version}/{fileName}", CreateTicketAsync)
            .WithName("DownloadAsset")
            .WithSummary("申请安装包下载票据，302 到对象存储")
            .WithTags("Downloads")
            .AllowAnonymous()
            .RequireRateLimiting(RateLimitPolicy);

        return app;
    }

    internal static async Task<IResult> CreateTicketAsync(
        string slug,
        string version,
        string fileName,
        IDownloadTicketProvider provider,
        HttpContext http,
        ILoggerFactory loggerFactory,
        CancellationToken cancellationToken)
    {
        if (!IsValidAsset(slug, version, fileName))
        {
            return Results.NotFound();
        }

        DownloadTicket ticket;
        try
        {
            ticket = await provider.CreateAsync(
                new DownloadTicketRequest
                {
                    StoragePath = $"{ObjectPrefix}{slug}/{version}/{fileName}",
                    FileName = fileName,
                },
                cancellationToken);
        }
        catch (InvalidOperationException ex)
        {
            // 对象存储未配置：属于运维状态而非客户端错误，如实返回 503
            loggerFactory.CreateLogger(typeof(DownloadEndpoints))
                .LogError(ex, "下载票据签发失败：{Slug}/{Version}/{FileName}", slug, version, fileName);
            return Results.Problem(
                title: "下载服务暂不可用",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        // 签名 URL 只有几分钟有效，绝不能被任何一层缓存
        http.Response.Headers.CacheControl = "no-store";

        if (ticket.Kind == DownloadTicketKind.InternalAccel)
        {
            http.Response.Headers["X-Accel-Redirect"] = ticket.Location;
            return Results.Empty;
        }

        return Results.Redirect(ticket.Location);
    }

    internal static bool IsValidAsset(string slug, string version, string fileName) =>
        SlugPattern().IsMatch(slug)
        && VersionPattern().IsMatch(version)
        && FileNamePattern().IsMatch(fileName)
        && !fileName.Contains("..", StringComparison.Ordinal);

    /// <summary>产品 slug：小写字母数字，以单个连字符分隔（产品注册表）。</summary>
    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex SlugPattern();

    /// <summary>1.2 ~ 1.2.3.4，可带预发布后缀。</summary>
    [GeneratedRegex("^[0-9]+(\\.[0-9]+){1,3}(-[0-9A-Za-z.]+)?$")]
    private static partial Regex VersionPattern();

    /// <summary>ASCII 文件名（publish-a-release.md §2 的命名规则），不含路径分隔符。</summary>
    [GeneratedRegex("^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")]
    private static partial Regex FileNamePattern();
}
