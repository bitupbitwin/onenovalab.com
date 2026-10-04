import Link from 'next/link';
import type { Metadata } from 'next';
import { ProductCard } from '@/features/product/ProductCard';
import {
  allProducts,
  containerCounts,
  productsIn,
  searchProducts,
} from '@/features/product/catalog';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.products.title,
  description: messages.products.subtitle,
};

/**
 * 产品中心。
 *
 * 首页的六个分类卡与首屏轨道节点都链到这里，带 ?line=<容器 code>。
 * 筛选匹配的是产品的 containers 数组 —— 一个产品可以同时出现在
 * 「在线工具」和「桌面软件」下，不需要建两条记录（注册表 §7）。
 */
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ line?: string; q?: string }>;
}) {
  const { line, q } = await searchParams;
  const query = typeof q === 'string' ? q.trim().slice(0, 100) : '';
  const counts = containerCounts();

  // Learn 与 Labs 有各自的页面，产品中心只筛四类交付形态
  const filters = messages.categories.filter((c) => c.code !== 'learn' && c.code !== 'labs');
  const active = filters.some((f) => f.code === line) ? line : undefined;
  const products = searchProducts(active ? productsIn(active) : allProducts(), query);
  function filterHref(line?: string) {
    const params = new URLSearchParams();
    if (line) params.set('line', line);
    if (query) params.set('q', query);
    return '/products' + (params.size ? '?' + params.toString() : '');
  }

  return (
    <section className="mx-auto max-w-[var(--on-layout-content)] px-4 py-16 sm:px-6 sm:py-20">
      <div className="flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">{messages.products.eyebrow}</p>
        <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">
          {messages.products.title}
        </h1>
        <p className="text-muted max-w-2xl text-lg">{messages.products.subtitle}</p>
      </div>

      <form
        action="/products"
        method="get"
        role="search"
        className="mt-8 flex flex-wrap items-center gap-3"
      >
        {active && <input type="hidden" name="line" value={active} />}
        <label htmlFor="product-query" className="sr-only">
          {messages.products.searchLabel}
        </label>
        <input
          key={query}
          id="product-query"
          type="search"
          name="q"
          defaultValue={query}
          maxLength={100}
          placeholder={messages.products.searchPlaceholder}
          className="border-line-strong bg-surface min-w-0 flex-1 rounded-xl border px-4 py-3"
        />
        <button
          type="submit"
          className="bg-impact text-impact-contrast cursor-pointer rounded-full px-5 py-3 text-sm font-semibold"
        >
          {messages.products.searchSubmit}
        </button>
        {query && (
          <Link
            href={active ? '/products?line=' + active : '/products'}
            className="text-brand text-sm"
          >
            {messages.products.searchReset}
          </Link>
        )}
      </form>

      <nav className="mt-8 flex flex-wrap gap-2" aria-label={messages.products.formLabel}>
        <FilterChip href={filterHref()} label={messages.products.filterAll} active={!active} />
        {filters.map((f) => (
          <FilterChip
            key={f.code}
            href={filterHref(f.code)}
            label={f.nameZh}
            count={counts[f.code]}
            active={active === f.code}
          />
        ))}
      </nav>

      <p className="text-muted on-numeric mt-4 text-xs">
        {products.length} {messages.products.countSuffix}
      </p>

      {products.length === 0 ? (
        <p className="border-line text-muted mt-8 rounded-[var(--radius-lg)] border border-dashed p-10 text-center text-sm">
          {messages.products.empty}
        </p>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <li key={product.slug}>
              <ProductCard product={product} container={active} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FilterChip({
  href,
  label,
  count,
  active,
}: {
  href: string;
  label: string;
  count?: number;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={[
        'inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-full)] border px-4 text-sm transition-colors',
        active
          ? 'bg-fg text-canvas border-transparent font-medium'
          : 'border-line-strong text-muted hover:text-fg',
      ].join(' ')}
    >
      {label}
      {count !== undefined && <span className="on-numeric text-[0.6875rem]">{count}</span>}
    </Link>
  );
}
