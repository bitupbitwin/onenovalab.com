import { describe, expect, it } from 'vitest';
import { BABY_PREP, CHECKLISTS, HOSPITAL_BAG, itemKey } from './checklists';

describe('待产包与前期准备清单', () => {
  it('勾选键全局唯一，每组都有物品', () => {
    const keys = new Set<string>();
    for (const list of CHECKLISTS) {
      for (const group of list.groups) {
        expect(group.items.length, group.id).toBeGreaterThan(0);
        for (const item of group.items) {
          const key = itemKey(group, item);
          expect(keys.has(key), key).toBe(false);
          keys.add(key);
        }
      }
    }
  });

  it('前期准备不重复待产包里已有的物品', () => {
    const bag = new Set(HOSPITAL_BAG.groups.flatMap((g) => g.items.map((i) => i.name)));
    for (const group of BABY_PREP.groups)
      for (const item of group.items) expect(bag.has(item.name), item.name).toBe(false);
  });

  it('待产包包含证件、产房与住院各组', () => {
    expect(HOSPITAL_BAG.groups.map((g) => g.id)).toEqual([
      'docs',
      'mom-delivery',
      'baby-delivery',
      'mom-stay',
      'baby-stay',
    ]);
  });

  it('慎买条目都写明原因', () => {
    for (const list of CHECKLISTS)
      for (const group of list.groups)
        for (const item of group.items)
          if (item.tags?.includes('慎买')) expect(item.note, item.name).toBeTruthy();
  });
});
