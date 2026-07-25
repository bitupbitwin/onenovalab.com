using System.Globalization;
using System.Security.Cryptography;

namespace OneNovaLab.Infrastructure.Security;

/// <summary>
/// PBKDF2-HMAC-SHA256 密码哈希（ADR-0007）。
///
/// 选 PBKDF2 而非 Argon2id 是因为内存约束：Argon2id 每次校验需独占
/// 19–64 MB，在 300 MB 限额的 API 容器里，少量并发登录即可触发 OOM ——
/// 攻击者用廉价的登录洪泛就能打垮服务，这比密码被离线破解更现实。
///
/// 哈希串采用自描述格式，便于未来升级算法而无需数据迁移：
///   $pbkdf2-sha256$i=600000$&lt;base64-salt&gt;$&lt;base64-hash&gt;
/// 校验时按前缀分派；引入 Argon2id 后，用户下次登录自动重新哈希。
/// </summary>
public sealed class Pbkdf2PasswordHasher
{
    public const string AlgorithmId = "pbkdf2-sha256";

    private const int DefaultIterations = 600_000;
    private const int SaltSizeBytes = 16;
    private const int HashSizeBytes = 32;

    private readonly int _iterations;

    public Pbkdf2PasswordHasher(int iterations = DefaultIterations)
    {
        if (iterations < 100_000)
        {
            throw new ArgumentOutOfRangeException(
                nameof(iterations),
                iterations,
                "迭代次数过低，不满足 OWASP 对 PBKDF2-HMAC-SHA256 的建议下限。");
        }

        _iterations = iterations;
    }

    public string Hash(string password)
    {
        ArgumentException.ThrowIfNullOrEmpty(password);

        var salt = RandomNumberGenerator.GetBytes(SaltSizeBytes);
        var hash = Derive(password, salt, _iterations);

        return string.Create(
            CultureInfo.InvariantCulture,
            $"${AlgorithmId}$i={_iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}");
    }

    /// <summary>
    /// 校验密码。<paramref name="needsRehash"/> 为 true 表示存储的哈希使用了
    /// 更弱的参数或更旧的算法，调用方应在登录成功后用当前参数重新哈希并写回。
    /// </summary>
    public bool Verify(string password, string encodedHash, out bool needsRehash)
    {
        needsRehash = false;

        if (string.IsNullOrEmpty(password) || string.IsNullOrEmpty(encodedHash))
        {
            return false;
        }

        // 格式：["", algorithm, "i=NNN", salt, hash]
        var parts = encodedHash.Split('$');
        if (parts.Length != 5 || parts[1] != AlgorithmId)
        {
            return false;
        }

        if (!parts[2].StartsWith("i=", StringComparison.Ordinal) ||
            !int.TryParse(parts[2].AsSpan(2), NumberStyles.Integer, CultureInfo.InvariantCulture, out var iterations))
        {
            return false;
        }

        byte[] salt;
        byte[] expected;
        try
        {
            salt = Convert.FromBase64String(parts[3]);
            expected = Convert.FromBase64String(parts[4]);
        }
        catch (FormatException)
        {
            return false;
        }

        var actual = Derive(password, salt, iterations, expected.Length);

        // 固定时间比较，避免通过响应时间推断哈希内容
        var isValid = CryptographicOperations.FixedTimeEquals(actual, expected);

        if (isValid && iterations < _iterations)
        {
            needsRehash = true;
        }

        return isValid;
    }

    private static byte[] Derive(string password, byte[] salt, int iterations, int outputLength = HashSizeBytes) =>
        Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, outputLength);
}
