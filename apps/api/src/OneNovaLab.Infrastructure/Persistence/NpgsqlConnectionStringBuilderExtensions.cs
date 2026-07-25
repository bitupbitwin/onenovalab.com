using System.Globalization;
using Npgsql;

namespace OneNovaLab.Infrastructure.Persistence;

/// <summary>
/// 连接串解析。
///
/// 运维侧的 <c>DATABASE_URL</c> 使用 URL 形式
/// （<c>postgres://user:pass@host:5432/db</c>，见命名词典 §6），
/// 而 Npgsql 需要关键字形式。这里做一次转换，让运维配置保持简洁统一，
/// 同时仍允许直接传入关键字形式的连接串。
/// </summary>
public static class NpgsqlConnectionStringBuilderExtensions
{
    public static string FromUrlOrRaw(string value)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(value);

        if (!value.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !value.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            // 已经是关键字形式，原样返回
            return value;
        }

        var uri = new Uri(value);
        var userInfo = uri.UserInfo.Split(':', 2);

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort ? 5432 : uri.Port,
            Database = uri.AbsolutePath.TrimStart('/'),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
        };

        // 允许通过 query string 覆盖，例如 ?sslmode=require&maxpoolsize=20
        var query = System.Web.HttpUtility.ParseQueryString(uri.Query);
        foreach (var key in query.AllKeys)
        {
            if (key is { Length: > 0 } && query[key] is { } queryValue)
            {
                builder[key] = queryValue;
            }
        }

        return builder.ToString();
    }

    /// <summary>把连接串中的密码替换为掩码，用于日志输出。</summary>
    public static string Redact(string connectionString)
    {
        try
        {
            var builder = new NpgsqlConnectionStringBuilder(connectionString);
            if (!string.IsNullOrEmpty(builder.Password))
            {
                builder.Password = "***";
            }

            return builder.ToString();
        }
        catch (ArgumentException)
        {
            return string.Create(CultureInfo.InvariantCulture, $"<unparsable connection string>");
        }
    }
}
