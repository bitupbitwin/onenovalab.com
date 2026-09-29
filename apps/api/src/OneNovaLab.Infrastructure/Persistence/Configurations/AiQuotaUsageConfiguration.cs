using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OneNovaLab.Domain.Modules.Ops;

namespace OneNovaLab.Infrastructure.Persistence.Configurations;

public sealed class AiQuotaUsageConfiguration : IEntityTypeConfiguration<AiQuotaUsage>
{
    public void Configure(EntityTypeBuilder<AiQuotaUsage> b)
    {
        b.ToTable("ai_quota_usage", "ops");
        b.HasKey(x => new { x.Day, x.Scope, x.Fingerprint });
        b.Property(x => x.Scope).HasMaxLength(32);
        b.Property(x => x.Fingerprint).HasMaxLength(64);
    }
}
