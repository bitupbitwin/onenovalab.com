import { describe, expect, it } from 'vitest';
import {
  allVisibleExpanded,
  collapseAllVisible,
  entryKey,
  expandAllVisible,
  toggleOne,
} from './expansion';
import type { ModelEntry } from './providers';

/**
 * 展开逻辑测试，重点是**筛选切换后的判定**。
 *
 * 原来的实现用 `expanded.size >= rows.length` 判断是否全展开。
 * 这在不筛选时碰巧是对的，一旦筛选就错：展开 5 张后筛到另外 3 张，
 * 5 >= 3 成立，按钮显示「收起全部」，可实际可见的 3 张一张都没展开。
 */

function entry(provider: string, model = 'M'): ModelEntry {
  return {
    provider,
    region: '国外',
    officialUrl: '',
    model,
    openness: '闭源',
    multimodal: '否',
    features: '',
    apiPriceNote: '',
    subscriptionPriceNote: '',
    cliAgentSupport: '',
    pluginSupport: '',
    sources: [],
    pricingSources: [],
  };
}

const a = entry('A');
const b = entry('B');
const c = entry('C');
const d = entry('D');
const e = entry('E');

describe('entryKey', () => {
  it('同一厂商的不同模型得到不同的键', () => {
    expect(entryKey(entry('OpenAI', 'GPT'))).not.toBe(entryKey(entry('OpenAI', 'o-series')));
  });
});

describe('allVisibleExpanded', () => {
  it('空列表不算全展开 —— 否则按钮会显示「收起全部」但没东西可收', () => {
    expect(allVisibleExpanded([], new Set())).toBe(false);
    expect(allVisibleExpanded([], new Set(['A::M']))).toBe(false);
  });

  it('可见项全部展开时为真', () => {
    expect(allVisibleExpanded([a, b], new Set(['A::M', 'B::M']))).toBe(true);
  });

  it('可见项有一个没展开就为假', () => {
    expect(allVisibleExpanded([a, b], new Set(['A::M']))).toBe(false);
  });

  it('筛选后的误判：展开数多于可见数，但可见项一个都没展开', () => {
    // 这正是原实现的 bug：size(5) >= rows.length(2) 会误判为「全展开」
    const expandedElsewhere = new Set(['A::M', 'B::M', 'C::M', 'D::M', 'E::M']);
    const visibleAfterFilter = [entry('X'), entry('Y')];

    expect(expandedElsewhere.size >= visibleAfterFilter.length).toBe(true); // 旧判据
    expect(allVisibleExpanded(visibleAfterFilter, expandedElsewhere)).toBe(false); // 新判据
  });

  it('筛选后可见项恰好全展开时仍为真', () => {
    const expanded = new Set(['A::M', 'B::M', 'C::M']);
    expect(allVisibleExpanded([a, b], expanded)).toBe(true);
  });
});

describe('expandAllVisible', () => {
  it('只展开当前可见项', () => {
    const next = expandAllVisible([a, b], new Set());
    expect([...next].sort()).toEqual(['A::M', 'B::M']);
  });

  it('保留不可见项的既有展开状态', () => {
    const next = expandAllVisible([a], new Set(['Z::M']));
    expect(next.has('Z::M')).toBe(true);
    expect(next.has('A::M')).toBe(true);
  });

  it('不修改传入的集合', () => {
    const before = new Set(['Z::M']);
    expandAllVisible([a], before);
    expect([...before]).toEqual(['Z::M']);
  });
});

describe('collapseAllVisible', () => {
  it('只收起当前可见项', () => {
    const next = collapseAllVisible([a, b], new Set(['A::M', 'B::M', 'C::M']));
    expect([...next]).toEqual(['C::M']);
  });

  it('不可见项的展开状态原样保留 —— 筛回去时不该发现自己之前的展开被清了', () => {
    const next = collapseAllVisible([a], new Set(['A::M', 'D::M', 'E::M']));
    expect([...next].sort()).toEqual(['D::M', 'E::M']);
  });
});

describe('筛选切换的完整往返', () => {
  it('展开全部 → 筛选 → 再展开全部 → 筛回去，两批都还在', () => {
    const all = [a, b, c, d, e];

    // 1. 在全量下展开全部
    let expanded = expandAllVisible(all, new Set());
    expect(allVisibleExpanded(all, expanded)).toBe(true);

    // 2. 筛选到子集，仍然是全展开
    const subset = [a, b];
    expect(allVisibleExpanded(subset, expanded)).toBe(true);

    // 3. 在子集下收起全部 —— 只影响 A、B
    expanded = collapseAllVisible(subset, expanded);
    expect(allVisibleExpanded(subset, expanded)).toBe(false);

    // 4. 筛回全量：C、D、E 的展开状态没被误伤
    expect(expanded.has('C::M')).toBe(true);
    expect(expanded.has('D::M')).toBe(true);
    expect(expanded.has('E::M')).toBe(true);
    expect(allVisibleExpanded(all, expanded)).toBe(false);
  });

  it('切到无结果的筛选再切回来，展开状态不丢', () => {
    const expanded = expandAllVisible([a, b], new Set());
    expect(allVisibleExpanded([], expanded)).toBe(false); // 无结果时按钮不该显示「收起全部」
    expect(allVisibleExpanded([a, b], expanded)).toBe(true);
  });
});

describe('toggleOne', () => {
  it('未展开则展开，已展开则收起', () => {
    let s = toggleOne('A::M', new Set());
    expect(s.has('A::M')).toBe(true);
    s = toggleOne('A::M', s);
    expect(s.has('A::M')).toBe(false);
  });

  it('不影响其他项', () => {
    const s = toggleOne('A::M', new Set(['B::M']));
    expect(s.has('B::M')).toBe(true);
  });
});
