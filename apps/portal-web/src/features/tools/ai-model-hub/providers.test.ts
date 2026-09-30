import { describe, expect, it } from 'vitest';
import { entryKey } from './expansion';
import { hasOpenWeights, matchesMultimodal, matchesOpenness, MODEL_ENTRIES } from './providers';

/**
 * 数据完整性与筛选归类。
 *
 * 原实现用字符串全等做筛选，而数据里写的是「开源与闭源并存」「部分型号支持」这类描述，
 * 结果「开源」筛选一条都选不出来。这里既锁住取值集合，也锁住筛选语义。
 */

const OPENNESS = ['开源', '闭源', '开源与闭源并存', '未确认'];
const MULTIMODAL = ['是', '部分型号支持', '否', '以官方模型页为准'];

describe('数据完整性', () => {
  it('开源状态与多模态只用约定的取值', () => {
    for (const e of MODEL_ENTRIES) {
      expect(OPENNESS, e.provider).toContain(e.openness);
      expect(MULTIMODAL, e.provider).toContain(e.multimodal);
    }
  });

  it('每家都至少有一个来源链接，且全部是 https', () => {
    for (const e of MODEL_ENTRIES) {
      expect(e.sources.length + e.pricingSources.length, e.provider).toBeGreaterThan(0);
      for (const link of [...e.sources, ...e.pricingSources]) {
        expect(link.url.startsWith('https://'), link.url).toBe(true);
        expect(link.label.trim(), link.url).not.toBe('');
      }
      expect(e.officialUrl.startsWith('https://'), e.provider).toBe(true);
    }
  });

  it('卡片标识不重复', () => {
    const keys = MODEL_ENTRIES.map(entryKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('筛选归类', () => {
  it('「开源」与「闭源」筛选都能选出条目', () => {
    expect(MODEL_ENTRIES.filter((e) => matchesOpenness(e, '开源')).length).toBeGreaterThan(0);
    expect(MODEL_ENTRIES.filter((e) => matchesOpenness(e, '闭源')).length).toBeGreaterThan(0);
  });

  it('开源与闭源并存的条目同时出现在两个筛选里', () => {
    const mixed = MODEL_ENTRIES.find((e) => e.openness === '开源与闭源并存');
    expect(mixed).toBeDefined();
    expect(matchesOpenness(mixed!, '开源')).toBe(true);
    expect(matchesOpenness(mixed!, '闭源')).toBe(true);
    expect(hasOpenWeights(mixed!)).toBe(true);
  });

  it('未确认的条目不进入任何一边', () => {
    const unknown = MODEL_ENTRIES.find((e) => e.openness === '未确认');
    expect(unknown).toBeDefined();
    expect(matchesOpenness(unknown!, '开源')).toBe(false);
    expect(matchesOpenness(unknown!, '闭源')).toBe(false);
  });

  it('部分型号支持算作多模态', () => {
    const partial = MODEL_ENTRIES.find((e) => e.multimodal === '部分型号支持');
    expect(partial).toBeDefined();
    expect(matchesMultimodal(partial!, '是')).toBe(true);
    expect(matchesMultimodal(partial!, '否')).toBe(false);
  });
});
