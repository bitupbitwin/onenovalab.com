import { messages } from '@/messages/zh-CN';

/**
 * 产品目录查询。
 *
 * 数据当前来自 messages.catalog（临时，源头是 docs/product-registry.md）。
 * M1 接入 catalog API 后只需换掉这一层的实现，页面不动。
 */

export type CatalogProduct = (typeof messages.catalog)[number];
export type ContainerCode = (typeof messages.categories)[number]['code'];
export type LearnModule = (typeof messages.learnModules)[number];
export type Scene = (typeof messages.scenes)[number];

/**
 * 产品中心里的一条：产品或学习模块（ADR-0017）。
 *
 * 两者共用人生场景、形态筛选与搜索；只有入口不同 —— 产品有详情页，
 * 模块直接进 /learn/<slug>。
 */
export type CatalogEntry =
  | { kind: 'product'; item: CatalogProduct }
  | { kind: 'module'; item: LearnModule };

export type EntryOrigin = 'curated' | 'adapted';

export function allProducts(): readonly CatalogProduct[] {
  return messages.catalog;
}

export function findProduct(slug: string): CatalogProduct | undefined {
  return messages.catalog.find((p) => p.slug === slug);
}

/**
 * 按展示容器筛选。
 *
 * 匹配的是 containers 数组而不是单一产品线 —— 一个产品可以同时是
 * 在线工具和桌面软件（注册表 §7：跨形态用 platforms 表达，不建两条记录）。
 */
export function productsIn(container: string): readonly CatalogProduct[] {
  return messages.catalog.filter((p) => (p.containers as readonly string[]).includes(container));
}

/** 能立刻用的排前面 —— 首页只展示真正可用或已确认的东西 */
export function featuredProducts(limit = 3): readonly CatalogProduct[] {
  return [...messages.catalog]
    .sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live'))
    .slice(0, limit);
}

export function containerName(code: string): string {
  return messages.categories.find((c) => c.code === code)?.nameZh ?? code;
}

export function isLive(product: CatalogProduct): boolean {
  return product.status === 'live';
}

/** 在线可用的入口。planned 产品没有这个字段，返回 undefined */
export function toolHrefOf(product: CatalogProduct): string | undefined {
  if (product.status !== 'live') return undefined;
  return 'toolHref' in product ? product.toolHref : undefined;
}

/** 站外推荐：由第三方网站提供，只给链接，在新标签页打开 */
export function externalOf(
  product: CatalogProduct,
): { href: string; name: string; ownSubsite: boolean } | undefined {
  return 'externalHref' in product && 'externalName' in product
    ? {
        href: product.externalHref,
        name: product.externalName,
        // 自有子站（如 models.onenovalab.com）也走独立域名、新标签页打开，但不能标成「非本站出品」
        ownSubsite: 'ownSubsite' in product && product.ownSubsite === true,
      }
    : undefined;
}

/** 下载页入口。只有已上架安装包的产品才有这个字段 */
export function downloadHrefOf(product: CatalogProduct): string | undefined {
  return 'downloadHref' in product ? product.downloadHref : undefined;
}

export type ProductAction =
  | { kind: 'tool'; href: string }
  | { kind: 'detail'; href: string }
  | { kind: 'external'; href: string; name: string; ownSubsite: boolean }
  | { kind: 'none' };

/**
 * 产品卡片的主按钮（ADR-0021）。
 *   - 打开网页就能用的：「立即使用」直接进工具，试一下就是最好的介绍；
 *   - 要下载安装的：「了解并下载」先进详情页看介绍和截图，下载就在详情页里；
 *   - 两者都有的（如房贷计算器）：在移动应用 / 电脑软件 / 浏览器扩展分类里按要下载的处理。
 * 主按钮已经通往详情页时（detail），卡片不再另放「查看详情」。
 */
export function productAction(product: CatalogProduct, form?: string): ProductAction {
  const tool = toolHrefOf(product);
  const downloadable = downloadHrefOf(product) !== undefined;
  const inDownloadForm = form !== undefined && form !== 'online' && form !== 'learn';
  if (tool && !(downloadable && inDownloadForm)) return { kind: 'tool', href: tool };
  if (downloadable) return { kind: 'detail', href: '/products/' + product.slug };
  const external = externalOf(product);
  if (external) return { kind: 'external', ...external };
  return { kind: 'none' };
}

function normalize(text: string): string {
  return text.normalize('NFKC').toLocaleLowerCase('zh-CN');
}

function searchTerms(query: string): string[] {
  return normalize(query.trim()).split(/\s+/).filter(Boolean);
}

/** 搜索只读取公开目录；多个关键词都匹配，空白查询保留原结果。 */
export function searchProducts(
  products: readonly CatalogProduct[],
  query: string,
): readonly CatalogProduct[] {
  const terms = searchTerms(query);
  if (!terms.length) return products;
  return products.filter((product) => {
    const content = normalize(
      [product.displayName, product.name, product.slug, product.problem, product.blurb].join(' '),
    );
    return terms.every((term) => content.includes(term));
  });
}

