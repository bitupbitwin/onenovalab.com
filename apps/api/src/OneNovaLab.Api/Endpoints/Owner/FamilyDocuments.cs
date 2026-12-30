using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;
using OneNovaLab.Infrastructure.Owner;

namespace OneNovaLab.Api.Endpoints.Owner;

/// <summary>只在通过站长验证后读取。首次修改手册后，其副本随家庭记录一起加密并比较版本。</summary>
public sealed class FamilyDocuments
{
    private readonly string root;
    private readonly IDataProtector protector;

    public FamilyDocuments(IConfiguration config, IWebHostEnvironment env)
    {
        root = config["FAMILY_PRIVATE_ROOT"] ?? Path.GetFullPath(
            Path.Combine(env.ContentRootPath, "../../../../shared/family"));
        var keys = config["FAMILY_KEY_ROOT"] ?? Path.Combine(root, ".keys");
        // 独立持久化，不能使用容器重建时可能丢失的默认 Cookie 密钥。
        protector = DataProtectionProvider.Create(new DirectoryInfo(keys))
            .CreateProtector("OneNovaLab.Owner.Family.v2");
    }

    public void CheckKeyRing()
    {
        const string probe = "OneNovaLab.Owner.Family.v2";
        if (protector.Unprotect(protector.Protect(probe)) != probe)
            throw new InvalidOperationException("Family key ring unavailable.");
    }

    public async Task<JsonElement> ReadFile(string name, CancellationToken ct)
    {
        await using var file = File.OpenRead(Path.Combine(root, name));
        if (file.Length > FamilyStore.MaxBytes) throw new InvalidDataException();
        return await JsonSerializer.DeserializeAsync<JsonElement>(file, cancellationToken: ct);
    }

    public async Task<JsonElement> Open(byte[]? box, CancellationToken ct)
    {
        var data = box is null
            ? await ReadFile("initial.json", ct)
            : JsonSerializer.Deserialize<JsonElement>(protector.Unprotect(box));
        if (!Valid(data)) throw new InvalidDataException();
        return data;
    }

    public byte[] Protect(JsonElement data) => protector.Protect(Encoding.UTF8.GetBytes(data.GetRawText()));

    public static bool Valid(JsonElement data) =>
        data.ValueKind == JsonValueKind.Object &&
        data.TryGetProperty("format", out var format) && format.ValueKind == JsonValueKind.Number &&
        format.TryGetInt32(out var version) && version == 1 &&
        data.TryGetProperty("plan", out var plan) && plan.ValueKind == JsonValueKind.Object &&
        plan.TryGetProperty("family", out var family) && family.ValueKind == JsonValueKind.Object &&
        family.TryGetProperty("nick", out var nick) && nick.ValueKind == JsonValueKind.String &&
        !string.IsNullOrWhiteSpace(nick.GetString()) &&
        family.TryGetProperty("birth", out var birth) && birth.ValueKind == JsonValueKind.String &&
        DateOnly.TryParseExact(birth.GetString(), "yyyy-MM-dd", out _) &&
        HasArray(plan, "notes") && HasArray(plan, "events") && HasArray(plan, "extra") &&
        plan.TryGetProperty("checks", out var checks) && checks.ValueKind == JsonValueKind.Object &&
        data.TryGetProperty("statement", out var ledger) && ledger.ValueKind == JsonValueKind.Object &&
        HasArray(ledger, "orders") && HasArray(ledger, "charges") &&
        Encoding.UTF8.GetByteCount(data.GetRawText()) <= FamilyStore.MaxBytes &&
        (!data.TryGetProperty("handbook", out var guide) || ValidGuide(guide));

    private static bool ValidGuide(JsonElement guide)
    {
        if (guide.ValueKind != JsonValueKind.Object || !HasArray(guide, "pages") ||
            !guide.TryGetProperty("emergency", out var urgent)) return false;
        var keys = new HashSet<string>();
        if (!ValidSection(urgent, keys, true)) return false;
        foreach (var page in guide.GetProperty("pages").EnumerateArray())
        {
            if (page.ValueKind != JsonValueKind.Object || !Text(page, "label") || !Text(page, "title") ||
                !Text(page, "intro", true) || !HasArray(page, "sections")) return false;
            foreach (var section in page.GetProperty("sections").EnumerateArray())
                if (!ValidSection(section, keys, false)) return false;
        }
        return true;
    }

    private static bool ValidSection(JsonElement section, HashSet<string> keys, bool urgent)
    {
        if (section.ValueKind != JsonValueKind.Object || !Text(section, "title") ||
            !Text(section, "meta", true) || !HasArray(section, "rows")) return false;
        if (section.TryGetProperty("tone", out var tone) && (tone.ValueKind != JsonValueKind.String || !tone.ValueEquals("attention"u8))) return false;
        var checklist = false;
        if (section.TryGetProperty("checklist", out var flag))
        {
            if (flag.ValueKind is not (JsonValueKind.True or JsonValueKind.False)) return false;
            checklist = flag.GetBoolean();
            if (urgent && checklist) return false;
        }
        foreach (var row in section.GetProperty("rows").EnumerateArray())
        {
            if (row.ValueKind != JsonValueKind.Array || row.GetArrayLength() != (checklist ? 3 : 2) ||
                !IsText(row[0], 500) || !IsText(row[1], 5000)) return false;
            if (checklist && (!IsText(row[2], 100) || !keys.Add(row[2].GetString()!))) return false;
        }
        return true;
    }

    private static bool Text(JsonElement obj, string field, bool allowBlank = false) =>
        obj.TryGetProperty(field, out var value) && IsText(value, 500, allowBlank);

    private static bool IsText(JsonElement value, int limit, bool allowBlank = false) =>
        value.ValueKind == JsonValueKind.String && value.GetString() is string text &&
        text.Length <= limit && (allowBlank || !string.IsNullOrWhiteSpace(text));

    private static bool HasArray(JsonElement value, string key) =>
        value.TryGetProperty(key, out var child) && child.ValueKind == JsonValueKind.Array;
}
