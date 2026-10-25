import { describe, expect, it } from 'vitest';
import {
  buildSnapshots,
  compareFlushModes,
  deriveHouse,
  equalPaymentInstalment,
  simulate,
  simulateCombined,
  type LoanInput,
} from './calculator';

/**
 * 房贷算错一分钱都是事故，所以期望值不是从被测代码里跑出来的，
 * 而是用教科书公式独立算出来再写死在这里：
 *
 *   等额本息 M = P·r·(1+r)^n / ((1+r)^n − 1)
 *   等额本金 第 k 期利息 = (P − (k−1)·P/n)·r
 *
 * 另外补了一组守恒律断言（本金之和 = 本金、还款之和 = 总还款），
 * 这类断言不依赖任何具体数字，改动实现时最容易抓到回归。
 */

const BASE: LoanInput = {
  principal: 1_000_000,
  annualRate: 0.039,
  termMonths: 360,
  type: 'equalPayment',
};

const YUAN = 0.01; // 一分钱

/** 下标访问助手：越界直接抛错，而不是让断言收到 undefined 后给出误导性的失败信息 */
function at<T>(arr: readonly T[], i: number): T {
  const value = arr[i];
  if (value === undefined) throw new Error(`索引 ${i} 越界（长度 ${arr.length}）`);
  return value;
}

describe('等额本息', () => {
  it('月供与教科书公式一致', () => {
    expect(equalPaymentInstalment(BASE)).toBeCloseTo(4716.682043, 4);
  });

  it('每期月供恒定', () => {
    const { schedule } = simulate(BASE);
    const first = at(schedule, 0).payment;
    for (const row of schedule.slice(0, -1)) {
      expect(row.payment).toBeCloseTo(first, 4);
    }
  });

  it('总利息与总还款与公式一致', () => {
    const result = simulate(BASE);
    expect(result.actualMonths).toBe(360);
    expect(result.totalInterest).toBeCloseTo(698_005.535473, 2);
    expect(result.totalPaid).toBeCloseTo(1_698_005.535473, 2);
  });

  it('另一组参数交叉验证（50 万 / 3.1% / 20 年）', () => {
    const result = simulate({
      principal: 500_000,
      annualRate: 0.031,
      termMonths: 240,
      type: 'equalPayment',
    });
    expect(at(result.schedule, 0).payment).toBeCloseTo(2798.084487, 4);
    expect(result.totalInterest).toBeCloseTo(171_540.276905, 2);
  });
});

describe('等额本金', () => {
  const input: LoanInput = { ...BASE, type: 'equalPrincipal' };

  it('首期与末期月供与公式一致', () => {
    const { schedule } = simulate(input);
    expect(at(schedule, 0).payment).toBeCloseTo(6027.777778, 4);
    expect(at(schedule, schedule.length - 1).payment).toBeCloseTo(2786.805556, 4);
  });

  it('每期本金恒定', () => {
    const { schedule } = simulate(input);
    for (const row of schedule) {
      expect(row.principal).toBeCloseTo(1_000_000 / 360, 6);
    }
  });

  it('总利息与公式一致，且低于等额本息', () => {
    const result = simulate(input);
    expect(result.totalInterest).toBeCloseTo(586_625, 2);
    expect(result.totalInterest).toBeLessThan(simulate(BASE).totalInterest);
  });
});

describe('守恒律', () => {
  const cases: Array<[string, LoanInput]> = [
    ['等额本息 无提前还款', BASE],
    ['等额本金 无提前还款', { ...BASE, type: 'equalPrincipal' }],
    [
      '等额本息 减少月供',
      { ...BASE, prepaymentMode: 'reducePayment', prepayments: [{ atMonth: 24, amount: 200_000 }] },
    ],
    [
      '等额本息 缩短年限',
      { ...BASE, prepaymentMode: 'shortenTerm', prepayments: [{ atMonth: 24, amount: 200_000 }] },
    ],
    [
      '等额本金 缩短年限',
      {
        ...BASE,
        type: 'equalPrincipal',
        prepaymentMode: 'shortenTerm',
        prepayments: [{ atMonth: 36, amount: 150_000 }],
      },
    ],
  ];

  it.each(cases)('%s：还本之和 + 提前还款 = 本金', (_name, input) => {
    const { schedule } = simulate(input);
    const repaid = schedule.reduce((sum, row) => sum + row.principal + row.prepayment, 0);
    expect(repaid).toBeCloseTo(input.principal, 2);
  });

  it.each(cases)('%s：总还款 = 各期还款 + 提前还款之和', (_name, input) => {
    const result = simulate(input);
    const sum = result.schedule.reduce((s, row) => s + row.payment + row.prepayment, 0);
    expect(result.totalPaid).toBeCloseTo(sum, 2);
  });

  it.each(cases)('%s：总还款 = 本金 + 总利息', (_name, input) => {
    const result = simulate(input);
    expect(result.totalPaid).toBeCloseTo(input.principal + result.totalInterest, 2);
  });

  it.each(cases)('%s：余额单调不增，且最终结清', (_name, input) => {
    const { schedule } = simulate(input);
    for (let i = 1; i < schedule.length; i++) {
      expect(at(schedule, i).balance).toBeLessThanOrEqual(at(schedule, i - 1).balance + YUAN);
    }
    expect(at(schedule, schedule.length - 1).balance).toBeLessThanOrEqual(YUAN);
  });
});

