using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.DataProtection;
using OneNovaLab.Infrastructure.Stock;

namespace OneNovaLab.Api.Endpoints.Owner;

// 每版只写一次，全部附件到齐后才替换小型索引。历史版不能通过 HTTP 按路径读取。
public sealed partial class ResumeStorage(IConfiguration config)
{
    public sealed record Publication(Guid Version, string Hash, JsonElement Profile, string[] Images);
    private readonly string root = Path.Combine(config["STORAGE_LOCAL_UPLOADS_ROOT"] ?? "/srv/uploads", "resume-v1");
    private readonly Lazy<IDataProtector> protector = new(() =>
    {
        var keys = config["RESUME_KEY_ROOT"] ??
            Path.Combine(config["FAMILY_KEY_ROOT"] ?? throw new InvalidOperationException("Missing key volume"), "resume-v1");
        return DataProtectionProvider.Create(new DirectoryInfo(keys)).CreateProtector("OneNova.Resume.v1");
    });
    public StockLoginGuard Attempts { get; } = new();
    public SemaphoreSlim LoginGate { get; } = new(1, 1);
    public SemaphoreSlim WriteGate { get; } = new(1, 1);
    public SemaphoreSlim MediaGate { get; } = new(1, 1);

    [GeneratedRegex(@"\A(photo|mini|proof|full)-[0-9]{1,6}\z", RegexOptions.CultureInvariant)]
    public static partial Regex ImageId();

    public static bool IsImage(string id, byte[] bytes) =>
        bytes.Length >= 12 && (id.StartsWith("full-", StringComparison.Ordinal)
            ? bytes[0] == 0xff && bytes[1] == 0xd8 && bytes[2] == 0xff
            : bytes.AsSpan(0, 4).SequenceEqual("RIFF"u8) && bytes.AsSpan(8, 4).SequenceEqual("WEBP"u8));

    private string ImagePath(Guid version, string id) => Path.Combine(root, version.ToString("N"), id);
    private string Index => Path.Combine(root, "current");

    public async Task<Publication?> Read(CancellationToken ct)
    {
        try
        {
            var bytes = await File.ReadAllBytesAsync(Index, ct);
            return JsonSerializer.Deserialize<Publication>(protector.Value.CreateProtector("index").Unprotect(bytes))
                ?? throw new InvalidDataException();
        }
        catch (FileNotFoundException) { return null; }
        catch (DirectoryNotFoundException) { return null; }
    }

    private static async Task Save(string path, byte[] data, bool replace, CancellationToken ct)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temp = path + "." + Guid.NewGuid().ToString("N");
        try
        {
            await File.WriteAllBytesAsync(temp, data, ct);
            File.Move(temp, path, replace);
        }
        finally { File.Delete(temp); }
    }

    private IDataProtector ImageProtector(Guid version, string id) =>
        protector.Value.CreateProtector(version.ToString("N"), id);

    public async Task<byte[]> Image(Guid version, string id, CancellationToken ct) =>
        ImageProtector(version, id).Unprotect(await File.ReadAllBytesAsync(ImagePath(version, id), ct));

    public async Task<bool> AddImage(Guid version, string id, byte[] data, CancellationToken ct)
    {
        var path = ImagePath(version, id);
        if (File.Exists(path)) return (await Image(version, id, ct)).SequenceEqual(data);
        await Save(path, ImageProtector(version, id).Protect(data), false, ct);
        return true;
    }

    public async Task<bool> Publish(Publication next, Guid? expected, CancellationToken ct)
    {
        var current = await Read(ct);
        if (current?.Version != expected || expected == next.Version ||
            next.Images.Any(id => !File.Exists(ImagePath(next.Version, id)))) return false;
        var bytes = protector.Value.CreateProtector("index").Protect(JsonSerializer.SerializeToUtf8Bytes(next));
        await Save(Index, bytes, true, ct);
        return true;
    }
}
