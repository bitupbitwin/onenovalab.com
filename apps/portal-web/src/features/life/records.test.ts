import { describe, expect, it } from 'vitest';
import { appliances, car, elapsedDays, readBudget, rooms, total } from './records';

describe('新房与用车记录', () => {
  it('按两件马桶计算，分区和整体一致', () => {
    expect(appliances).toHaveLength(12);
    expect(new Set(appliances.map(([, model]) => model)).size).toBe(12);
    expect(appliances.filter(([kind]) => kind === '马桶')).toHaveLength(2);
    expect(total(appliances, {})).toBe(52962);
    expect(rooms.map((r) => total(r.items, {}))).toEqual([27998, 7100, 7990, 9874]);
  });

  it('支持排除、零元与修改报价，忽略无效价格', () => {
    const budget = readBudget(JSON.stringify({
      '九牧 SQ9460': { excluded: true },
      '卡萨帝致境 549': { price: '9000' },
      '小乌梅 5.0': { price: '0' },
      '鹿客 V6 MAX': { price: '-100' },
    }));
    expect(total(appliances, budget)).toBe(52962 - 1500 - 700 - 3890);
  });

  it('按记录日算经过天数，里程和表显分开', () => {
    expect(elapsedDays).toBe(756);
    expect(car.km).toBe(32342);
    expect(car.range - car.initial).toBe(-1);
  });
});
