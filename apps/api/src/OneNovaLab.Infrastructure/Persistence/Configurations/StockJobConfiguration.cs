using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OneNovaLab.Domain.Modules.Stock;
namespace OneNovaLab.Infrastructure.Persistence.Configurations;
public sealed class StockJobConfiguration : IEntityTypeConfiguration<StockJob>
{
    public void Configure(EntityTypeBuilder<StockJob> b)
    {
        b.ToTable("stock_jobs", "ops"); b.HasKey(x => x.Id);
        b.Property(x => x.OwnerId).HasMaxLength(64);
        b.Property(x => x.Method).HasMaxLength(32);
        b.Property(x => x.Ticker).HasMaxLength(6);
        b.Property(x => x.Status).HasMaxLength(16);
        b.Property(x => x.ErrorCode).HasMaxLength(64);
        b.HasIndex(x => new { x.OwnerId, x.RequestId }).IsUnique();
        b.HasIndex(x => new { x.Status, x.CreatedAt });
    }
}
public sealed class StockWorkerConfiguration : IEntityTypeConfiguration<StockWorkerState>
{
    public void Configure(EntityTypeBuilder<StockWorkerState> b)
    {
        b.ToTable("stock_worker_state", "ops"); b.HasKey(x => x.Id);
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.Methods).HasMaxLength(128);
    }
}
