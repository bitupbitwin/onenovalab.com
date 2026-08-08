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

    /// <summary>
    /// 测试专用的迭代下限。600,000 次迭代单次约需数百毫秒，
    /// 单元测试若按生产参数跑会慢到没人愿意运行。
    /// </summary>
    private const int MinimumTestingIterations = 1_000;

    private readonly int _iterations;

    /// <summary>
    /// 生产用构造函数。**迭代次数不可配置**，恒为 <see cref="DefaultIterations"/>。
    ///
    /// 原先允许传入任意 ≥100,000 的值，等于给生产留了一条降级通道：
    /// 一次配置失误或一行图省事的代码就能把强度打到 ADR-0007 定案值的六分之一，
    /// 而且哈希串自描述、事后从数据库看不出「本该是 600k」。
    ///
    /// 弱参数只保留给测试，走 <see cref="CreateForTesting"/>。
    /// ⚠ 准确说法：<c>internal</c> 是**程序集级**可见性 ——
    /// 本 Infrastructure 程序集内的代码仍然能调用它，
    /// InternalsVisibleTo 只是额外把 UnitTests 也纳入可见范围。
    /// 它挡住的是 <b>Api / Application / Domain 三层与依赖注入</b>：
    /// 那些地方拿不到弱参数实例，而 DI 注册的是无参构造，
    /// 因此**生产运行路径无法降级**。这个结论成立，但它来自
    /// 「公开构造不可配置 + DI 只注册无参构造」，不是来自 internal 本身。
    /// </summary>
    public Pbkdf2PasswordHasher()
    {
        _iterations = DefaultIterations;
    }

    private Pbkdf2PasswordHasher(int iterations)
    {
        _iterations = iterations;
    }

    /// <summary>
    /// 仅供单元测试构造弱参数实例，用于验证编解码与 needsRehash 逻辑。
    ///
    /// ⚠ <c>internal</c> 只挡住其他程序集，本程序集内仍可调用。
    /// 「不会出现在生产依赖图里」的保证来自 DI —— 容器注册的是无参构造，
    /// 见 <c>DependencyInjection.cs</c>。任何在 Infrastructure 内改用本方法
    /// 并注入的行为都属于绕过，需在代码评审拦下。
    /// </summary>
    internal static Pbkdf2PasswordHasher CreateForTesting(int iterations)
    {
        if (iterations < MinimumTestingIterations)
        {
            throw new ArgumentOutOfRangeException(
                nameof(iterations),
                iterations,
                $"测试用迭代次数不得低于 {MinimumTestingIterations}。");
        }

        return new Pbkdf2PasswordHasher(iterations);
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