describe('提前还款', () => {
  const prepayments = [{ atMonth: 24, amount: 200_000 }];

  it('缩短年限：月供不变，期数变少', () => {
    const result = simulate({ ...BASE, prepaymentMode: 'shortenTerm', prepayments });
    const base = simulate(BASE);
    expect(at(result.schedule, 0).payment).toBeCloseTo(at(base.schedule, 0).payment, 4);
    // 提前还款那期之后月供仍是原值
    expect(at(result.schedule, 30).payment).toBeCloseTo(at(base.schedule, 0).payment, 4);
    expect(result.actualMonths).toBeLessThan(base.actualMonths);
  });

  it('减少月供：期数不变，月供变小', () => {
    const result = simulate({ ...BASE, prepaymentMode: 'reducePayment', prepayments });
    const base = simulate(BASE);
    expect(result.actualMonths).toBe(base.actualMonths);
    expect(at(result.schedule, 30).payment).toBeLessThan(at(base.schedule, 0).payment);
  });

  it('缩短年限比减少月供更省利息', () => {
    const shorten = simulate({ ...BASE, prepaymentMode: 'shortenTerm', prepayments });
    const reduce = simulate({ ...BASE, prepaymentMode: 'reducePayment', prepayments });
    expect(shorten.totalInterest).toBeLessThan(reduce.totalInterest);
  });

  it('提前还款额超过余额时按余额截断，不会还成负数', () => {
    const result = simulate({ ...BASE, prepayments: [{ atMonth: 12, amount: 5_000_000 }] });
    expect(result.actualMonths).toBe(12);
    const last = at(result.schedule, 11);
    expect(last.balance).toBe(0);
    const repaid = result.schedule.reduce((s, row) => s + row.principal + row.prepayment, 0);
    expect(repaid).toBeCloseTo(1_000_000, 2);
  });

  it('提前还款发生在当期正常扣本金之后', () => {
    const result = simulate({ ...BASE, prepayments: [{ atMonth: 1, amount: 100_000 }] });
    const first = at(result.schedule, 0);
    // 首期利息按全额本金计息，不受当期提前还款影响
    expect(first.interest).toBeCloseTo(1_000_000 * (0.039 / 12), 6);
    expect(first.prepayment).toBeCloseTo(100_000, 6);
  });
});

describe('边界情形', () => {
  it('零利率：月供 = 本金 / 期数，总利息为 0', () => {
    const result = simulate({
      principal: 120_000,
      annualRate: 0,
      termMonths: 12,
      type: 'equalPayment',
    });
    expect(at(result.schedule, 0).payment).toBeCloseTo(10_000, 6);
    expect(result.totalInterest).toBeCloseTo(0, 6);
    expect(result.actualMonths).toBe(12);
  });

  it('单期贷款一次性结清', () => {
    const result = simulate({
      principal: 10_000,
      annualRate: 0.12,
      termMonths: 1,
      type: 'equalPayment',
    });
    expect(result.actualMonths).toBe(1);
    expect(at(result.schedule, 0).payment).toBeCloseTo(10_000 * 1.01, 6);
  });

  it('期数不会超过原始期限', () => {
    const result = simulate({ ...BASE, termMonths: 60 });
    expect(result.actualMonths).toBeLessThanOrEqual(60);
  });
});

describe('公积金月冲 / 年冲', () => {
  it('年冲省利息且提前结清', () => {
    const result = compareFlushModes(BASE, 3000);
    expect(result.annualFlushInterest).toBeLessThan(result.monthlyFlushInterest);
    expect(result.annualFlushActualMonths).toBeLessThan(result.monthlyFlushActualMonths);
    expect(result.savedByAnnual).toBeCloseTo(
      result.monthlyFlushInterest - result.annualFlushInterest,
      6,
    );
  });

  it('每月入账为 0：年冲等于不冲，两边一样', () => {
    const result = compareFlushModes(BASE, 0);
    expect(result.savedByAnnual).toBeCloseTo(0, 6);
    expect(result.annualFlushActualMonths).toBe(result.monthlyFlushActualMonths);
  });

  it('负数入账直接拒绝，不能算出「提前还清」', () => {
    // 线上复现：商贷 20 万 / 3.95% / 360 期，每月 -0.3 万曾显示「年冲 3 年 1 个月还清」
    const loan: LoanInput = { principal: 200_000, annualRate: 0.0395, termMonths: 360, type: 'equalPayment' };
    expect(() => compareFlushModes(loan, -3000)).toThrow(RangeError);
    expect(() => compareFlushModes(loan, Number.NaN)).toThrow(RangeError);
  });
});

