using System.Text;
using Microsoft.Extensions.Options;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Infrastructure.Storage;

namespace OneNovaLab.UnitTests.Storage;

/// <summary>
/// 下载票据提供者（ADR-0010）。
///
/// ⚠ 这些测试验证的是 URL 与签名串的**构造逻辑**，
///   不能证明签名对真实 OSS 有效 —— 签名写错的表现是 OSS 返回 403，
///   必须用真实 Bucket 实际下载一次才算验证通过。
/// </summary>
public class AliyunOssDownloadTicketProviderTests
{
    private static AliyunOssDownloadTicketProvider CreateProvider(DateTimeOffset now) =>
        new(
            Options.Create(new ObjectStorageOptions
            {
                Provider = ObjectStorageOptions.ProviderAliyunOss,
                Endpoint = "oss-cn-shanghai.aliyuncs.com",
                Bucket = "onenovalab-test",
                AccessKeyId = "TESTAK",
                AccessKeySecret = "TESTSECRET",
                SignedUrlLifetimeSeconds = 300,
            }),
            new FixedClock(now));

    private static DownloadTicketRequest Request(string path = "xcom-plus/1.0.0/XComPlus-1.0.0.exe") => new()
    {
        StoragePath = path,
        FileName = "XComPlus-1.0.0.exe",
    };

    [Fact]
    public async Task CreateAsync_ReturnsRedirectTicket()
    {
        var provider = CreateProvider(DateTimeOffset.UnixEpoch.AddSeconds(1_800_000_000));

        var ticket = await provider.CreateAsync(Request());

        // 生产链路必须是 302 跳转，绝不能是走 ECS 的 InternalAccel（ADR-0010）
        Assert.Equal(DownloadTicketKind.Redirect, ticket.Kind);
    }

    [Fact]
    public async Task CreateAsync_UrlContainsRequiredSignatureParameters()
    {
        var provider = CreateProvider(DateTimeOffset.UnixEpoch.AddSeconds(1_800_000_000));

        var ticket = await provider.CreateAsync(Request());

        Assert.StartsWith("https://onenovalab-test.oss-cn-shanghai.aliyuncs.com/", ticket.Location, StringComparison.Ordinal);
        Assert.Contains("OSSAccessKeyId=TESTAK", ticket.Location, StringComparison.Ordinal);
        Assert.Contains("Expires=1800000300", ticket.Location, StringComparison.Ordinal);
        Assert.Contains("Signature=", ticket.Location, StringComparison.Ordinal);
        Assert.Contains("response-content-disposition=", ticket.Location, StringComparison.Ordinal);
    }

    [Fact]
    public async Task CreateAsync_ExpiryReflectsConfiguredLifetime()
    {
        var now = DateTimeOffset.UnixEpoch.AddSeconds(1_800_000_000);
        var provider = CreateProvider(now);

        var ticket = await provider.CreateAsync(Request());

        Assert.Equal(now.AddSeconds(300), ticket.ExpiresAt);
    }

    [Fact]
    public async Task CreateAsync_KeepsSlashesUnescapedInObjectKey()
    {
        var provider = CreateProvider(DateTimeOffset.UnixEpoch);

        var ticket = await provider.CreateAsync(Request("xcom-plus/1.0.0/XComPlus-1.0.0.exe"));

        Assert.Contains("/xcom-plus/1.0.0/XComPlus-1.0.0.exe?", ticket.Location, StringComparison.Ordinal);
    }

    [Fact]
    public async Task CreateAsync_UsesPublicEndpointNotInternal()
    {
        // 签名 URL 交给用户浏览器，必须是公网 Endpoint；
        // 用 -internal 会让所有外部下载直接失败。
        var provider = new AliyunOssDownloadTicketProvider(
            Options.Create(new ObjectStorageOptions
            {
                Provider = ObjectStorageOptions.ProviderAliyunOss,
                Endpoint = "oss-cn-shanghai.aliyuncs.com",
                InternalEndpoint = "oss-cn-shanghai-internal.aliyuncs.com",
                Bucket = "onenovalab-downloads",
                AccessKeyId = "TESTAK",
                AccessKeySecret = "TESTSECRET",
            }),
            new FixedClock(DateTimeOffset.UnixEpoch));

        var ticket = await provider.CreateAsync(Request());

        Assert.Contains("onenovalab-downloads.oss-cn-shanghai.aliyuncs.com", ticket.Location, StringComparison.Ordinal);
        Assert.DoesNotContain("-internal", ticket.Location, StringComparison.Ordinal);
    }

    [Fact]
    public async Task CreateAsync_UsesCustomPublicHostWithUnchangedSignature()
    {
        // OSS 禁止在 *.aliyuncs.com 上下载 .apk，必须走已绑定的自定义域名。
        // V1 签名的 CanonicalizedResource 是 /bucket/key，不含 Host，所以换域名不改签名。
        static ObjectStorageOptions Options(string publicHost) => new()
        {
            Provider = ObjectStorageOptions.ProviderAliyunOss,
            Endpoint = "oss-cn-shanghai.aliyuncs.com",
            Bucket = "onenovalab-downloads",
            AccessKeyId = "TESTAK",
            AccessKeySecret = "TESTSECRET",
            PublicHost = publicHost,
        };
        var clock = new FixedClock(DateTimeOffset.UnixEpoch.AddSeconds(1_800_000_000));
        var defaultTicket = await new AliyunOssDownloadTicketProvider(
            Microsoft.Extensions.Options.Options.Create(Options(string.Empty)), clock).CreateAsync(Request());
        var customTicket = await new AliyunOssDownloadTicketProvider(
            Microsoft.Extensions.Options.Options.Create(Options("dl.onenovalab.com")), clock).CreateAsync(Request());

        Assert.StartsWith("https://dl.onenovalab.com/xcom-plus/1.0.0/XComPlus-1.0.0.exe?", customTicket.Location, StringComparison.Ordinal);
        Assert.DoesNotContain("aliyuncs.com", customTicket.Location, StringComparison.Ordinal);
        Assert.Equal(
            defaultTicket.Location[defaultTicket.Location.IndexOf('?')..],
            customTicket.Location[customTicket.Location.IndexOf('?')..]);
    }

