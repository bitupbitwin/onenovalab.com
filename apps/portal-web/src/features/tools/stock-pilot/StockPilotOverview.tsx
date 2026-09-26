import Link from 'next/link';
import { messages } from '@/messages/zh-CN';
import { STOCK_METHODS } from './reports';

/**
 * 股票分析总览（服务端组件，零客户端 JS）。
 *
 * 免责声明放在最前面、不可折叠 —— 这是本页能够公开的前提（产品注册表：需合规说明）。
 */
export function StockPilotOverview() {
  const t = messages.tools.stockPilot;

  return (
    <div className="flex flex-col gap-8">
      <StockDisclaimer />

      <ol className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {STOCK_METHODS.map((method, index) => (
          <li
            key={method.slug}
            className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-lg)] border p-6"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="on-numeric text-brand text-xs">
                {String(index + 1).padStart(2, '0')} · {method.name}
              </span>
              <span className="on-numeric text-muted text-[0.6875rem]">
                {method.usesLlm ? t.usesLlm : t.noLlm}
              </span>
            </div>

            <h2 className="on-heading-cjk text-xl font-semibold">{method.displayName}</h2>

            <p className="text-sm">
              <span className="text-muted">{t.methodQuestion}：</span>
              {method.question}
            </p>

            <p className="text-muted text-sm leading-relaxed">{method.summary}</p>

            {method.upstream && (
              <p className="text-muted text-xs">
                {t.upstream}{' '}
                <a
                  href={method.upstream.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand hover:underline"
                >
                  {method.upstream.name}
                </a>
                （{t.license} {method.upstream.license}）
              </p>
            )}

            <div className="border-line mt-auto border-t pt-4">
              <p className="on-eyebrow on-eyebrow-cjk mb-3">{t.samples}</p>
              {method.reports.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {method.reports.map((report) => (
                    <li key={report.slug}>
                      <Link
                        href={`/tools/stock-pilot/reports/${method.slug}/${report.slug}`}
                        className="border-line hover:border-brand-figure flex flex-col gap-1 rounded-[var(--radius-md)] border px-3 py-2.5 transition-colors"
                      >
                        <span className="text-sm font-medium">{report.title}</span>
                        <span className="on-numeric text-muted text-[0.6875rem]">
                          {report.subject} · {t.dataDate} {report.dataDate}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted text-sm">{method.pendingNote}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function StockDisclaimer() {
  return (
    <p
      role="note"
      className="rounded-[var(--radius-md)] border border-[var(--on-color-warning)] bg-[color-mix(in_oklch,var(--on-color-warning)_10%,transparent)] px-4 py-3 text-sm leading-relaxed"
    >
      {messages.tools.stockPilot.disclaimer}
    </p>
  );
}
