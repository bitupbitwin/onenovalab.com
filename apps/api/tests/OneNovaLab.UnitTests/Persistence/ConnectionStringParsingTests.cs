using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.UnitTests.Persistence;

public class ConnectionStringParsingTests
{
    [Fact]
    public void FromUrlOrRaw_ParsesPostgresUrl()
    {
        var result = NpgsqlConnectionStringBuilderExtensions.FromUrlOrRaw(
            "postgres://onenova:secret@onenova-postgres:5432/onenovalab");

        Assert.Contains("Host=onenova-postgres", result, StringComparison.Ordinal);
        Assert.Contains("Port=5432", result, StringComparison.Ordinal);
        Assert.Contains("Database=onenovalab", result, StringComparison.Ordinal);
        Assert.Contains("Username=onenova", result, StringComparison.Ordinal);
    }

    [Fact]
    public void FromUrlOrRaw_PassesThroughKeywordConnectionString()
    {
        const string raw = "Host=localhost;Database=onenovalab;Username=postgres;Password=postgres";

        Assert.Equal(raw, NpgsqlConnectionStringBuilderExtensions.FromUrlOrRaw(raw));
    }

    [Fact]
    public void FromUrlOrRaw_UnescapesPasswordSpecialCharacters()
    {
        // 运维生成的密码常含 / + = 等字符，URL 中会被百分号编码
        var result = NpgsqlConnectionStringBuilderExtensions.FromUrlOrRaw(
            "postgres://onenova:p%40ss%2Fword@db:5432/onenovalab");

        Assert.Contains("p@ss/word", result, StringComparison.Ordinal);
    }

    [Fact]
    public void FromUrlOrRaw_AppliesQueryStringOverrides()
    {
        var result = NpgsqlConnectionStringBuilderExtensions.FromUrlOrRaw(
            "postgres://onenova:secret@db:5432/onenovalab?Maximum%20Pool%20Size=20");

        Assert.Contains("Maximum Pool Size=20", result, StringComparison.Ordinal);
    }

    [Fact]
    public void Redact_MasksPassword()
    {
        var redacted = NpgsqlConnectionStringBuilderExtensions.Redact(
            "Host=db;Database=onenovalab;Username=onenova;Password=super-secret");

        Assert.DoesNotContain("super-secret", redacted, StringComparison.Ordinal);
        Assert.Contains("***", redacted, StringComparison.Ordinal);
    }

    [Fact]
    public void FromUrlOrRaw_RejectsEmptyInput()
    {
        Assert.Throws<ArgumentException>(() => NpgsqlConnectionStringBuilderExtensions.FromUrlOrRaw("  "));
    }
}
