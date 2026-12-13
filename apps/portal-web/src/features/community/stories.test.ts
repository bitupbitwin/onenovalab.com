import { describe, expect, it } from 'vitest';
import { messages } from '@/messages/zh-CN';
import { lifeArticles } from '@/features/life/articles';
import { allProducts, toolHrefOf } from '@/features/product/catalog';
import { cities, filterStories, highlights, initialFilter, shortcuts, stories, topics } from './stories';

describe('生活社区预览', () => {
  it('专题、快捷入口和文末链接只引用已上线的公开内容', () => {
    const hrefs = new Set([...lifeArticles.filter((a) => a.published).map((a) => '/life/' + a.slug),
      ...allProducts().map(toolHrefOf).filter(Boolean)]);
    for (const href of [...highlights.map((h) => h.href), ...shortcuts.map((s) => s[2]), ...stories.map((s) => s.href)]) {
      expect(hrefs, href).toContain(href.split('#')[0]);
    }
    expect(messages.playground.heroTitleLead + messages.playground.heroTitleHighlight).toBe(messages.brand.tagline);
  });

  it('示例与本站记录分开，站长记录没有虚构的地区', () => {
    expect(new Set(stories.map((s) => s.id)).size).toBe(stories.length);
    for (const s of stories) {
      expect(Boolean(s.city || s.province)).toBe(s.kind !== '站内');
      if (s.kind === '经历') expect(s.later).toBeTruthy();
    }
    for (const topic of topics) expect(filterStories({ ...initialFilter, topic }, false).length).toBeGreaterThan(0);
  });

  it('按省市联动，关键词对标题和正文做交集搜索', () => {
    expect(cities('浙江')).toEqual(['杭州', '宁波']);
    expect(filterStories({ ...initialFilter, query: 'model y 里程' }, false).map((s) => s.id)).toContain('model-y');
    expect(filterStories({ ...initialFilter, province: '江苏', city: '杭州' }, false)).toHaveLength(0);
    const problems = filterStories(initialFilter, true);
    expect(problems.every((s) => s.kind !== '生活')).toBe(true);
    expect(problems[0]?.kind).toBe('站内');
  });
});
