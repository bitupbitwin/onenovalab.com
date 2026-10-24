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

/**
 * 产品中心（ADR-0017 场景分类，ADR-0018 左侧场景栏）。
 *
 * 左栏：人生场景（?scene=，主筛选）与形态（?line=，次筛选，沿用旧参数名，旧链接照常可用）。
 * 每个选项后的数字 = 点它之后会看到几项（保留其余筛选与搜索词）。
 * 手机上左栏收成两行横向滑动的按钮。
 *
 * 右侧三种视图：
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

  const searchedAll = searchEntries(allEntries(), query);
  const searched = form ? entriesInForm(form, searchedAll) : searchedAll;
  const visible = scene ? entriesInScene(scene.code, searched) : searched;
  const inScene = scene ? entriesInScene(scene.code, searchedAll) : searchedAll;

  // 筛选链接默认保留搜索词；「清除搜索」传 keepQuery: false
  function href(next: { scene?: string; line?: string; keepQuery?: boolean }) {
    const params = new URLSearchParams();
    if (next.scene) params.set('scene', next.scene);
    if (next.line) params.set('line', next.line);
    if (query && next.keepQuery !== false) params.set('q', query);
    return '/products' + (params.size ? '?' + params.toString() : '');
  }

  return (
    <div className="on-home-inner on-catalog">
      <aside className="on-catalog-side" aria-label={text.filterLabel}>
        <nav aria-labelledby="catalog-scenes">
          <h2 id="catalog-scenes">{text.sceneFilterLabel}</h2>
          <ul className="on-catalog-scenes">
            <li>
              <Link
                href={href({ line: form })}
                aria-current={!scene ? 'page' : undefined}
                className="on-catalog-option on-catalog-option-all"
              >
                <span className="on-catalog-all-mark" aria-hidden="true">
                  {text.filterAllMark}
                </span>
                {text.filterAll}
                <small>{searched.length}</small>
              </Link>
            </li>
            {messages.scenes.map((item) => (
              <li key={item.code}>
                <Link
                  href={href({ scene: item.code, line: form })}
                  aria-current={scene?.code === item.code ? 'page' : undefined}
                  className="on-catalog-option"
                  style={sceneStyle(item)}
                >
                  <SceneSymbol scene={item} className="on-scene-symbol-dot" />
                  {item.name}
                  <small>{entriesInScene(item.code, searched).length}</small>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="catalog-forms">
          <h2 id="catalog-forms">{text.formFilterLabel}</h2>
          <ul className="on-catalog-forms">
            <li>
              <Link
                href={href({ scene: scene?.code })}
                aria-current={!form ? 'page' : undefined}
                className="on-catalog-form"
              >
                <span className="on-catalog-radio" aria-hidden="true" />
                {text.formAll}
                <small>{inScene.length}</small>
              </Link>
            </li>
            {forms.map((code) => (
              <li key={code}>
                <Link
                  href={href({ scene: scene?.code, line: code })}
                  aria-current={form === code ? 'page' : undefined}
                  className="on-catalog-form"
                >
                  <span className="on-catalog-radio" aria-hidden="true" />
                  {containerName(code)}
                  <small>{entriesInForm(code, inScene).length}</small>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="on-catalog-tip">
          {text.lifeTip}
          <Link href="/life">{text.lifeTipAction} →</Link>
        </p>
      </aside>

      <div className="on-catalog-main">
        <div className="on-catalog-top">
          <div>
            <h1 className="on-heading-cjk">{text.title}</h1>
            <p>{text.subtitle}</p>
          </div>
          <form action="/products" method="get" role="search" className="on-catalog-search">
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
          </form>
        </div>
        {query && (
          <p className="on-catalog-query">
            {text.searchResultTitle}「{query}」 · {visible.length} {text.countSuffix}
            <Link href={href({ scene: scene?.code, line: form, keepQuery: false })}>
              {text.searchReset}
            </Link>
          </p>
        )}

        {scene && (
          <header className="on-scene-banner" style={sceneStyle(scene)}>
            <SceneSymbol scene={scene} />
            <div>
              <h2>{scene.name}</h2>
              <p>
                {scene.subtitle} · {scene.note}
              </p>
            </div>
            <span className="on-numeric">
              {visible.length} {text.countSuffix}
            </span>
          </header>
        )}

        {visible.length === 0 ? (
          <p className="on-catalog-empty">{text.empty}</p>
        ) : scene ? (
          <EntryGrid entries={visible} form={form} hideScene={scene.code} />
        ) : query ? (
          <EntryGrid entries={visible} form={form} />
        ) : (
          messages.scenes.map((item) => {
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
                  <SceneSymbol scene={item} className="on-scene-symbol-dot" />
                  <h2 id={'scene-' + item.code}>{item.name}</h2>
                  <p>{item.note}</p>
                  <Link href={href({ scene: item.code, line: form })}>
                    {text.sceneViewAll.replace('{n}', String(total))} →
                  </Link>
                </header>
                <EntryGrid entries={group} form={form} hideScene={item.code} />
              </section>
            );
          })
        )}
      </div>
    </div>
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
