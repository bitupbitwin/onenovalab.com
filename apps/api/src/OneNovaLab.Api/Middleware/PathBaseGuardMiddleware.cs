namespace OneNovaLab.Api.Middleware;

/// <summary>
/// PathBase 守卫。
///
/// <c>UsePathBase</c> 只在请求带前缀时剥离，不带前缀的请求会继续向下匹配 ——
/// 结果是 <c>/api/health</c> 和 <c>/health</c> 同时可用。这让「容器内外路径完全一致」
/// 的契约（ADR-0006）出现例外，也意味着调用方可能无意中依赖上不带前缀的路径。
///
/// 本中间件把契约变成强制：配置了 PathBase 时，不带该前缀的请求一律 404。
/// PathBase 为空（迁移到独立子域名后）时自动跳过。
/// </summary>
public static class PathBaseGuardMiddleware
{
    public static IApplicationBuilder UsePathBaseGuard(this IApplicationBuilder app, string pathBase)
    {
        if (string.IsNullOrEmpty(pathBase))
        {
            return app;
        }

        return app.Use(async (context, next) =>
        {
            if (!context.Request.Path.StartsWithSegments(pathBase, StringComparison.OrdinalIgnoreCase))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }

            await next();
        });
    }
}
