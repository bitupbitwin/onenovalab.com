import { describe, expect, it } from 'vitest';
import { messages } from '@/messages/zh-CN';
import {
  allEntries,
  allProducts,
  entriesInForm,
  entriesInScene,
  entriesWithPrimaryScene,
  entryFormCodes,
  entryKey,
  entryDetailHref,
  entryOrigin,
  entryScenes,
  findProduct,
  productAction,
  productsIn,
  searchEntries,
  searchProducts,
} from './catalog';

const sceneCodes = messages.scenes.map((scene) => scene.code as string);
const slugsOf = (entries: ReturnType<typeof allEntries>) => entries.map((e) => e.item.slug);

describe('人生场景（ADR-0017）', () => {
  it('新手父母直达工具，保留其他产品的详情入口', () => {
    const href = (slug: string) => entryDetailHref({ kind: 'product', item: findProduct(slug)! });
    expect(href('fresh-parents')).toBe('/tools/fresh-parents');
    expect(href('mortgage-planner')).toBe('/products/mortgage-planner');
  });
  it('场景名统一为 4 个字（不计中英文之间的空格，「跟上 AI」算 4 个）', () => {
    for (const scene of messages.scenes) {
      expect(scene.name.replace(/\s/g, ''), scene.code).toHaveLength(4);
    }
  });
  it('场景 code 不重复', () => {
    expect(new Set(sceneCodes).size).toBe(sceneCodes.length);
  });
  it('每个产品和学习模块都有 1–3 个合法场景，且不重复', () => {
    for (const entry of allEntries()) {
      const scenes = entryScenes(entry);
      expect(scenes.length, entryKey(entry)).toBeGreaterThanOrEqual(1);
      expect(scenes.length, entryKey(entry)).toBeLessThanOrEqual(3);
      expect(new Set(scenes).size, entryKey(entry)).toBe(scenes.length);
      for (const code of scenes) expect(sceneCodes, entryKey(entry)).toContain(code);
    }
  });
  it('按主场景分组时每条恰好出现一次，没有空场景', () => {
    const grouped = sceneCodes.flatMap((code) => slugsOf(entriesWithPrimaryScene(code)));
    expect(grouped.sort()).toEqual(slugsOf(allEntries()).sort());
    for (const code of sceneCodes) expect(entriesWithPrimaryScene(code).length, code).toBeGreaterThan(0);
  });
  it('场景视图主场景在前，次场景挂进来的在后', () => {
    const learning = slugsOf(entriesInScene('learning'));
    expect(learning).toContain('dopa-drill');
    expect(learning.indexOf('mingzhu-stories')).toBeLessThan(learning.indexOf('dopa-drill'));
    expect(slugsOf(entriesInScene('family'))[0]).not.toBe('dopa-drill');
  });
  it('多帕速算主场景是「学做爸妈」，标注为收录', () => {
    const dopa = allEntries().find((e) => e.item.slug === 'dopa-drill');
    expect(dopa && entryScenes(dopa)[0]).toBe('family');
    expect(dopa && entryOrigin(dopa)).toBe('curated');
  });
  it('学习模块算作「互动学习」形态，形态筛选不含 Labs', () => {
    expect(slugsOf(entriesInForm('learn'))).toContain('dopa-drill');
    expect(entryFormCodes()).not.toContain('labs');
    expect(entryFormCodes()).toContain('learn');
  });
  it('同义词也能搜到：「提前还贷」找到房贷计算器，「怀孕」找到孕期指导', () => {
    expect(slugsOf(searchEntries(allEntries(), '提前还贷'))).toContain('mortgage-planner');
    expect(slugsOf(searchEntries(allEntries(), '怀孕'))).toContain('bump-guide');
    expect(slugsOf(searchEntries(allEntries(), '串口'))).toEqual(
      expect.arrayContaining(['xcom-plus', 'xcom-plus-native']),
    );
  });

  it('搜索覆盖学习模块与场景名', () => {
    expect(slugsOf(searchEntries(allEntries(), '速算'))).toEqual(['dopa-drill']);
    expect(slugsOf(searchEntries(allEntries(), '育儿'))).toEqual(
      expect.arrayContaining(['fresh-parents', 'bump-guide', 'dopa-drill']),
    );
    expect(searchEntries(allEntries(), '  ')).toEqual(allEntries());
  });
});

describe('公开产品搜索', () => {
  it('空白查询保留全部结果', () => {
    expect(searchProducts(allProducts(), '  ')).toEqual(allProducts());
  });
  it('中文名称和产品说明都能搜索', () => {
    expect(searchProducts(allProducts(), '房贷').map((p) => p.slug)).toContain('mortgage-planner');
    expect(searchProducts(allProducts(), '提前还款').map((p) => p.slug)).toContain(
      'mortgage-planner',
    );
  });
  it('支持全角输入、大小写及多个关键词', () => {
    expect(searchProducts(allProducts(), 'ＡＩ   模型').map((p) => p.slug)).toContain(
      'ai-model-hub',
    );
    expect(searchProducts(allProducts(), 'MortgagePlanner').map((p) => p.slug)).toEqual([
      'mortgage-planner',
    ]);
  });
  it('交付形态筛选与搜索同时生效', () => {
    expect(searchProducts(productsIn('desktop'), '房贷')).toHaveLength(0);
    expect(searchProducts(productsIn('online'), '房贷').map((p) => p.slug)).toEqual([
      'mortgage-planner',
    ]);
  });
  it('没有结果时返回空列表，查询中的 HTML 不执行', () => {
    expect(searchProducts(allProducts(), '<script>alert(1)</script>')).toHaveLength(0);
  });
});

describe('卡片主按钮（ADR-0021）', () => {
  const action = (slug: string, form?: string) => {
    const product = findProduct(slug);
    if (!product) throw new Error('目录里没有 ' + slug);
    return productAction(product, form);
  };

  it('打开网页就能用的：立即使用，直接进工具', () => {
    expect(action('deep-question')).toEqual({ kind: 'tool', href: '/tools/deep-question' });
  });

  it('要下载安装的：先进详情页了解，不从卡片直接跳下载页', () => {
    expect(action('hot-pot-timer')).toEqual({ kind: 'detail', href: '/products/hot-pot-timer' });
    expect(action('hot-pot-timer', 'mobile')).toEqual({
      kind: 'detail',
      href: '/products/hot-pot-timer',
    });
  });

  it('两种形态都有的：在线分类里直接用，移动应用分类里先看介绍再下载', () => {
    expect(action('mortgage-planner')).toMatchObject({ kind: 'tool' });
    expect(action('mortgage-planner', 'online')).toMatchObject({ kind: 'tool' });
    expect(action('mortgage-planner', 'mobile')).toEqual({
      kind: 'detail',
      href: '/products/mortgage-planner',
    });
  });

  it('站外与子站给外链，准备中的没有主按钮', () => {
    expect(action('ai-model-world')).toMatchObject({ kind: 'external', ownSubsite: true });
    expect(action('road-listen')).toEqual({ kind: 'none' });
  });

  it('任何卡片都不再直接链到下载页', () => {
    for (const product of allProducts()) {
      const result = productAction(product, 'mobile');
      if (result.kind !== 'none') expect(result.href, product.slug).not.toMatch(/^\/downloads\//);
    }
  });
});
