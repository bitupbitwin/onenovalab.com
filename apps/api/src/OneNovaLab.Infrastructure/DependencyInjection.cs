using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Infrastructure.Email;
using OneNovaLab.Infrastructure.Persistence;
using OneNovaLab.Infrastructure.Security;
using OneNovaLab.Infrastructure.Storage;

namespace OneNovaLab.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddSingleton<IClock, SystemClock>();

        services.AddDbContext<AppDbContext>(options =>
        {
            options.UseNpgsql(
                    ResolveConnectionString(configuration),
                    npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", AppDbContext.SchemaOps))
                .UseSnakeCaseNamingConvention();
        });

        services.Configure<LocalStorageOptions>(o =>
        {
            o.DownloadsRoot = configuration["STORAGE_LOCAL_DOWNLOADS_ROOT"] ?? "/srv/downloads";
            o.AccelPrefix = configuration["STORAGE_ACCEL_PREFIX"] ?? "/internal-downloads/";
        });
        services.AddSingleton<IFileStorage, LocalFileStorage>();

        // MVP 固定为 Null 实现（D-06）。接入服务商时按 EMAIL_SENDER_KIND 分派。
        services.AddSingleton<IEmailSender, NullEmailSender>();

        services.AddSingleton(new Pbkdf2PasswordHasher());

        return services;
    }

    public static string ResolveConnectionString(IConfiguration configuration)
    {
        var raw = configuration["DATABASE_URL"]
                  ?? configuration.GetConnectionString("Default")
                  ?? throw new InvalidOperationException(
                      "未配置数据库连接。请设置环境变量 DATABASE_URL（见 deployment/env/.env.example）。");

        return NpgsqlConnectionStringBuilderExtensions.FromUrlOrRaw(raw);
    }
}
