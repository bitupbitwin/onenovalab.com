import { reconcile } from './statement-update';
import { changeLine, toCents } from './ledger';
import { describe, it, expect } from 'vitest';
import { classify, totals, sum, csv } from './ledger';
import { initial, compute } from './model';
import { derive, seal, unlock, parseBackup, type Backup } from './vault';
import { projectBrief } from './brief';

const date = '2025-02-01';
const sample: Backup = {
  format: 1,
  plan: {
    family: {
      ...initial,
      birth: date,
      nick: '示例',
      live: '静安区',
      street: '示例住址',
      buy: '暂无计划',
    },
    notes: [],
    checks: {},
    events: [],
    extra: [],
  },
  statement: {
    charges: [{ date, group: '测试', no: 1, name: '住院', price: 200, qty: '2', amount: 400 }],
    orders: (['meal', 'self', 'returned', 'payment'] as const).map((kind, i) => ({
      date,
      kind,
      id: 's' + (i + 1),
      amount: (i + 1) * 100,
      channel: '示例',
      merchant: '',
      time: '',
      name: '=test',
    })),
  },
};
describe('家庭规划与账本', () => {
  it('三餐、已退货和付款均单列，调整分组不改变原始数据', () => {
    const all = totals(sample.statement);
    expect([all.total, all.original, all.net, sum(all.meal), sum(all.payment)]).toEqual([600, 600, 300, 100, 400]);
    const edited = classify(sample.statement, { s1: 'self', s3: 'self', s4: 'self' });
    expect(totals(edited, date).total).toBe(700);
    expect(totals(sample.statement).total).toBe(600);
    expect(csv(sample.statement)).toContain("'=test");
  });
  it('拒绝空文件和重复的订单编号', () => {
    expect(() => parseBackup('{}')).toThrow();
    const duplicate = structuredClone(sample);
    duplicate.statement.orders.push(duplicate.statement.orders[0]!);
    expect(() => parseBackup(JSON.stringify(duplicate))).toThrow();
  });
  it('规划随资料更新，精简摘要不包含地址线索', () => {
    expect(compute(sample.plan).primary).toBe('2031-09');
    expect(projectBrief(sample.plan, '/tools/fresh-parents/family')).not.toContain('示例住址');
    const plan = structuredClone(sample.plan);
    plan.family.birth = '2025-11-01';
    expect(compute(plan).primary).toBe('2032-09');
  });
  it('每次保存使用不同密文，只有正确口令能打开完整备份', async () => {
    const password = 'test-only-secret';
    const key = await derive(password);
    const box = await seal(sample, key);
    expect(await seal(sample, key)).not.toEqual(box);
    expect((await unlock(box, password)).data).toEqual(sample);
    await expect(unlock(box, 'incorrect')).rejects.toThrow();
    const raw = Buffer.from(box, 'base64');
    raw[30] = raw[30]! ^ 1;
    await expect(unlock(raw.toString('base64'), password)).rejects.toThrow();
  });
});

describe('明细维护', () => {
  it('新增、改为三餐、退货和删除都能重算且与导出一致', () => {
    const original = sample.statement;
    const changed = changeLine(original, undefined, {
      ...original.orders[1]!,
      name: '新增',
      amount: 125,
    });
    const added = changed.orders.at(-1)!;
    expect(added.id).toBe('s05');
    expect(totals(changed).total).toBe(725);
    const meal = changeLine(changed, added, { ...added, kind: 'meal' });
    expect(totals(meal).total).toBe(600);
    expect(sum(totals(meal).meal)).toBe(225);
    expect(csv(meal)).toContain('"1.25","0.00","日常三餐单列"');
    const returned = changeLine(meal, added, { ...added, kind: 'returned' });
    expect(totals(returned).net).toBe(300);
    expect(changeLine(returned, added)).toEqual(original);
  });
  it('修改住院日期时按目标日重新编号，其他记录不变', () => {
    const charge = sample.statement.charges[0]!;
    const date = '2025-02-03';
    const two = changeLine(sample.statement, undefined, { ...charge, date });
    const changed = changeLine(two, charge, { ...charge, date, amount: 725 });
    expect(changed.charges.map((c) => c.no)).toEqual([1, 2]);
    expect(totals(changed, date).total).toBe(1125);
    expect(totals(changeLine(changed, changed.charges[1]), date).total).toBe(400);
    expect(toCents('0.29')).toBe(29);
    expect(toCents('23.3')).toBe(2330);
    for (const value of ['-2', '0.001', 'NaN', '1e4', '']) expect(toCents(value)).toBeNull();
  });
});

describe('账单更新', () => {
  it('按金额栏统计冲减，预缴可以待核实日期，CSV 数值保留负号', () => {
    const data = structuredClone(sample);
    data.statement.charges.push({ ...data.statement.charges[0]!, no: 2, amount: -107, qty: '-0.5' });
    data.statement.orders.push({ ...data.statement.orders[3]!, id: 's05', date: '', paymentType: 'deposit' });
    const statement = parseBackup(JSON.stringify(data)).statement;
    expect(totals(statement).total).toBe(493);
    expect(totals(statement).deposit).toBe(400);
    expect(totals(statement).credits).toBe(-107);
    expect(totals(statement, '').payment).toHaveLength(1);
    expect(csv(statement)).toContain('"-0.5","-1.07","-1.07","账面冲减"');
    data.statement.orders[0]!.amount = -1;
    expect(() => parseBackup(JSON.stringify(data))).toThrow();
  });
  it('处理清单重新编号，已有手工修改和删除优先，同一版本只更新一次', () => {
    const before = sample.statement;
    const line = before.charges[0]!;
    const after = {
      ...before,
      edition: 1,
      charges: [
        { ...line, name: '补录', amount: 100 },
        { ...line, no: 2, amount: 500 },
      ],
    };
    const update = { before, after };
    expect(reconcile(before, update).charges).toEqual(after.charges);
    const edited = changeLine(before, line, { ...line, amount: 300 });
    const result = reconcile(edited, update);
    expect(result.charges.map((c) => c.amount)).toEqual([100, 300]);
    expect(reconcile(result, update)).toBe(result);
    const deleted = changeLine(before, line);
    expect(reconcile(deleted, update).charges).toEqual([after.charges[0]]);
    const unrelated = { charges: [{ ...line, name: '其他' }], orders: [] };
    expect(reconcile(unrelated, update)).toBe(unrelated);
  });
});
