import Link from 'next/link';
import { allProducts, productEntryHref } from '@/features/product/catalog';
import { messages } from '@/messages/zh-CN';

/**
 * 首屏底部的产品滚动条：在线的排前面，筹备中的如实标注。
 *
 * 纯 CSS 跑马灯：列表渲染两遍、整体平移 -50%，首尾无缝衔接。
 * 第二遍是视觉副本（aria-hidden + 不可聚焦），屏幕阅读器与 Tab 只经过一遍。
 * 悬停或键盘聚焦时暂停，方便点击；减少动效时停下并改为可横向滚动。
 */

type TickerItem = { key: string; href: string; name: string; live: boolean };

function tickerItems(): TickerItem[] {
  const products = allProducts();
  const toItem = (p: (typeof products)[number]): TickerItem => ({
    key: p.slug,
    href: productEntryHref(p),
    name: p.displayName,
    live: p.status === 'live',
  });
  return [
    ...products.filter((p) => p.status === 'live').map(toItem),
    ...messages.learnModules.map((m) => ({
      key: `learn-${m.slug}`,
      href: `/learn/${m.slug}`,
      name: m.title,
      live: true,
    })),
    ...products.filter((p) => p.status !== 'live').map(toItem),
  ];
}

export function ProductTicker() {
  const items = tickerItems();
  const home = messages.home;

  const renderRow = (copy: boolean) =>
    items.map((item) => (
      <li key={`${copy ? 'copy' : 'main'}-${item.key}`} aria-hidden={copy || undefined}>
        <Link
          href={item.href}
          tabIndex={copy ? -1 : undefined}
          className="hover:text-brand flex items-center gap-2 whitespace-nowrap transition-colors"
        >
          <span
            aria-hidden="true"
            className={
              item.live
                ? 'size-1.5 rounded-[var(--radius-full)] bg-[var(--on-color-success)]'
                : 'border-muted size-1.5 rounded-[var(--radius-full)] border'
            }
          />
          <span className={item.live ? 'text-fg' : 'text-muted'}>{item.name}</span>
          <span className={item.live ? 'text-muted' : 'text-line-strong'}>
            {item.live ? home.tickerLive : home.tickerPlanned}
          </span>
        </Link>
      </li>
    ));

  return (
    <nav
      aria-label={home.tickerNav}
      className="on-ticker border-line relative flex h-16 items-center border-t bg-[var(--on-color-overlay)]"
    >
      <p className="on-eyebrow text-brand border-line bg-canvas relative z-10 flex h-full shrink-0 items-center gap-2.5 border-r pr-5 pl-4 tracking-[0.16em] sm:pl-6">
        <span aria-hidden="true" className="on-console-live" />
        {home.tickerLabel}
      </p>
      <div className="on-ticker-viewport min-w-0 flex-1">
        <ul className="on-ticker-track flex w-max gap-11 pl-11 text-sm">
          {renderRow(false)}
          {renderRow(true)}
        </ul>
      </div>
    </nav>
  );
}
