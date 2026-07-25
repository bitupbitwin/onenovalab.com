using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using OneNovaLab.Application.Abstractions;

namespace OneNovaLab.Infrastructure.Persistence;

/// <summary>
/// 设计时工厂，供 <c>dotnet ef migrations</c> 使用。
///
/// 生成迁移不需要能真正连上数据库，只需要一个合法的连接串来确定 provider。
/// 优先读 DATABASE_URL，未设置时用占位串，这样在没有本地 PostgreSQL 的
/// 开发机上也能生成迁移。
/// </summary>
public sealed class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    private const string PlaceholderConnectionString =
        "Host=localhost;Port=5432;Database=onenovalab;Username=postgres;Password=postgres";

    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("DATABASE_URL") is { Length: > 0 } url
            ? NpgsqlConnectionStringBuilderExtensions.FromUrlOrRaw(url)
            : PlaceholderConnectionString;

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connectionString, npgsql =>
                npgsql.MigrationsHistoryTable("__ef_migrations_history", AppDbContext.SchemaOps))
            .UseSnakeCaseNamingConvention()
            .Options;

        return new AppDbContext(options, new SystemClock());
    }
}
