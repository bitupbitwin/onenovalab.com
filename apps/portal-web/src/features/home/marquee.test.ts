import { describe, expect, it } from 'vitest';
import { messages } from '@/messages/zh-CN';
import { allProducts, marqueeProducts } from '@/features/product/catalog';

describe('首页产品滚动带', () => {
  const slugs = marqueeProducts().map((p) => p.slug);

  it('只放已上线、本站自己做的产品，跳过同类里的次要版本', () => {
    expect(slugs).not.toContain('road-listen'); // 准备中
    expect(slugs).not.toContain('daily-pulse'); // 站外推荐
    expect(slugs).not.toContain('xcom-plus-native'); // 同类只留标准版
    expect(slugs).toContain('xcom-plus');
    expect(slugs.length).toBeGreaterThanOrEqual(10);
  });

  it('跳过名单里的 slug 都真实存在，写错了等于没跳过', () => {
    const all = new Set(allProducts().map((p) => p.slug));
    for (const slug of messages.playground.marqueeSkip) expect(all, slug).toContain(slug);
  });
});
