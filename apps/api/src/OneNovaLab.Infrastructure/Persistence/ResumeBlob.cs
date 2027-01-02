using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace OneNovaLab.Infrastructure.Persistence;

public sealed class ResumeBlob
{
    public required string Id { get; set; }
    public required byte[] Ciphertext { get; set; }
}

public sealed class ResumeBlobConfiguration : IEntityTypeConfiguration<ResumeBlob>
{
    public void Configure(EntityTypeBuilder<ResumeBlob> b)
    {
        b.ToTable("resume_blobs", AppDbContext.SchemaContent);
        b.HasKey(x => x.Id);
        b.Property(x => x.Id).HasMaxLength(64);
        b.Property(x => x.Ciphertext).IsRequired();
    }
}
