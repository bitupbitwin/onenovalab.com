import type { Metadata } from 'next';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.contact.title,
  description: messages.contact.lead,
};

/**
 * 联系与反馈。
 *
 * 站内反馈表单要写 ops.feedback，依赖 M1 后端，尚未开放。
 * 在那之前如实指向 GitHub Issues —— 放一个点了没反应的表单更糟。
 */
export default function ContactPage() {
  return (
    <div className="mx-auto max-w-[var(--on-layout-prose)] px-4 py-16 sm:px-6 sm:py-20">
      <header className="flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">{messages.contact.eyebrow}</p>
        <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">
          {messages.contact.title}
        </h1>
        <p className="text-muted text-lg leading-relaxed">{messages.contact.lead}</p>
      </header>

      <section className="mt-12">
        <h2 className="on-heading-cjk text-lg font-semibold">{messages.contact.channelsTitle}</h2>

        <div className="border-line bg-surface mt-4 flex flex-col gap-2 rounded-[var(--radius-lg)] border p-6">
          <a
            href={messages.contact.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="text-brand w-fit font-medium hover:underline"
          >
            {messages.contact.githubLabel}
            <span aria-hidden="true"> ↗</span>
          </a>
          <p className="text-muted text-sm leading-relaxed">{messages.contact.githubHint}</p>
        </div>

        <div className="border-line mt-3 flex flex-col gap-2 rounded-[var(--radius-lg)] border border-dashed p-6">
          <p className="font-medium">{messages.contact.formTitle}</p>
          <p className="text-muted text-sm leading-relaxed">{messages.contact.formHint}</p>
        </div>
      </section>

      <section className="border-line mt-12 border-t pt-8">
        <h2 className="on-heading-cjk text-lg font-semibold">{messages.contact.bugTitle}</h2>
        <ul className="text-muted mt-4 flex flex-col gap-2 text-sm">
          {messages.contact.bugItems.map((item) => (
            <li key={item} className="flex gap-2.5">
              <span className="text-brand shrink-0" aria-hidden="true">
                ·
              </span>
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
