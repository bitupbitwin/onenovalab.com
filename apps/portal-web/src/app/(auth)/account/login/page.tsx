import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginForm } from '@/features/owner/LoginForm';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.account.loginTitle,
  robots: { index: false, follow: false },
};

/**
 * 站长登录页（ADR-0019）。
 *
 * 只有站长本人登录，用来把学习进度同步到自己的服务器。本站不开放注册：
 * 网安建议个人备案网站不存储他人账号信息，因此这里没有注册入口，也不写「即将开放」。
 */
export default function LoginPage() {
  const { account } = messages;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-16">
      <Link href="/" className="text-base font-semibold tracking-tight">
        {messages.brand.name}
      </Link>

      <h1 className="mt-8 text-2xl font-semibold tracking-tight">{account.loginTitle}</h1>
      <p className="mt-2 text-sm" style={{ color: 'var(--on-color-text-muted)' }}>
        {account.loginSubtitle}
      </p>

      <LoginForm />

      <p className="mt-6 text-sm" style={{ color: 'var(--on-color-text-muted)' }}>
        {account.noRegister}
      </p>
    </div>
  );
}
