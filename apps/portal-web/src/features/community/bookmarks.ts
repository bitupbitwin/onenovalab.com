import { homeResources } from '@/features/home/resources';
import { officialStories } from './official';

export const bookmarkKey = 'onenova-stories-saved-v1';
export const newbornHref = '/tools/fresh-parents#faq';

// Older browsers still use the original IDs. Reading never rewrites storage.
const legacyLinks = [
  { id: 'newborn', title: '新生儿问答与资料来源', href: newbornHref },
  { id: 'tv', title: '旧收藏 · 家电入户尺寸', href: '/life/new-home' },
  { id: 'bag', title: '旧收藏 · 待产包清单', href: '/tools/fresh-parents#bag' },
  { id: 'charging', title: '旧收藏 · 充电与用车', href: '/life/model-y' },
  { id: 'dinner', title: '旧收藏 · 一周菜单', href: '/tools/mealie' },
  { id: 'kitchen', title: '旧收藏 · 厨房购物清单', href: '/tools/mealie' },
];

export function bookmarkId(id: string) {
  return officialStories.find(item => item.id === id || item.aliases?.includes(id))?.id ?? id;
}

export function decodeBookmarks(raw: string | null): string[] {
  const value: unknown = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(value) || !value.every(id => typeof id === 'string')) throw Error('invalid bookmarks');
  return value;
}

export function savedLinks(ids: string[]) {
  return [...new Set(ids.map(bookmarkId))].flatMap(id => {
    const story = officialStories.find(item => item.id === id);
    if (story) return [{ id, title: story.title, href: story.sourceHref!, summary: story.summary }];
    const resource = homeResources.find(item => item.id === id);
    if (resource) return [{ id, title: resource.title, href: resource.href, summary: resource.label }];
    const link = legacyLinks.find(item => item.id === id);
    return link ? [{ ...link, summary: '这条旧收藏可继续打开关联资料。' }] : [];
  });
}

export function setBookmark(storage: Pick<Storage, 'getItem' | 'setItem'>, id: string, saved: boolean) {
  const ids = decodeBookmarks(storage.getItem(bookmarkKey));
  const key = bookmarkId(id);
  const has = (item: string) => bookmarkId(item) === key;
  if (saved === ids.some(has)) return;
  const legacy = key === 'official-model-y' ? 'model-y' : key === 'official-new-home' ? 'budget' : key;
  storage.setItem(bookmarkKey, JSON.stringify(saved ? [...ids, legacy] : ids.filter(item => !has(item))));
}
