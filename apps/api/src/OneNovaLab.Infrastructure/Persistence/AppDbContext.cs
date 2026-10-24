using Microsoft.EntityFrameworkCore;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Domain.Common;
using OneNovaLab.Domain.Modules.Ops;

namespace OneNovaLab.Infrastructure.Persistence;

/// <summary>
/// 统一业务库上下文。模块化单体：单库、按 schema 划分模块
/// （identity / catalog / content / ops），跨模块不做实体级 JOIN
/// （技术实施方案 §5.4、§6.2）。
///
/// 命名转换由 EFCore.NamingConventions 的 UseSnakeCaseNamingConvention 统一处理，
/// 实体保持 PascalCase，表列自动映射为 snake_case，不手写 [Column]。
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options, IClock clock) : DbContext(options)
{
    public const string SchemaIdentity = "identity";
    public const string SchemaCatalog = "catalog";
    public const string SchemaContent = "content";
    public const string SchemaOps = "ops";

    public DbSet<OneNovaLab.Domain.Modules.Stock.StockJob> StockJobs => Set<OneNovaLab.Domain.Modules.Stock.StockJob>();
    public DbSet<OneNovaLab.Domain.Modules.Stock.StockWorkerState> StockWorkerStates => Set<OneNovaLab.Domain.Modules.Stock.StockWorkerState>();

    public DbSet<SiteSetting> SiteSettings => Set<SiteSetting>();
    public DbSet<AiQuotaUsage> AiQuotaUsages => Set<AiQuotaUsage>();
    public DbSet<OneNovaLab.Domain.Modules.Learn.LearnProgress> LearnProgresses => Set<OneNovaLab.Domain.Modules.Learn.LearnProgress>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }

    public override int SaveChanges()
    {
        ApplyAuditInformation();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ApplyAuditInformation();
        return base.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// 统一维护审计列与软删除。放在这里而不是各处手写，
    /// 是为了保证任何写入路径都不会遗漏 created_at / updated_at。
    /// </summary>
    private void ApplyAuditInformation()
    {
        var now = clock.UtcNow;

        foreach (var entry in ChangeTracker.Entries<IAuditable>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    entry.Entity.CreatedAt = now;
                    entry.Entity.UpdatedAt = now;
                    break;
                case EntityState.Modified:
                    entry.Entity.UpdatedAt = now;
                    break;
            }
        }

        // 软删除实体的 Delete 改写为标记，避免物理删除
        foreach (var entry in ChangeTracker.Entries<ISoftDeletable>())
        {
            if (entry.State is EntityState.Deleted)
            {
                entry.State = EntityState.Modified;
                entry.Entity.DeletedAt = now;
            }
        }
    }
}
