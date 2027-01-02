using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.DataProtection;
using OneNovaLab.Infrastructure.Stock;
using OneNovaLab.Infrastructure.Owner;

namespace OneNovaLab.Api.Endpoints.Owner;

// 每版只写一次，全部附件到齐后才替换小型索引。历史版不能通过 HTTP 按路径读取。
public sealed partial class ResumeStorage(IConfiguration config, IResumeBlobs blobs)
{
    public sealed record Publication(Guid Version, string Hash, JsonElement Profile, string[] Images);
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

    private static string ImageKey(Guid version, string id) => $"{version:N}/{id}";

    private Publication? Decode(byte[]? bytes) => bytes is null ? null :
        JsonSerializer.Deserialize<Publication>(protector.Value.CreateProtector("index").Unprotect(bytes))
            ?? throw new InvalidDataException();

    public async Task<Publication?> Read(CancellationToken ct) => Decode(await blobs.Read("current", ct));

    private IDataProtector ImageProtector(Guid version, string id) =>
        protector.Value.CreateProtector(version.ToString("N"), id);

    public async Task<byte[]> Image(Guid version, string id, CancellationToken ct)
    {
        var bytes = await blobs.Read(ImageKey(version, id), ct) ?? throw new InvalidDataException();
        return ImageProtector(version, id).Unprotect(bytes);
    }

    public async Task<bool> AddImage(Guid version, string id, byte[] data, CancellationToken ct)
    {
        var encrypted = ImageProtector(version, id).Protect(data);
        if (await blobs.Insert(ImageKey(version, id), encrypted, ct)) return true;
        return (await Image(version, id, ct)).SequenceEqual(data);
    }

    public async Task<bool> Publish(Publication next, Guid? expected, CancellationToken ct)
    {
        var previous = await blobs.Read("current", ct);
        if (Decode(previous)?.Version != expected || expected == next.Version) return false;
        var bytes = protector.Value.CreateProtector("index").Protect(JsonSerializer.SerializeToUtf8Bytes(next));
        return await blobs.Publish(previous, bytes, next.Images.Select(id => ImageKey(next.Version, id)).ToArray(), ct);
    }
}
