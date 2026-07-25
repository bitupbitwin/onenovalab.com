using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OneNovaLab.Domain.Modules.Ops;

namespace OneNovaLab.Infrastructure.Persistence.Configurations;

public sealed class SiteSettingConfiguration : IEntityTypeConfiguration<SiteSetting>
{
    public void Configure(EntityTypeBuilder<SiteSetting> builder)
    {
        builder.ToTable("site_settings", AppDbContext.SchemaOps);

        builder.HasKey(x => x.Key);

        builder.Property(x => x.Key)
            .HasMaxLength(64)
            .IsRequired();

        builder.Property(x => x.Value)
            .HasColumnType("jsonb")
            .IsRequired();

        builder.Property(x => x.IsPublic)
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.Description)
            .HasMaxLength(300);

        builder.Property(x => x.UpdatedAt)
            .IsRequired();

        // 公开配置的查询走这条索引：GET /api/v1/site/settings 只返回 is_public = true
        builder.HasIndex(x => x.IsPublic)
            .HasDatabaseName("ix_site_settings_is_public");
    }
}
