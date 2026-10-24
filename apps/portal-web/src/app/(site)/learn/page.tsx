import Link from 'next/link';
import type { Metadata } from 'next';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.learn.title,
  description: messages.learn.subtitle,
};

/**
 * OneNova Learn 模块列表。
 *
 * 模块本体是自包含的静态 HTML，放在 public/learn-modules/ 下，
 * 由 /learn/[module] 用 iframe 嵌入（产品注册表 §2 移植三阶段的第一阶段）。
 */
export default function LearnPage() {
  return (
    <section className="mx-auto max-w-[var(--on-layout-content)] px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">{messages.learn.eyebrow}</p>
        <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">{messages.learn.title}</h1>
        <p className="text-muted max-w-2xl text-lg">{messages.learn.subtitle}</p>
      </div>

      <ul className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {messages.learnModules.map((module) => (
          <li key={module.slug}>
            <Link
              href={`/learn/${module.slug}`}
              className="border-line bg-surface on-lift on-corner flex h-full flex-col gap-3 rounded-[var(--radius-lg)] border p-6"
            >
              <span className="flex items-baseline gap-2.5">
                <span className="text-brand on-numeric text-xs font-semibold tracking-[0.08em]">
                  {module.name}
                </span>
                <span className="text-muted on-numeric text-[0.6875rem]">{module.meta}</span>
              </span>
              <span className="text-lg font-semibold tracking-tight">{module.title}</span>
              <span className="text-muted flex-1 text-sm">{module.blurb}</span>
              {/* 第三方作品写明原作与「非官方」（ADR-0017） */}
              {'credit' in module && (
                <span className="text-muted border-line border-t pt-3 text-xs leading-relaxed">
                  <span className="border-line-strong text-fg mr-2 rounded-[var(--radius-full)] border border-dashed px-2 py-0.5">
                    {messages.productCard.originCurated}
                  </span>
                  {module.credit}
                </span>
              )}
              <span className="text-brand inline-flex items-center gap-1 text-sm font-medium">
                {messages.learn.openModule}
                <span aria-hidden="true">→</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