describe('提前还款节点校验', () => {
  it('负数、非有限金额或非法期数都拒绝', () => {
    for (const p of [
      { atMonth: 12, amount: -36_000 },
      { atMonth: 12, amount: Number.POSITIVE_INFINITY },
      { atMonth: 0, amount: 10_000 },
      { atMonth: 1.5, amount: 10_000 },
    ]) {
      expect(() => simulate({ ...BASE, prepaymentMode: 'shortenTerm', prepayments: [p] })).toThrow(
        RangeError,
      );
    }
  });

  it('金额为 0 的节点合法，结果与没有提前还款一致', () => {
    const base = simulate(BASE);
    const zero = simulate({ ...BASE, prepayments: [{ atMonth: 12, amount: 0 }] });
    expect(zero.actualMonths).toBe(base.actualMonths);
    expect(zero.totalInterest).toBeCloseTo(base.totalInterest, 6);
  });
});

describe('年度快照', () => {
  it('无提前还款时没有快照', () => {
    expect(
      buildSnapshots({ principal: 1_000_000, annualRate: 0.039, termMonths: 360, prepayments: [] }),
    ).toEqual([]);
  });

  it('按提前还款月份产出，年份按起始年推算', () => {
    const snapshots = buildSnapshots({
      principal: 1_000_000,
      annualRate: 0.039,
      termMonths: 360,
      prepayments: [
        { atMonth: 12, amount: 50_000 },
        { atMonth: 36, amount: 50_000 },
      ],
      loanStartYear: 2026,
    });
    expect(snapshots).toHaveLength(2);
    const [first, second] = snapshots;
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(first!.atMonth).toBe(12);
    expect(first!.year).toBe(2026); // 第 12 期仍在第一年
    expect(second!.atMonth).toBe(36);
    expect(second!.year).toBe(2028); // 第 36 期在第三年
    expect(first!.prepaymentAmount).toBeCloseTo(50_000, 6);
    // 等额本金还本更快，同一时点余额更低
    expect(first!.balanceEPrincipal).toBeLessThan(first!.balanceEP);
  });
});

describe('组合贷', () => {
  const house = {
    housePrice: 5_000_000,
    downPayment: 2_000_000,
    pfLoanAmount: 1_200_000,
    pfAnnualRate: 0.0305,
    pfTermMonths: 360,
    commercialAnnualRate: 0.0395,
    commercialTermMonths: 360,
    repaymentType: 'equalPayment' as const,
  };

  it('税费并入首付，不进贷款', () => {
    const d = deriveHouse(house);
    expect(d.agentFee).toBeCloseTo(100_000, 6); // 2%
    expect(d.deedTax).toBeCloseTo(50_000, 6); // 1%
    expect(d.totalLoan).toBeCloseTo(3_000_000, 6); // 只按房价 − 首付
    expect(d.effectiveDownPayment).toBeCloseTo(2_150_000, 6);
  });

  it('公积金额度封顶，其余走商贷', () => {
    const d = deriveHouse(house);
    expect(d.effectivePfLoan).toBeCloseTo(1_200_000, 6);
    expect(d.commercialLoanAmount).toBeCloseTo(1_800_000, 6);
  });

  it('公积金额度高于贷款总额时商贷为 0', () => {
    const d = deriveHouse({ ...house, pfLoanAmount: 9_000_000 });
    expect(d.effectivePfLoan).toBeCloseTo(3_000_000, 6);
    expect(d.commercialLoanAmount).toBe(0);
    expect(d.hasCommercialLoan).toBe(false);
  });

  it('负公积金金额不会把商贷本金抬高到总贷款以上', () => {
    const d = deriveHouse({ ...house, pfLoanAmount: -100_000 });
    expect(d.effectivePfLoan).toBe(0);
    expect(d.commercialLoanAmount).toBe(3_000_000);
    expect(d.hasPfLoan).toBe(false);
  });

  it('非法期限在摊销循环前立即拒绝', () => {
    expect(() => simulate({ ...BASE, termMonths: 1_000_000 })).toThrow(RangeError);
    expect(() => simulate({ ...BASE, termMonths: 0 })).toThrow(RangeError);
    expect(() => simulate({ ...BASE, termMonths: 12.5 })).toThrow(RangeError);
    expect(() => simulateCombined({ ...house, commercialTermMonths: 1_000_000 })).toThrow(RangeError);
  });

  it('合计等于两笔之和', () => {
    const result = simulateCombined(house);
    const pf = result.pfResult;
    const com = result.commercialResult;
    expect(pf).toBeDefined();
    expect(com).toBeDefined();
    expect(result.totalInterest).toBeCloseTo(pf!.totalInterest + com!.totalInterest, 4);
    expect(result.firstMonthPayment).toBeCloseTo(
      at(pf!.schedule, 0).payment + at(com!.schedule, 0).payment,
      4,
    );
  });

  it('全款购房时没有任何贷款', () => {
    const result = simulateCombined({ ...house, downPayment: 5_000_000 });
    expect(result.pfResult).toBeUndefined();
    expect(result.commercialResult).toBeUndefined();
    expect(result.totalInterest).toBe(0);
  });
});
