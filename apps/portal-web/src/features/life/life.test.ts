import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/messages/zh-CN';
import { HIDDEN_LEARN_MODULES } from '@/features/learn/hidden-modules';
import { allProducts } from '@/features/product/catalog';
import { lifeArticles, visibleArticles } from './articles';
import { renderArticle } from './render';

// 时间线可以引用暂时下线的模块（页面上自动跳过），但不能引用不存在的 slug
const knownSlugs = new Set<string>([
  ...allProducts().map((p) => p.slug),
  ...messages.learnModules.map((m) => m.slug),
  ...HIDDEN_LEARN_MODULES,
]);
const sceneCodes = new Set<string>(messages.scenes.map((s) => s.code));
const nodeIds = new Set<string>(messages.lifeNodes.map((n) => n.id));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('人生记录（ADR-0018）', () => {
  it('时间线与「贯穿始终」引用的工具都存在，场景都合法', () => {
    for (const node of messages.lifeNodes) {
      for (const slug of node.tools) expect(knownSlugs, node.id).toContain(slug);
      if ('scene' in node) expect(sceneCodes, node.id).toContain(node.scene);
    }
    for (const lane of messages.lifeLanes) {
      expect(sceneCodes, lane.name).toContain(lane.scene);
      for (const slug of lane.tools) expect(knownSlugs, lane.name).toContain(slug);
    }
  });

  it('节点 id 不重复，「现在」只有一个', () => {
    expect(nodeIds.size).toBe(messages.lifeNodes.length);
    expect(messages.lifeNodes.filter((n) => 'current' in n && n.current)).toHaveLength(1);
  });

  it('文章 slug 不重复，阶段与提到的工具都存在，日期是 YYYY-MM-DD', () => {
    const slugs = lifeArticles.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const article of lifeArticles) {
      expect(nodeIds, article.slug).toContain(article.stage);
      expect(article.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(article.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      for (const slug of article.mentions) expect(knownSlugs, article.slug).toContain(slug);
    }
  });

  it('生产环境不给草稿，开发环境给', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(visibleArticles().every((a) => a.published)).toBe(true);
    vi.stubEnv('NODE_ENV', 'development');
    expect(visibleArticles()).toHaveLength(lifeArticles.length);
  });

  it('正文里的原始 HTML 被转义，危险链接协议被替换', () => {
    const html = renderArticle(
      '<script>alert(1)</script>\n\n[点我](javascript:alert(1)) [协议相对](//evil.example/x) [站内](/products) [外链](https://example.com)',
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('//evil.example');
    expect(html).toContain('href="/products"');
    expect(html).toContain('target="_blank" rel="noreferrer"');
  });
});

describe('首页「最近更新」', () => {
  it('从新到旧排列，场景合法，链接是站内地址', () => {
    const dates = messages.updates.map((u) => u.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    for (const update of messages.updates) {
      expect(update.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(update.href.startsWith('/')).toBe(true);
      if ('scene' in update) expect(sceneCodes, update.title).toContain(update.scene);
    }
  });

  it('指向学习模块和产品的链接都能打开（下线的模块不能出现在这里）', () => {
    const modules = new Set<string>(messages.learnModules.map((m) => m.slug));
    const products = new Set<string>(allProducts().map((p) => p.slug));
    const tools = new Set(allProducts().flatMap((p) =>
      p.status === 'live' && 'toolHref' in p ? [p.toolHref] : [],
    ));
    for (const { href, title } of messages.updates) {
      expect(href, title).toMatch(/^\/(life|my|community|questions|(?:life|learn|products|tools)\/[\w-]+|tools\/fresh-parents#(?:bag|faq))$/);
      if (href.startsWith('/tools/')) expect(tools, title).toContain(href.split('#')[0]);
      if (href.startsWith('/life/')) {
        expect(lifeArticles.some((a) => a.published && href === '/life/' + a.slug), title).toBe(true);
      }
      const learn = /^\/learn\/([\w-]+)$/.exec(href);
      if (learn) expect(modules, title).toContain(learn[1]);
      const product = /^\/products\/([\w-]+)$/.exec(href);
      if (product) expect(products, title).toContain(product[1]);
    }
  });
});
