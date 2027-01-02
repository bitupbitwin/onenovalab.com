import Image from 'next/image';
import Link from 'next/link';
import { clientEnv } from '@/lib/env';
import { messages } from '@/messages/zh-CN';
import { PlaygroundIcon } from '@/features/home/PlaygroundArt';
import { OwnerMenu } from '@/features/owner/OwnerMenu';
import { MobileDock } from '@/features/pwa/MobileDock';
import { MobileMenu } from './MobileMenu';

// 社区主导航保持四个清晰任务；产品、学习与下载仍从主题、页脚和既有 URL 进入。
const NAV_ITEMS = [
  { href: '/community', label: '生活分享' },
  { href: '/questions', label: '互助问答' },
  { href: '/topics', label: '主题广场' },
  { href: '/my', label: '我的空间' },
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
            <li className="lake-current"><Link href="/" aria-current="page">首页</Link></li>
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
          <div className="on-site-nav-actions">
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
