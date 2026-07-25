using Microsoft.Extensions.Logging;
using OneNovaLab.Application.Abstractions;

namespace OneNovaLab.Infrastructure.Email;

/// <summary>
/// MVP 默认邮件实现：不发送任何邮件，只记日志（D-06 / ADR-0004）。
///
/// MVP 不开放公众注册，因此没有注册验证、找回密码、订单通知等邮件需求。
/// 保留本实现而不是让 IEmailSender 无实现，是为了让依赖它的代码路径
/// 现在就能编译、注入和测试，接入真实服务商时只替换注册即可。
/// </summary>
public sealed class NullEmailSender(ILogger<NullEmailSender> logger) : IEmailSender
{
    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        logger.LogWarning(
            "邮件未发送：当前使用 NullEmailSender（EMAIL_SENDER_KIND=null）。收件人={To} 主题={Subject}",
            message.To,
            message.Subject);

        return Task.CompletedTask;
    }
}
