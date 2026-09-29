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

        // 对象存储与下载票据（ADR-0010）。
        // 生产用 OSS 签名 URL，安装包字节不经过 3 Mbps 的 ECS 带宽；
        // local 仅供开发与小文件验证。
        var storageProvider = configuration["OBJECT_STORAGE_PROVIDER"] ?? ObjectStorageOptions.ProviderLocal;
        services.Configure<ObjectStorageOptions>(o =>
        {
            o.Provider = storageProvider;
            o.Endpoint = configuration["OSS_ENDPOINT"] ?? string.Empty;
            o.InternalEndpoint = configuration["OSS_INTERNAL_ENDPOINT"] ?? string.Empty;
            o.PublicHost = configuration["OSS_PUBLIC_HOST"] ?? string.Empty;
            o.Bucket = configuration["OSS_BUCKET"] ?? string.Empty;
            o.Region = configuration["OSS_REGION"] ?? "cn-shanghai";
            o.AccessKeyId = configuration["OSS_ACCESS_KEY_ID"] ?? string.Empty;
            o.AccessKeySecret = configuration["OSS_ACCESS_KEY_SECRET"] ?? string.Empty;
            if (int.TryParse(configuration["OSS_SIGNED_URL_LIFETIME_SECONDS"], out var lifetime) && lifetime > 0)
            {
                o.SignedUrlLifetimeSeconds = lifetime;
            }
        });

        if (string.Equals(storageProvider, ObjectStorageOptions.ProviderAliyunOss, StringComparison.OrdinalIgnoreCase))
        {
            services.AddSingleton<IDownloadTicketProvider, AliyunOssDownloadTicketProvider>();
        }
        else
        {
            services.AddSingleton<IDownloadTicketProvider, LocalAccelDownloadTicketProvider>();
        }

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
