import { expect, it } from 'vitest';
import { bookmarkKey, decodeBookmarks, newbornHref, savedLinks, setBookmark } from './bookmarks';
import { storyById } from './content';
import { demoStorageKey } from '@/features/demo/store';
import { demoAllowed } from '@/features/demo/config';
import { stories } from './stories';

it('旧版全部收藏仍指向原有资料，不把旧示例作为新分享发布', () => {
  for (const old of stories) {
    expect(savedLinks([old.id])[0]?.href).toBe(old.href);
    if (old.kind !== '站内') expect(storyById(old.id, false)).toBeUndefined();
  }
  expect(storyById('budget', false)?.sourceHref).toBe('/life/new-home');
  expect(storyById('model-y', false)?.sourceHref).toBe('/life/model-y');
  expect(newbornHref).toBe('/tools/fresh-parents#faq');
});

it('收藏按别名去重，取消保留未知记录、其他收藏和演示数据', () => {
  const data = new Map([[bookmarkKey, '["budget","official-new-home","unknown","newborn"]'], [demoStorageKey, 'untouched']]);
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) };
  expect(savedLinks(decodeBookmarks(data.get(bookmarkKey)!))).toHaveLength(2);
  setBookmark(storage, 'official-new-home', false);
  setBookmark(storage, 'official-model-y', true);
  setBookmark(storage, 'model-y', true);
  expect(decodeBookmarks(data.get(bookmarkKey)!)).toEqual(['unknown', 'newborn', 'model-y']);
  expect(data.get(demoStorageKey)).toBe('untouched');
  for (const raw of ['{bad', 'null', '[45]', '{}']) {
    data.set(bookmarkKey, raw);
    expect(() => setBookmark(storage, 'budget', true)).toThrow();
    expect(data.get(bookmarkKey)).toBe(raw);
  }
});

it('环境未明确、配置非法或生产误开均不输出彩排', () => {
  for (const env of [undefined, '', 'prod', 'production']) expect(demoAllowed('true', env)).toBe(false);
});

it('首页主题、清单、工具和文章收藏可从我的空间重新打开', () => {
  const links = savedLinks(['topic:sport', 'parents:bag', 'directory:products', 'life:why-life-scenes', 'topic:sport']);
  expect(links.map(link => link.href)).toEqual([
    '/topics/sport', '/tools/fresh-parents#bag', '/products', '/life/why-life-scenes',
  ]);
});
