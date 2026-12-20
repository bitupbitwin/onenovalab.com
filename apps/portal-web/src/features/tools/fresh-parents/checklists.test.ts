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
      'mom-daily',
    ]);
  });

  it('同类物品分袋核对，生活用品保留分装数量', () => {
    const items = (id: string) => HOSPITAL_BAG.groups.find((g) => g.id === id)!.items;
    for (const id of ['mom-delivery', 'mom-stay']) {
      expect(items(id).map((item) => item.name)).toEqual(expect.arrayContaining(['日安裤', '棉柔巾']));
    }
    expect(Object.fromEntries(items('mom-daily').map((item) => [item.name, item.qty]))).toMatchObject({
      便当盒: '2 个', 筷子: '2 双', 衣架: '3 个', 内衣: '2 件', 蜂蜜露: '× 5', 充电数据线: '2 根',
    });
  });

  it('慎买条目都写明原因', () => {
    for (const list of CHECKLISTS)
      for (const group of list.groups)
        for (const item of group.items)
          if (item.tags?.includes('慎买')) expect(item.note, item.name).toBeTruthy();
  });
});
