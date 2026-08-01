import type { Metadata } from 'next';
import { ButtonLink } from '@/features/shared/Button';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.about.title,
  description: messages.about.lead,
};

/**
 * 关于页。
 *
 * 承载设计规范 §7 的个人化模块 —— 中英并列的四行短句。
 * 这一段刻意保持简短：一个人做的产品，介绍不该写成公司简介。
 */
export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[var(--on-layout-content)] px-4 py-16 sm:px-6 sm:py-20">
      <header className="flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">{messages.about.eyebrow}</p>
        <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">{messages.about.title}</h1>
        <p className="text-muted max-w-2xl text-lg leading-relaxed">{messages.about.lead}</p>
      </header>

      {/* 个人化模块 */}
      <section className="border-line mt-14 grid grid-cols-1 gap-8 border-t pt-10 sm:grid-cols-2">
        <ul className="flex flex-col gap-1.5">
          {messages.about.identityEn.map((line) => (
            <li key={line} className="on-numeric text-xl font-semibold tracking-tight">
              {line}
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-1.5">
          {messages.about.identityZh.map((line) => (
            <li key={line} className="on-heading-cjk text-muted text-xl">
              {line}
            </li>
          ))}
        </ul>
      </section>

      {/* 三条原则 */}
      <section className="mt-16">
        <h2 className="on-heading-cjk text-2xl font-semibold">{messages.about.principlesTitle}</h2>
        <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {messages.about.principles.map((p) => (
            <li
              key={p.name}
              className="border-line bg-surface on-corner flex flex-col gap-2.5 rounded-[var(--radius-lg)] border p-6"
            >
              <span className="text-brand on-numeric text-xs font-semibold tracking-[0.08em]">
                {p.name}
              </span>
              <p className="text-muted text-sm leading-relaxed">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 做事方式 */}
      <section className="border-line mt-16 border-t pt-10">
        <h2 className="on-heading-cjk text-2xl font-semibold">{messages.about.buildTitle}</h2>
        <p className="text-muted mt-4 max-w-2xl text-lg leading-relaxed">
          {messages.about.buildBody}
        </p>
        <div className="mt-8">
          <ButtonLink href="/contact" variant="secondary">
            {messages.about.contactCta}
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
