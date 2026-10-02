import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StockDisclaimer } from '@/features/tools/stock-pilot/StockPilotOverview';
import { readPublicFile } from '@/features/tools/stock-pilot/markdown';
import { renderReport } from '@/features/tools/stock-pilot/report-render';
import { findReport, STOCK_METHODS } from '@/features/tools/stock-pilot/reports';
import { messages } from '@/messages/zh-CN';

/**
 * 股票分析样例报告阅读页。
 *
 * 全部在构建期预渲染：Markdown 读自 public/，经 renderReport 转义原始 HTML 并排版成卡片后输出。
 * 下载按钮直接指向 public/ 下的原文件（几 KB 到几十 KB，由站点直接提供即可）。
 */

type Params = { method: string; report: string };

// 只渲染登记表里的报告，其余一律 404（2026-09 事故教训，见 tools/[slug]）
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return STOCK_METHODS.flatMap((method) =>
    method.reports.map((report) => ({ method: method.slug, report: report.slug })),
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { method, report } = await params;
  const found = findReport(method, report);
  if (!found) return { title: messages.common.notFoundTitle };
  return {
    title: `${found.report.title} · ${found.method.displayName}`,
    description: messages.tools.stockPilot.disclaimer,
    // 样例报告不参与搜索排名：它们是方法演示，不是面向检索的「个股观点」
    robots: { index: false, follow: true },
  };
}

export default async function StockReportPage({ params }: { params: Promise<Params> }) {
  const { method: methodSlug, report: reportSlug } = await params;
  const found = findReport(methodSlug, reportSlug);

  if (!found) {
    notFound();
  }

  const { method, report } = found;
  const t = messages.tools.stockPilot;
  const html = renderReport(readPublicFile(report.markdown));

  return (
    <section className="mx-auto max-w-[var(--on-layout-content)] px-4 py-12 sm:px-6 sm:py-16">
      <Link
        href="/tools/stock-pilot"
        className="text-muted hover:text-fg on-numeric inline-flex items-center gap-1 text-xs transition-colors"
      >
        <span aria-hidden="true">←</span>
        {t.backToOverview}
      </Link>

      <div className="mt-4 flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">
          {method.displayName} · {method.name}
        </p>
        <h1 className="on-heading-cjk text-3xl font-semibold">{report.title}</h1>
        <p className="on-numeric text-muted text-sm">
          {report.subject} · {t.dataDate} {report.dataDate}
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <StockDisclaimer />
        <p className="text-muted text-sm">{t.historicalNote}</p>

        <div className="flex flex-wrap gap-2">
          {report.files.map((file) => (
            <a
              key={file.path}
              href={`/${file.path}`}
              download={file.saveAs}
              className="border-line-strong hover:border-brand-figure inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border px-4 text-sm transition-colors"
            >
              <span aria-hidden="true">↓</span>
              {t.download} {file.label}
            </a>
          ))}
        </div>
      </div>

      <article
        className="on-report border-line mt-10 border-t pt-8"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </section>
  );
}
