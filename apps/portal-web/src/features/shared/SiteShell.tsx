import Image from 'next/image';
import Link from 'next/link';
import { clientEnv } from '@/lib/env';
import { messages } from '@/messages/zh-CN';
import { ButtonLink } from './Button';
import { ThemeToggle } from './ThemeToggle';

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
 * 移动端导航用原生 <details> 折叠 —— 零 JavaScript，键盘可操作，
 * 服务端渲染即可用（设计规范 §10.1 首页 JS 预算 40 KB）。
 *
 * 品牌标识 MVP 使用文字标识 + 一个落点光点（D-08），正式 Logo 后续替换。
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
          style={{ background: 'var(--on-color-warning)', color: 'oklch(0.16 0.008 254)' }}
        >
          {messages.common.devBanner}
        </div>
      )}

      <header className="border-line sticky top-0 z-40 border-b bg-[var(--on-color-overlay)] backdrop-blur-md">
        <nav
          className="mx-auto flex h-16 max-w-[var(--on-layout-wide)] items-center gap-7 px-4 sm:px-6"
          aria-label={messages.nav.primaryNav}
        >
          <Link href="/" className="flex shrink-0 items-center gap-2.5 font-semibold tracking-tight">
            {/*
              品牌标识是轨道的「核」，不是落点 —— 因此用节点青色而非落点橙色。
              橙色预算：一屏最多一个橙色实心元素，首屏那一个留给 Hero 的主 CTA。
            */}
            <span
              aria-hidden="true"
              className="bg-node size-2.25 shrink-0 rounded-[var(--radius-full)] ring-4 ring-[var(--on-color-node)]/20"
            />
            {messages.brand.name}
          </Link>

          <ul className="hidden items-center gap-5 text-sm md:flex">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-muted hover:text-fg transition-colors duration-[var(--on-duration-fast)]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>

            {/* 登录不是首页的主操作，主操作是「探索产品」—— 所以走描边而非橙色实心 */}
            <ButtonLink href="/account/login" variant="secondary" size="sm">
              {messages.nav.login}
            </ButtonLink>

            {/* 移动端导航：原生折叠，零 JS */}
            <details className="group relative md:hidden">
              <summary
                className="border-line-strong text-muted grid size-11 cursor-pointer list-none place-content-center rounded-[var(--radius-md)] border [&::-webkit-details-marker]:hidden"
                aria-label={messages.nav.openMenu}
              >
                <span aria-hidden="true" className="flex flex-col gap-1">
                  <span className="bg-muted block h-px w-4" />
                  <span className="bg-muted block h-px w-4" />
                  <span className="bg-muted block h-px w-4" />
                </span>
              </summary>

              <ul className="border-line bg-surface absolute right-0 z-50 mt-2 flex w-44 flex-col gap-1 rounded-[var(--radius-lg)] border p-2 shadow-[var(--on-shadow-lg)]">
                {NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="hover:bg-subtle block rounded-[var(--radius-sm)] px-3 py-2 text-sm"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li className="border-line mt-1 border-t pt-2 sm:hidden">
                  <div className="px-1">
                    <ThemeToggle />
                  </div>
                </li>
              </ul>
            </details>
          </div>
        </nav>
      </header>

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="border-line border-t">
        <div className="text-muted mx-auto flex max-w-[var(--on-layout-content)] flex-col gap-2 px-4 py-10 text-sm sm:px-6">
          <p className="text-fg font-medium">{messages.brand.name}</p>
          <p>{messages.brand.tagline}</p>
          <div className="mt-2 flex flex-wrap gap-4">
            <Link href="/legal/privacy" className="hover:text-fg transition-colors">
              隐私政策
            </Link>
            <Link href="/legal/terms" className="hover:text-fg transition-colors">
              用户协议
            </Link>
            <Link href="/contact" className="hover:text-fg transition-colors">
              {messages.nav.contact}
            </Link>
          </div>
          {/* 两个备案号都须链接到各自的查询系统。M1 后改由 site_settings 注入 */}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <a
              href={messages.filing.icpUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-fg w-fit transition-colors"
            >
              {messages.filing.icpNumber}
            </a>
            {/* 公安部要求格式：备案编号图标在前、备案号在后。图标 1.4 KB，不走优化管线 */}
            <a
              href={messages.filing.psbUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-fg inline-flex w-fit items-center gap-1 transition-colors"
            >
              <Image src="/images/beian-psb.png" alt="" width={18} height={20} unoptimized />
              {messages.filing.psbNumber}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
