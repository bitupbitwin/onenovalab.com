import Link from 'next/link';
import { messages } from '@/messages/zh-CN';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 text-center">
      <p className="font-mono text-sm" style={{ color: 'var(--on-color-text-muted)' }}>
        404
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">{messages.common.notFoundTitle}</h1>
      <p className="mt-2 text-sm" style={{ color: 'var(--on-color-text-muted)' }}>
        {messages.common.notFoundBody}
      </p>
      <div className="mt-8">
        <Link href="/" className="text-sm underline">
          {messages.common.backHome}
        </Link>
      </div>
    </div>
  );
}
