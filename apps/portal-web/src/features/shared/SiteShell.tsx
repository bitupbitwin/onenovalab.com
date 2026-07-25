import Link from 'next/link';
import { clientEnv } from '@/lib/env';
import { messages } from '@/messages/zh-CN';

const NAV_ITEMS = [
  { href: '/products', label: messages.nav.products },
  { href: '/downloads', label: messages.nav.downloads },
  { href: '/learn', label: messages.nav.learn },
  { href: '/labs', label: messages.nav.labs },
  { href: '/about', label: messages.nav.about },
] as const;

/**
 * 公开站点外壳：跳转链接 + 页头 + 主内容 + 页脚。
 *
 * 品牌标识 MVP 使用文字标识（D-08），正式 Logo 后续替换。
 */
export function SiteShell({ children }: { children: React.ReactNode }) {
  const showDevBanner = clientEnv.NEXT_PUBLIC_SITE_ENV !== 'production';

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="on-skip-link">
        {messages.nav.skipToContent}
      </a>

      {showDevBanner && (
        <div
          className="px-4 py-1.5 text-center text-xs font-medium"
          style={{ background: 'var(--on-color-warning)', color: 'oklch(0.2 0 0)' }}
        >
          {messages.common.devBanner}
        </div>
      )}

      <header
        className="sticky top-0 z-40 border-b backdrop-blur"
        style={{
          borderColor: 'var(--on-color-border)',
          backgroundColor: 'color-mix(in oklch, var(--on-color-bg) 85%, transparent)',
        }}
      >
        <nav
          className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6"
          aria-label="主导航"
        >
          <Link href="/" className="text-base font-semibold tracking-tight">
            {messages.brand.name}
          </Link>

          <ul className="hidden items-center gap-5 text-sm md:flex">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="transition-colors hover:opacity-70"
                  style={{ color: 'var(--on-color-text-muted)' }}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="ml-auto">
            <Link
              href="/account/login"
              className="rounded-[var(--radius-md)] px-3 py-1.5 text-sm font-medium transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--on-color-brand)',
                color: 'var(--on-color-brand-contrast)',
              }}
            >
              {messages.nav.login}
            </Link>
          </div>
        </nav>
      </header>

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="border-t" style={{ borderColor: 'var(--on-color-border)' }}>
        <div
          className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm sm:px-6"
          style={{ color: 'var(--on-color-text-muted)' }}
        >
          <p className="font-medium" style={{ color: 'var(--on-color-text)' }}>
            {messages.brand.name}
          </p>
          <p>{messages.brand.tagline}</p>
          <div className="mt-2 flex flex-wrap gap-4">
            <Link href="/legal/privacy" className="hover:underline">
              隐私政策
            </Link>
            <Link href="/legal/terms" className="hover:underline">
              用户协议
            </Link>
            <Link href="/contact" className="hover:underline">
              {messages.nav.contact}
            </Link>
          </div>
          {/* 备案号在备案通过后由后台 site_settings 注入 */}
        </div>
      </footer>
    </div>
  );
}
