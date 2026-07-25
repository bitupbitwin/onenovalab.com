namespace OneNovaLab.Api.Configuration;

/// <summary>
/// 运维使用干净的 UPPER_SNAKE_CASE 环境变量（命名词典 §6），
/// 在这里统一映射为强类型 Options，业务代码不直接读环境变量。
/// </summary>
public sealed class ApiOptions
{
    /// <summary>
    /// 后端原生承载的路径前缀（ADR-0006）。默认 <c>/api</c>；
    /// 迁移到独立子域名时置空即可，无需改代码。
    /// </summary>
    public string PathBase { get; init; } = "/api";

    /// <summary>Web 容器内网地址，用于 ISR 失效回调。</summary>
    public string? WebInternalBaseUrl { get; init; }

    public string? RevalidateSecret { get; init; }

    public static ApiOptions FromConfiguration(IConfiguration configuration) => new()
    {
        PathBase = Normalize(configuration["API_PATH_BASE"] ?? "/api"),
        WebInternalBaseUrl = configuration["WEB_INTERNAL_BASE_URL"],
        RevalidateSecret = configuration["REVALIDATE_SECRET"],
    };

    private static string Normalize(string value)
    {
        var trimmed = value.Trim().TrimEnd('/');
        if (trimmed.Length == 0)
        {
            return string.Empty;
        }

        return trimmed.StartsWith('/') ? trimmed : "/" + trimmed;
    }
}

public sealed class AuthOptions
{
    public string SigningKey { get; init; } = string.Empty;

    public string Issuer { get; init; } = "onenovalab";

    public string Audience { get; init; } = "onenovalab-web";

    public int AccessTokenMinutes { get; init; } = 15;

    public int RefreshTokenDays { get; init; } = 30;

    /// <summary>
    /// 生产已启用 HTTPS，应为 true；本地开发（http://127.0.0.1:8080）为 false（ADR-0008）。
    /// 不写死，由环境变量控制。
    /// </summary>
    public bool CookieSecure { get; init; }

    public string CookieSameSite { get; init; } = "Lax";

    public static AuthOptions FromConfiguration(IConfiguration configuration) => new()
    {
        SigningKey = configuration["JWT_SIGNING_KEY"] ?? string.Empty,
        Issuer = configuration["JWT_ISSUER"] ?? "onenovalab",
        Audience = configuration["JWT_AUDIENCE"] ?? "onenovalab-web",
        AccessTokenMinutes = ParseInt(configuration["ACCESS_TOKEN_MINUTES"], 15),
        RefreshTokenDays = ParseInt(configuration["REFRESH_TOKEN_DAYS"], 30),
        CookieSecure = bool.TryParse(configuration["COOKIE_SECURE"], out var secure) && secure,
        CookieSameSite = configuration["COOKIE_SAME_SITE"] ?? "Lax",
    };

    private static int ParseInt(string? value, int fallback) =>
        int.TryParse(value, out var parsed) && parsed > 0 ? parsed : fallback;
}