/* ───────────── 人生场景（ADR-0017） ───────────── */

/** 产品在前、学习模块在后，各自保持注册表顺序 */
export function allEntries(): readonly CatalogEntry[] {
  return [
    ...messages.catalog.map((item): CatalogEntry => ({ kind: 'product', item })),
    ...messages.learnModules.map((item): CatalogEntry => ({ kind: 'module', item })),
  ];
}

/** 首页滚动带：站长自己做的、已上线的产品；同类只留一个（messages.playground.marqueeSkip） */
export function marqueeProducts(): CatalogProduct[] {
  const skip = new Set<string>(messages.playground.marqueeSkip);
  return allProducts().filter(
    (p) => isLive(p) && !skip.has(p.slug) && !('origin' in p && p.origin === 'curated'),
  );
}

/** 按 slug 找产品或学习模块；下线的学习模块不在目录里，返回 undefined */
export function findEntry(slug: string): CatalogEntry | undefined {
  return allEntries().find((entry) => entry.item.slug === slug);
}

export function entryKey(entry: CatalogEntry): string {
  return entry.kind + ':' + entry.item.slug;
}

export function entryTitle(entry: CatalogEntry): string {
  return entry.kind === 'product' ? entry.item.displayName : entry.item.title;
}

/** 第一个是主场景 */
export function entryScenes(entry: CatalogEntry): readonly string[] {
  return entry.item.scenes;
}

/** 学习模块没有 containers，统一算作「互动学习」形态 */
export function entryForms(entry: CatalogEntry): readonly string[] {
  return entry.kind === 'product' ? entry.item.containers : ['learn'];
}

export function entryOrigin(entry: CatalogEntry): EntryOrigin | undefined {
  // learnModules 经过 .filter() 后字面量类型被放宽成 string，这里显式收窄
  const origin: string | undefined = 'origin' in entry.item ? entry.item.origin : undefined;
  return origin === 'curated' || origin === 'adapted' ? origin : undefined;
}

// 新手父母的使用说明已在工具内，首页和目录不再经过介绍页。
export function productEntryHref(product: CatalogProduct): string {
  if (product.slug === 'fresh-parents') return toolHrefOf(product) ?? '/tools/fresh-parents';
  return '/products/' + product.slug;
}

export function entryDetailHref(entry: CatalogEntry): string {
  return entry.kind === 'product' ? productEntryHref(entry.item) : '/learn/' + entry.item.slug;
}

export function findScene(code: string | undefined): Scene | undefined {
  return messages.scenes.find((scene) => scene.code === code);
}

export function sceneName(code: string): string {
  return findScene(code)?.name ?? code;
}

/** 场景下的全部条目：以它为主场景的排前面，次场景挂进来的排后面 */
export function entriesInScene(
  code: string,
  entries: readonly CatalogEntry[] = allEntries(),
): readonly CatalogEntry[] {
  const members = entries.filter((entry) => entryScenes(entry).includes(code));
  return [
    ...members.filter((entry) => entryScenes(entry)[0] === code),
    ...members.filter((entry) => entryScenes(entry)[0] !== code),
  ];
}

/** 「全部」视图按主场景分组：每条只出现一次 */
export function entriesWithPrimaryScene(
  code: string,
  entries: readonly CatalogEntry[] = allEntries(),
): readonly CatalogEntry[] {
  return entries.filter((entry) => entryScenes(entry)[0] === code);
}

export function entriesInForm(
  form: string,
  entries: readonly CatalogEntry[] = allEntries(),
): readonly CatalogEntry[] {
  return entries.filter((entry) => entryForms(entry).includes(form));
}

/** 形态筛选条只列有内容的形态：Learn 之外的 Labs 永远不进产品中心 */
export function entryFormCodes(): readonly string[] {
  return messages.categories
    .map((category) => category.code)
    .filter((code) => code !== 'labs' && entriesInForm(code).length > 0);
}

/** 场景名与副标题也参与搜索：搜「育儿」能找到整个「学做爸妈」 */
export function searchEntries(
  entries: readonly CatalogEntry[],
  query: string,
): readonly CatalogEntry[] {
  const terms = searchTerms(query);
  if (!terms.length) return entries;
  return entries.filter((entry) => {
    const own =
      entry.kind === 'product'
        ? [
            entry.item.displayName,
            entry.item.name,
            entry.item.problem,
            entry.item.blurb,
            'keywords' in entry.item ? entry.item.keywords : '',
          ]
        : [entry.item.title, entry.item.name, entry.item.blurb, entry.item.meta];
    const scenes = entryScenes(entry).flatMap((code) => {
      const scene = findScene(code);
      return scene ? [scene.name, scene.subtitle] : [];
    });
    const content = normalize([...own, entry.item.slug, ...scenes].join(' '));
    return terms.every((term) => content.includes(term));
  });
}
