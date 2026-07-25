using OneNovaLab.Infrastructure.Security;

namespace OneNovaLab.UnitTests.Security;

public class Pbkdf2PasswordHasherTests
{
    // 单元测试用较低迭代次数，否则每个用例要跑几百毫秒。
    // 生产默认 600,000（ADR-0007），由构造函数默认值保证。
    private readonly Pbkdf2PasswordHasher _hasher = new(iterations: 100_000);

    [Fact]
    public void Hash_ProducesSelfDescribingFormat()
    {
        var encoded = _hasher.Hash("correct horse battery staple");

        var parts = encoded.Split('$');
        Assert.Equal(5, parts.Length);
        Assert.Equal(string.Empty, parts[0]);
        Assert.Equal(Pbkdf2PasswordHasher.AlgorithmId, parts[1]);
        Assert.Equal("i=100000", parts[2]);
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
        // 模拟历史数据：用较弱参数生成，再用当前参数校验
        var weakHasher = new Pbkdf2PasswordHasher(iterations: 100_000);
        var encoded = weakHasher.Hash("legacy-password");

        var strongHasher = new Pbkdf2PasswordHasher(iterations: 600_000);
        var result = strongHasher.Verify("legacy-password", encoded, out var needsRehash);

        Assert.True(result);
        Assert.True(needsRehash);
    }

    [Fact]
    public void Constructor_RejectsIterationCountBelowOwaspFloor()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => new Pbkdf2PasswordHasher(iterations: 1_000));
    }
}
