using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using OneNovaLab.Application.Common;

namespace OneNovaLab.Api.Middleware;

/// <summary>
/// 全局异常 → RFC 7807 ProblemDetails（技术实施方案 §8.1）。
///
/// 可预期的业务失败用 <see cref="AppException"/> 抛出并携带稳定错误码；
/// 其余异常一律按 500 返回，且**不向客户端泄露异常细节**，只留 traceId 供比对日志。
/// </summary>
public sealed class ProblemDetailsExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<ProblemDetailsExceptionHandler> logger) : IExceptionHandler
{
    /// <summary>
    /// RFC 7807 的 <c>type</c> 是**错误类型的稳定标识符**，不是「本次请求的服务器地址」。
    /// 同一种错误在开发、预发、生产必须是同一个 URI，否则按 type 分支的客户端会在
    /// 换环境后失效。因此这里刻意写死，**不得改为从 NEXT_PUBLIC_SITE_URL 之类的
    /// 环境变量拼接** —— 那与「禁止硬编码域名」要解决的问题不是同一件事。
    /// </summary>
    private const string ErrorTypeBase = "https://onenovalab.com/errors/";

    /// <summary>Nginx 约定的「客户端主动断开」状态码，ASP.NET Core 的 StatusCodes 未定义。</summary>
    private const int StatusClientClosedRequest = 499;

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = httpContext.TraceIdentifier;

        var (statusCode, code, title, detail, errors) = exception switch
        {
            AppException app => (
                app.StatusCode,
                app.Code,
                TitleFor(app.Code),
                app.Message,
                app.Errors),
            BadHttpRequestException => (
                StatusCodes.Status400BadRequest,
                ErrorCodes.ValidationFailed,
                "请求格式不正确",
                "无法解析请求内容。",
                null),
            OperationCanceledException => (
                StatusClientClosedRequest,
                ErrorCodes.InternalError,
                "请求已取消",
                "客户端提前断开了连接。",
                null),
            _ => (
                StatusCodes.Status500InternalServerError,
                ErrorCodes.InternalError,
                "服务器内部错误",
                "请求处理失败，请稍后重试。",
                null),
        };

        if (statusCode >= StatusCodes.Status500InternalServerError)
        {
            logger.LogError(exception, "未处理异常。traceId={TraceId} path={Path}", traceId, httpContext.Request.Path);
        }
        else
        {
            logger.LogInformation(
                "业务失败 {Code}。traceId={TraceId} path={Path} message={Message}",
                code, traceId, httpContext.Request.Path, exception.Message);
        }

        // 客户端已断开时写响应没有意义，也会掩盖真实的取消原因
        if (httpContext.Response.HasStarted)
        {
            return false;
        }

        httpContext.Response.StatusCode = statusCode;
        httpContext.Response.Headers["X-Trace-Id"] = traceId;

        var problemDetails = new ProblemDetails
        {
            Type = ErrorTypeBase + code.ToLowerInvariant().Replace('_', '-'),
            Title = title,
            Status = statusCode,
            Detail = detail,
            Instance = httpContext.Request.Path,
        };

        problemDetails.Extensions["code"] = code;
        problemDetails.Extensions["traceId"] = traceId;
        if (errors is not null)
        {
            problemDetails.Extensions["errors"] = errors;
        }

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = problemDetails,
            Exception = exception,
        });
    }

    private static string TitleFor(string code) => code switch
    {
        ErrorCodes.ValidationFailed => "请求参数校验失败",
        ErrorCodes.Unauthorized => "未认证",
        ErrorCodes.Forbidden => "无权限",
        ErrorCodes.NotFound => "资源不存在",
        ErrorCodes.Conflict => "资源冲突",
        ErrorCodes.RateLimited => "请求过于频繁",
        _ => "请求失败",
    };
}
