import Link from 'next/link';
import { messages } from '@/messages/zh-CN';

export default function HomePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-32">
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
        {messages.home.heroTitle}
      </h1>
      <p
        className="mt-5 max-w-2xl text-lg sm:text-xl"
        style={{ color: 'var(--on-color-text-muted)' }}
      >
        {messages.home.heroSubtitle}
      </p>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/products"
          className="rounded-[var(--radius-md)] px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-80"
          style={{
            backgroundColor: 'var(--on-color-brand)',
            color: 'var(--on-color-brand-contrast)',
          }}
        >
          {messages.home.exploreProducts}
        </Link>
        <Link
          href="/downloads"
          className="rounded-[var(--radius-md)] border px-5 py-2.5 text-sm font-medium transition-colors"
          style={{ borderColor: 'var(--on-color-border)' }}
        >
          {messages.home.goToDownloads}
        </Link>
      </div>
    </section>
  );
}
