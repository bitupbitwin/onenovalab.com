import type { Metadata } from 'next';
import Link from 'next/link';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.account.loginTitle,
  robots: { index: false, follow: false },
};

/**
 * 登录页。
 *
 * MVP 只开放管理员登录（ADR-0004）。公众注册入口保留位置但显示
 * 「即将开放」，不指向任何可用流程 —— 数据库的用户与身份模型已完整建好，
 * 后续开放注册不需要重构数据库。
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

      {/* 表单在 M2 接入 POST /api/v1/auth/login */}
      <div
        className="mt-8 rounded-[var(--radius-lg)] border border-dashed p-6 text-sm"
        style={{ borderColor: 'var(--on-color-border)', color: 'var(--on-color-text-muted)' }}
      >
        登录表单将在 M2 接入。
      </div>

      <div
        className="mt-6 rounded-[var(--radius-md)] border p-4"
        style={{ borderColor: 'var(--on-color-border)' }}
      >
        <p className="text-sm font-medium">{account.registerNotice}</p>
        <p className="mt-1 text-sm" style={{ color: 'var(--on-color-text-muted)' }}>
          {account.registerNoticeBody}
        </p>
      </div>
    </div>
  );
}
