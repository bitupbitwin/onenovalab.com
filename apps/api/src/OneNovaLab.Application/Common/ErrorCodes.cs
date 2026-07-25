namespace OneNovaLab.Application.Common;

/// <summary>
/// 稳定错误码。前端按 code 分支，不依赖文案。
/// 新增错误码必须同步登记到 技术实施方案 §8.1。
/// </summary>
public static class ErrorCodes
{
    public const string ValidationFailed = "VALIDATION_FAILED";
    public const string Unauthorized = "UNAUTHORIZED";
    public const string Forbidden = "FORBIDDEN";
    public const string NotFound = "NOT_FOUND";
    public const string Conflict = "CONFLICT";
    public const string RateLimited = "RATE_LIMITED";

    public const string InvalidCredentials = "INVALID_CREDENTIALS";
    public const string AccountLocked = "ACCOUNT_LOCKED";
    public const string PasswordChangeRequired = "PASSWORD_CHANGE_REQUIRED";
    public const string TokenExpired = "TOKEN_EXPIRED";
    public const string TokenReused = "TOKEN_REUSED";

    public const string SlugAlreadyExists = "SLUG_ALREADY_EXISTS";
    public const string AssetUnavailable = "ASSET_UNAVAILABLE";
    public const string FileTooLarge = "FILE_TOO_LARGE";
    public const string HashMismatch = "HASH_MISMATCH";

    public const string InternalError = "INTERNAL_ERROR";
}
