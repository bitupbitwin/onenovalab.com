namespace OneNovaLab.Application.Abstractions;

/// <summary>
/// 邮件发送抽象。
///
/// MVP 不接入任何邮件服务商（D-06 / ADR-0004），默认实现为
/// <c>NullEmailSender</c>。业务逻辑只依赖本接口，服务商不得写死在业务代码中。
/// 后续接入阿里云邮件推送 / 腾讯云 SES / Resend 时，只增加实现并切换
/// <c>EMAIL_SENDER_KIND</c> 环境变量。
/// </summary>
public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}

public sealed record EmailMessage
{
    public required string To { get; init; }

    public required string Subject { get; init; }

    public required string HtmlBody { get; init; }

    public string? TextBody { get; init; }
}
