using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OneNovaLab.Domain.Modules.Learn;

namespace OneNovaLab.Infrastructure.Persistence.Configurations;

public sealed class LearnProgressConfiguration : IEntityTypeConfiguration<LearnProgress>
{
    public void Configure(EntityTypeBuilder<LearnProgress> b)
    {
        b.ToTable("learn_progress", AppDbContext.SchemaContent);
        b.HasKey(x => x.ModuleSlug);
        b.Property(x => x.ModuleSlug).HasMaxLength(40);
        b.Property(x => x.Data).HasColumnType("jsonb");
    }
}
