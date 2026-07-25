using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace OneNovaLab.Api.Endpoints.Health;

public static class HealthEndpoints
{
    /// <summary>
    /// 健康检查（技术实施方案 §8.2）。PathBase 为 /api，因此对外路径是：
    ///   GET /api/health        存活探针，不查库，供 Docker healthcheck 使用
    ///   GET /api/health/ready  就绪探针，检查数据库连通性
    /// </summary>
    public static IEndpointRouteBuilder MapHealthEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/health", () => Results.Ok(new HealthResponse("healthy")))
            .WithName("HealthLive")
            .WithSummary("存活探针")
            .WithTags("Health")
            .AllowAnonymous();

        app.MapHealthChecks("/health/ready", new HealthCheckOptions
        {
            Predicate = check => check.Tags.Contains("ready"),
            ResponseWriter = WriteReadyResponseAsync,
        }).WithTags("Health");

        return app;
    }

    private static Task WriteReadyResponseAsync(HttpContext context, HealthReport report)
    {
        context.Response.ContentType = "application/json; charset=utf-8";

        var payload = new ReadyResponse(
            report.Status == HealthStatus.Healthy ? "healthy" : "unhealthy",
            report.Entries.ToDictionary(
                entry => entry.Key,
                entry => entry.Value.Status.ToString().ToLowerInvariant()),
            (long)report.TotalDuration.TotalMilliseconds);

        return context.Response.WriteAsJsonAsync(payload);
    }
}

public sealed record HealthResponse(string Status);

public sealed record ReadyResponse(string Status, Dictionary<string, string> Checks, long DurationMs);
