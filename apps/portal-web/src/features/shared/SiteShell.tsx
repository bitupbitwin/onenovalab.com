import Image from 'next/image';
import Link from 'next/link';
import { clientEnv } from '@/lib/env';
import { messages } from '@/messages/zh-CN';
import { PlaygroundIcon } from '@/features/home/PlaygroundArt';
import { OwnerMenu } from '@/features/owner/OwnerMenu';
import { MobileDock } from '@/features/pwa/MobileDock';
import { MobileMenu } from './MobileMenu';

// ADR-0018：实验室还是空的，先从主导航撤下（页面与页脚入口保留）；新增人生记录
const NAV_ITEMS = [
  { href: '/', label: messages.nav.home },
  { href: '/topics', label: '主题广场' },
  { href: '/life', label: messages.nav.life },
  { href: '/community', label: messages.nav.community },
  { href: '/questions', label: messages.nav.questions },
  { href: '/products', label: messages.nav.products },
  { href: '/learn', label: messages.nav.learn },
  { href: '/downloads', label: messages.nav.downloads },
  { href: '/about', label: messages.nav.about },
] as const;

const FOOTER_GROUPS = [
  {
    title: messages.footer.discover,
    links: [
      { href: '/topics', label: '主题广场' },
      { href: '/products', label: messages.footer.allProducts },
      { href: '/life', label: messages.footer.life },
      { href: '/community', label: messages.nav.community },
      { href: '/questions', label: messages.nav.questions },
      { href: '/downloads', label: messages.footer.downloads },
      { href: '/learn', label: messages.footer.learn },
    ],
  },
  {
    title: messages.footer.laboratory,
    links: [
      { href: '/labs', label: messages.footer.labs },
      { href: '/about', label: messages.footer.about },
      { href: '/my', label: '我的记录与安装' },
      { href: '/contact', label: messages.nav.contact },
    ],
  },
  {
    title: messages.footer.legal,
    links: [
      { href: '/legal/privacy', label: messages.footer.privacy },
      { href: '/legal/terms', label: messages.footer.terms },
    ],
  },
];

/** ADR-0016：公开站点采用固定淡色外壳，移动导航保留原生 details（MobileMenu 补上点外部等关闭时机）。 */
export function SiteShell({ children }: { children: React.ReactNode }) {
  const showDevBanner = clientEnv.NEXT_PUBLIC_SITE_ENV !== 'production';
  return (
    <div id="top" className="on-site-playground flex min-h-dvh flex-col">
      <a href="#main" className="on-skip-link">
        {messages.nav.skipToContent}
      </a>
      {showDevBanner && (
        <div className="bg-subtle px-4 py-1.5 text-center text-xs">{messages.common.devBanner}</div>
      )}
      <header className="on-site-header">
        <nav className="on-home-inner on-site-nav" aria-label={messages.nav.primaryNav}>
          <Link href="/" className="on-site-brand">
            <span className="on-site-brand-mark">
              <PlaygroundIcon name="sparkle" />
            </span>
            {messages.brand.name}
          </Link>
          <ul className="on-site-nav-links">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
          <div className="on-site-nav-actions">
            <Link className="my-desktop" href="/my">我的</Link>
            <OwnerMenu loginLabel={messages.nav.login} />
            <MobileMenu label={messages.nav.openMenu} items={NAV_ITEMS} />
          </div>
        </nav>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="on-site-footer">
        <div className="on-home-inner">
          <div className="on-site-footer-main">
            <div>
              <Link href="/" className="on-site-footer-brand">
                {messages.brand.name}
                <PlaygroundIcon name="sparkle" />
              </Link>
              <p>{messages.brand.tagline}</p>
            </div>
            <nav
              className="on-site-footer-links"
              aria-label={messages.footer.discover + '、' + messages.footer.legal}
            >
              {FOOTER_GROUPS.map((group) => (
                <div key={group.title}>
                  <h2>{group.title}</h2>
                  {group.links.map((link) => (
                    <Link key={link.href} href={link.href}>
                      {link.label}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
          </div>
          <div className="on-site-footer-bottom">
            <span>© {messages.brand.name}</span>
            <div>
              <a href={messages.filing.icpUrl} target="_blank" rel="noreferrer">
                {messages.filing.icpNumber}
              </a>
              <a
                href={messages.filing.psbUrl}
                target="_blank"
                rel="noreferrer"
                className="on-site-psb"
              >
                <Image src="/images/beian-psb.png" alt="" width={18} height={20} unoptimized />
                {messages.filing.psbNumber}
              </a>
            </div>
            <a href="#top">{messages.footer.backToTop} ↑</a>
          </div>
        </div>
      </footer>
      <MobileDock />
    </div>
  );
}
