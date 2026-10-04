import { messages } from '@/messages/zh-CN';

/**
 * 产品目录查询。
 *
 * 数据当前来自 messages.catalog（临时，源头是 docs/product-registry.md）。
 * M1 接入 catalog API 后只需换掉这一层的实现，页面不动。
 */

export type CatalogProduct = (typeof messages.catalog)[number];
export type ContainerCode = (typeof messages.categories)[number]['code'];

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

/** 六类容器各自的产品数，用于分类卡与筛选条 */
export function containerCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const category of messages.categories) {
    counts[category.code] = productsIn(category.code).length;
  }
  return counts;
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

/** 搜索只读取公开目录；多个关键词都匹配，空白查询保留原结果。 */
export function searchProducts(
  products: readonly CatalogProduct[],
  query: string,
): readonly CatalogProduct[] {
  const terms = query
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('zh-CN')
    .split(/\s+/)
    .filter(Boolean);
  if (!terms.length) return products;
  return products.filter((product) => {
    const content = [
      product.displayName,
      product.name,
      product.slug,
      product.problem,
      product.blurb,
    ]
      .join(' ')
      .normalize('NFKC')
      .toLocaleLowerCase('zh-CN');
    return terms.every((term) => content.includes(term));
  });
}
