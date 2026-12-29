using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Domain.Modules.Learn;
using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.Infrastructure.Owner;

/// <summary>独立于家庭口令和站长身份验证。只有当前实例能打开为它封装的初始账单。</summary>
public sealed class FamilyImport(AppDbContext db, IClock clock)
{
    private const string Slot = "owner:family-import:v1";

    // 冒号不会通过学习进度接口的 slug 校验。公钥只用于离线打包，没有匿名上传接口。
    private Task<string?> ReadKey(CancellationToken ct) => db.LearnProgresses.AsNoTracking()
        .Where(x => x.ModuleSlug == Slot).Select(x => x.Data).SingleOrDefaultAsync(ct);

    public async Task<string> PublicKey(CancellationToken ct)
    {
        var existing = await ReadKey(ct);
        if (existing != null) return ExportPublicKey(existing);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(7410931)", ct);
        existing = await ReadKey(ct);
        if (existing != null) return ExportPublicKey(existing);
        using var rsa = RSA.Create(3072);
        var bytes = rsa.ExportPkcs8PrivateKey();
        try
        {
            db.LearnProgresses.Add(new LearnProgress
            {
                ModuleSlug = Slot, Data = JsonSerializer.Serialize(bytes), Version = 1,
                ModifiedAt = clock.UtcNow, UpdatedAt = clock.UtcNow
            });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return Convert.ToBase64String(rsa.ExportSubjectPublicKeyInfo());
        }
        finally { CryptographicOperations.ZeroMemory(bytes); }
    }

    private static string ExportPublicKey(string stored)
    {
        using var rsa = RSA.Create();
        var bytes = JsonSerializer.Deserialize<byte[]>(stored)!;
        try { rsa.ImportPkcs8PrivateKey(bytes, out _); }
        finally { CryptographicOperations.ZeroMemory(bytes); }
        return Convert.ToBase64String(rsa.ExportSubjectPublicKeyInfo());
    }
}
