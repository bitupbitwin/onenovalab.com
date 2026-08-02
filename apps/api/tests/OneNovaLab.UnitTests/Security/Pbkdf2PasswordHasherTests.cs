using OneNovaLab.Infrastructure.Security;

namespace OneNovaLab.UnitTests.Security;

public class Pbkdf2PasswordHasherTests
{
    // 单元测试用较低迭代次数，否则每个用例要跑几百毫秒。
    // 弱参数只能经 internal 的 CreateForTesting 构造 —— 生产代码够不到这条路径。
    private const int TestIterations = 10_000;

    private readonly Pbkdf2PasswordHasher _hasher =
        Pbkdf2PasswordHasher.CreateForTesting(TestIterations);

    [Fact]
    public void Hash_ProducesSelfDescribingFormat()
    {
        var encoded = _hasher.Hash("correct horse battery staple");

        var parts = encoded.Split('$');
        Assert.Equal(5, parts.Length);
        Assert.Equal(string.Empty, parts[0]);
        Assert.Equal(Pbkdf2PasswordHasher.AlgorithmId, parts[1]);
        Assert.Equal($"i={TestIterations}", parts[2]);
    }

    [Fact]
    public void Hash_UsesRandomSaltPerCall()
    {
        const string password = "same-password";

        var first = _hasher.Hash(password);
        var second = _hasher.Hash(password);

        Assert.NotEqual(first, second);
    }

    [Fact]
    public void Verify_AcceptsCorrectPassword()
    {
        var encoded = _hasher.Hash("s3cret-passphrase");

        var result = _hasher.Verify("s3cret-passphrase", encoded, out var needsRehash);

        Assert.True(result);
        Assert.False(needsRehash);
    }

    [Fact]
    public void Verify_RejectsWrongPassword()
    {
        var encoded = _hasher.Hash("s3cret-passphrase");

        Assert.False(_hasher.Verify("wrong-passphrase", encoded, out _));
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-a-hash")]
    [InlineData("$argon2id$v=19$m=19456$abc$def")]
    [InlineData("$pbkdf2-sha256$i=notanumber$c2FsdA==$aGFzaA==")]
    [InlineData("$pbkdf2-sha256$i=600000$!!!not-base64!!!$aGFzaA==")]
    public void Verify_RejectsMalformedHashWithoutThrowing(string encoded)
    {
        Assert.False(_hasher.Verify("any-password", encoded, out _));
    }

    [Fact]
    public void Verify_FlagsRehashWhenStoredIterationsAreLower()
    {
        // 模拟历史数据：用较弱参数生成，再用更强参数校验
        var weakHasher = Pbkdf2PasswordHasher.CreateForTesting(TestIterations);
        var encoded = weakHasher.Hash("legacy-password");

        var strongHasher = Pbkdf2PasswordHasher.CreateForTesting(TestIterations * 2);
        var result = strongHasher.Verify("legacy-password", encoded, out var needsRehash);

        Assert.True(result);
        Assert.True(needsRehash);
    }

    /// <summary>
    /// 这条锁住 ADR-0007 的定案值。生产实例的迭代次数必须恰好是 600,000 ——
    /// 既不能被配置降级，也不能被人「顺手」调低。
    /// </summary>
    [Fact]
    public void ProductionHasher_AlwaysUsesAdrIterationCount()
    {
        var production = new Pbkdf2PasswordHasher();

        var encoded = production.Hash("any-password");

        Assert.Equal("i=600000", encoded.Split('$')[2]);
    }

    [Fact]
    public void ProductionHasher_FlagsRehashForWeakerStoredHash()
    {
        var legacy = Pbkdf2PasswordHasher.CreateForTesting(TestIterations).Hash("legacy");

        var valid = new Pbkdf2PasswordHasher().Verify("legacy", legacy, out var needsRehash);

        Assert.True(valid);
        Assert.True(needsRehash);
    }

    [Fact]
    public void CreateForTesting_RejectsAbsurdlyLowIterationCount()
    {
        Assert.Throws<ArgumentOutOfRangeException>(
            () => Pbkdf2PasswordHasher.CreateForTesting(iterations: 10));
    }
}
