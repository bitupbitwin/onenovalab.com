'use client';

import { messages } from '@/messages/zh-CN';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">{messages.common.errorTitle}</h1>
          <p className="mt-2 text-sm">{messages.common.errorBody}</p>
          <div className="mt-8">
            <button type="button" onClick={reset} className="text-sm underline">
              重试
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
