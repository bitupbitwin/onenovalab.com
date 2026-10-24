import Link from 'next/link';
import type { Metadata } from 'next';
import { EntryCard } from '@/features/product/EntryCard';
import { SceneSymbol, sceneStyle } from '@/features/product/SceneMark';
import {
  allEntries,
  containerName,
  entriesInForm,
  entriesInScene,
  entriesWithPrimaryScene,
  entryFormCodes,
  entryKey,
  findScene,
  searchEntries,
  type CatalogEntry,
} from '@/features/product/catalog';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.products.title,
  description: messages.products.subtitle,
};

const text = messages.products;

/** 「全部」视图里每个场景先露几张，再多就给「看这一类全部」 */
const GROUP_PREVIEW = 6;

/**
 * 产品中心（ADR-0017）。
 *
 * 主分类是人生场景（?scene=），交付形态降为次级筛选（?line=，沿用旧参数名，
 * 旧链接 /products?line=mobile 照常可用）。产品与学习模块一起出现。
 *
 * 三种视图：
 *   有搜索词      → 平铺结果
 *   选了场景      → 场景横幅 + 该场景全部条目（含次场景挂进来的）
 *   都没有        → 按主场景分组，每条只出现一次
 */
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ scene?: string; line?: string; q?: string }>;
}) {
  const { scene: sceneParam, line, q } = await searchParams;
  const query = typeof q === 'string' ? q.trim().slice(0, 100) : '';
  const scene = findScene(sceneParam);
  const forms = entryFormCodes();
  const form = forms.find((code) => code === line);

  const inForm = form ? entriesInForm(form) : allEntries();
  const searched = searchEntries(inForm, query);
  const visible = scene ? entriesInScene(scene.code, searched) : searched;

  function href(next: { scene?: string; line?: string }) {
    const params = new URLSearchParams();
    if (next.scene) params.set('scene', next.scene);
    if (next.line) params.set('line', next.line);
    if (query) params.set('q', query);
    return '/products' + (params.size ? '?' + params.toString() : '');
  }

  return (
    <section className="mx-auto max-w-[var(--on-layout-content)] px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-2">
        <p className="on-eyebrow on-eyebrow-cjk">{text.eyebrow}</p>
        <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">{text.title}</h1>
        <p className="text-muted max-w-2xl text-base sm:text-lg">{text.subtitle}</p>
      </div>

      <form action="/products" method="get" role="search" className="on-products-search">
        {scene && <input type="hidden" name="scene" value={scene.code} />}
        {form && <input type="hidden" name="line" value={form} />}
        <label htmlFor="product-query" className="sr-only">
          {text.searchLabel}
        </label>
        <input
          key={query}
          id="product-query"
          type="search"
          name="q"
          defaultValue={query}
          maxLength={100}
          placeholder={text.searchPlaceholder}
        />
        <button type="submit">{text.searchSubmit}</button>
        {query && (
          <Link href={href({ scene: scene?.code, line: form })} className="text-brand text-sm">
            {text.searchReset}
          </Link>
        )}
      </form>

      <nav className="on-scene-chips" aria-label={text.sceneFilterLabel}>
        <Link
          href={href({ line: form })}
          aria-current={!scene ? 'page' : undefined}
          className="on-scene-chip on-scene-chip-all"
        >
          {text.filterAll}
          <small>{searched.length}</small>
        </Link>
        {messages.scenes.map((item) => (
          <Link
            key={item.code}
            href={href({ scene: item.code, line: form })}
            aria-current={scene?.code === item.code ? 'page' : undefined}
            className="on-scene-chip"
            style={sceneStyle(item)}
          >
            <SceneSymbol scene={item} className="on-scene-symbol-dot" />
            {item.name}
            <small>{entriesInScene(item.code, searched).length}</small>
          </Link>
        ))}
      </nav>

      <nav className="on-form-filter" aria-label={text.formLabel}>
        <span>{text.formFilterLabel}</span>
        <Link
          href={href({ scene: scene?.code })}
          aria-current={!form ? 'page' : undefined}
        >
          {text.formAll}
        </Link>
        {forms.map((code) => (
          <Link
            key={code}
            href={href({ scene: scene?.code, line: code })}
            aria-current={form === code ? 'page' : undefined}
          >
            {containerName(code)}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {visible.length === 0 ? (
          <p className="border-line text-muted rounded-[var(--radius-lg)] border border-dashed p-10 text-center text-sm">
            {text.empty}
          </p>
        ) : scene ? (
          <section style={sceneStyle(scene)} aria-labelledby="scene-title">
            <header className="on-scene-banner">
              <SceneSymbol scene={scene} />
              <div>
                <h2 id="scene-title">{scene.name}</h2>
                <p className="on-scene-banner-subtitle">{scene.subtitle}</p>
                <p className="on-scene-banner-note">{scene.note}</p>
              </div>
              <span className="on-scene-banner-count on-numeric">
                {visible.length} {text.countSuffix}
              </span>
            </header>
            <EntryGrid entries={visible} form={form} hideScene={scene.code} />
          </section>
        ) : query ? (
          <section aria-labelledby="search-title">
            <h2 id="search-title" className="on-products-result-title">
              {text.searchResultTitle}
              <span className="on-numeric">
                {visible.length} {text.countSuffix}
              </span>
            </h2>
            <EntryGrid entries={visible} form={form} />
          </section>
        ) : (
          <div className="flex flex-col gap-5">
            {messages.scenes.map((item) => {
              const group = entriesWithPrimaryScene(item.code, visible);
              if (!group.length) return null;
              const total = entriesInScene(item.code, visible).length;
              return (
                <section
                  key={item.code}
                  className="on-scene-group"
                  style={sceneStyle(item)}
                  aria-labelledby={'scene-' + item.code}
                >
                  <header className="on-scene-group-head">
                    <SceneSymbol scene={item} />
                    <div>
                      <h2 id={'scene-' + item.code}>{item.name}</h2>
                      <p>{item.note}</p>
                    </div>
                    <Link href={href({ scene: item.code, line: form })}>
                      {text.sceneViewAll.replace('{n}', String(total))}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </header>
                  <EntryGrid
                    entries={group.slice(0, GROUP_PREVIEW)}
                    form={form}
                    hideScene={item.code}
                  />
                </section>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function EntryGrid({
  entries,
  form,
  hideScene,
}: {
  entries: readonly CatalogEntry[];
  form?: string;
  hideScene?: string;
}) {
  return (
    <ul className="on-entry-grid">
      {entries.map((entry) => (
        <li key={entryKey(entry)}>
          <EntryCard entry={entry} form={form} hideScene={hideScene} />
        </li>
      ))}
    </ul>
  );
}