    [Fact]
    public void EffectiveServerEndpoint_PrefersInternalWhenPresent()
    {
        var withInternal = new ObjectStorageOptions
        {
            Endpoint = "oss-cn-shanghai.aliyuncs.com",
            InternalEndpoint = "oss-cn-shanghai-internal.aliyuncs.com",
        };
        var withoutInternal = new ObjectStorageOptions
        {
            Endpoint = "oss-cn-shanghai.aliyuncs.com",
        };

        Assert.Equal("oss-cn-shanghai-internal.aliyuncs.com", withInternal.EffectiveServerEndpoint);
        // 开发机没有内网可达性，必须回退到公网而不是留空
        Assert.Equal("oss-cn-shanghai.aliyuncs.com", withoutInternal.EffectiveServerEndpoint);
    }

    [Fact]
    public async Task CreateAsync_ThrowsWhenStorageNotConfigured()
    {
        // Endpoint/Bucket 仍是 TBD 时必须明确报错，而不是生成一个必然 403 的链接
        var provider = new AliyunOssDownloadTicketProvider(
            Options.Create(new ObjectStorageOptions
            {
                Provider = ObjectStorageOptions.ProviderAliyunOss,
                Endpoint = "TBD",
                Bucket = "TBD",
                AccessKeyId = "x",
                AccessKeySecret = "y",
            }),
            new FixedClock(DateTimeOffset.UnixEpoch));

        await Assert.ThrowsAsync<InvalidOperationException>(() => provider.CreateAsync(Request()));
    }

    [Theory]
    [InlineData("../../etc/passwd")]
    [InlineData("a/../../b")]
    [InlineData("./secret")]
    public async Task CreateAsync_RejectsTraversalInObjectKey(string path)
    {
        var provider = CreateProvider(DateTimeOffset.UnixEpoch);

        await Assert.ThrowsAsync<InvalidOperationException>(() => provider.CreateAsync(Request(path)));
    }

    [Fact]
    public void Sign_IsDeterministicAndBase64()
    {
        const string canonical = "GET\n\n\n1800000300\n/bucket/key";

        var first = AliyunOssDownloadTicketProvider.Sign(canonical, "TESTSECRET");
        var second = AliyunOssDownloadTicketProvider.Sign(canonical, "TESTSECRET");

        Assert.Equal(first, second);
        Assert.Equal(20, Convert.FromBase64String(first).Length); // HMAC-SHA1 输出 160 bit
    }

    [Fact]
    public void Sign_ChangesWhenSecretChanges()
    {
        const string canonical = "GET\n\n\n1800000300\n/bucket/key";

        Assert.NotEqual(
            AliyunOssDownloadTicketProvider.Sign(canonical, "SECRET-A"),
            AliyunOssDownloadTicketProvider.Sign(canonical, "SECRET-B"));
    }

    [Fact]
    public void BuildContentDisposition_HandlesNonAsciiFileName()
    {
        var value = AliyunOssDownloadTicketProvider.BuildContentDisposition("安装包 v1.0.exe");

        Assert.StartsWith("attachment; ", value, StringComparison.Ordinal);
        Assert.Contains("filename*=UTF-8''", value, StringComparison.Ordinal);
        // 纯中文文件名的 ASCII 回退不能为空，否则部分浏览器会丢掉文件名
        Assert.Contains("filename=\"", value, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("bad\"name.exe")]
    [InlineData("bad\rname.exe")]
    [InlineData("bad\nname.exe")]
    public void BuildContentDisposition_StripsHeaderInjectionCharacters(string fileName)
    {
        var value = AliyunOssDownloadTicketProvider.BuildContentDisposition(fileName);

        Assert.DoesNotContain('\r', value);
        Assert.DoesNotContain('\n', value);
        Assert.Equal(2, value.Count(c => c == '"')); // 只剩包裹 filename 的那对引号
    }
}

public class LocalAccelDownloadTicketProviderTests
{
    [Fact]
    public async Task CreateAsync_ReturnsInternalAccelPath()
    {
        var provider = new LocalAccelDownloadTicketProvider(
            Options.Create(new LocalStorageOptions { AccelPrefix = "/internal-downloads/" }));

        var ticket = await provider.CreateAsync(new DownloadTicketRequest
        {
            StoragePath = "xcom-plus/1.0.0/XComPlus.exe",
            FileName = "XComPlus.exe",
        });

        Assert.Equal(DownloadTicketKind.InternalAccel, ticket.Kind);
        Assert.Equal("/internal-downloads/xcom-plus/1.0.0/XComPlus.exe", ticket.Location);
        Assert.Null(ticket.ExpiresAt);
    }
}

internal sealed class FixedClock(DateTimeOffset now) : IClock
{
    public DateTimeOffset UtcNow { get; } = now;
}
