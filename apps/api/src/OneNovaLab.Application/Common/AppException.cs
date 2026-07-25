namespace OneNovaLab.Application.Common;

/// <summary>
/// 业务异常。由全局异常中间件翻译为 RFC 7807 ProblemDetails。
/// 只用于「可预期」的失败；非预期异常直接抛出，统一按 500 处理。
/// </summary>
public class AppException : Exception
{
    public AppException(string code, string message, int statusCode = 400)
        : base(message)
    {
        Code = code;
        StatusCode = statusCode;
    }

    /// <summary>稳定错误码，见 <see cref="ErrorCodes"/>。</summary>
    public string Code { get; }

    public int StatusCode { get; }

    /// <summary>字段级校验错误，键为字段名。</summary>
    public IDictionary<string, string[]>? Errors { get; init; }

    public static AppException NotFound(string resource) =>
        new(ErrorCodes.NotFound, $"未找到 {resource}。", StatusCodes404);

    public static AppException Conflict(string message) =>
        new(ErrorCodes.Conflict, message, StatusCodes409);

    public static AppException Validation(IDictionary<string, string[]> errors) =>
        new(ErrorCodes.ValidationFailed, "请求参数校验失败。", StatusCodes400) { Errors = errors };

    private const int StatusCodes400 = 400;
    private const int StatusCodes404 = 404;
    private const int StatusCodes409 = 409;
}
