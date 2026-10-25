import { describe, expect, it } from "vitest";
import { compareFlushModes, simulate, simulateCombined, type LoanInput } from "./calculator";
import { calendarOf, formatWan, periodOf } from "./format";

/** 独立实现：按银行通行规则逐期推演，与核心实现交叉校验（不复用 calculator 的任何代码） */
function reference(input: LoanInput) {
  const r = input.annualRate / 12;
  const n = input.termMonths;
  const pre = new Map<number, number>();
  for (const p of input.prepayments ?? []) pre.set(p.atMonth, (pre.get(p.atMonth) ?? 0) + p.amount);
  const shorten = input.prepaymentMode === "shortenTerm";
  const annuity = (b: number, k: number) => (r === 0 ? b / k : (b * r * (1 + r) ** k) / ((1 + r) ** k - 1));
  const fixedPay = annuity(input.principal, n);
  const fixedPri = input.principal / n;
  let b = input.principal,
    interestSum = 0,
    paid = 0,
    months = 0;
  const payments: number[] = [];
  for (let m = 1; m <= n && b > 0.005; m++) {
    const i = b * r;
    let pri: number;
    if (input.type === "equalPayment") pri = (shorten ? fixedPay : annuity(b, n - m + 1)) - i;
    else pri = shorten ? fixedPri : b / (n - m + 1);
    pri = Math.min(pri, b);
    b -= pri;
    const x = Math.min(pre.get(m) ?? 0, b);
    b -= x;
    interestSum += i;
    paid += i + pri + x;
    months = m;
    payments.push(i + pri);
  }
  return { interestSum, paid, months, payments, left: b };
}

const rnd = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("审计：核心与独立实现逐案一致", () => {
  it("2000 组随机贷款（含提前还款、两种方式、两种模式）", () => {
    const R = rnd(42);
    for (let k = 0; k < 2000; k++) {
      const principal = Math.round(10_000 + R() * 5_000_000);
      const annualRate = Math.round(R() * 800) / 10000; // 0–8%
      const termMonths = 1 + Math.floor(R() * 360);
      const type = R() < 0.5 ? "equalPayment" : "equalPrincipal";
      const prepaymentMode = R() < 0.5 ? "reducePayment" : "shortenTerm";
      const prepayments = Array.from({ length: Math.floor(R() * 4) }, () => ({
        atMonth: 1 + Math.floor(R() * termMonths),
        amount: Math.round(R() * principal * 0.4),
      }));
      const input = { principal, annualRate, termMonths, type, prepaymentMode, prepayments } as LoanInput;
      const a = simulate(input),
        b = reference(input);
      expect(b.left).toBeLessThan(0.02);
      expect(Math.abs(a.totalInterest - b.interestSum)).toBeLessThan(0.05);
      expect(Math.abs(a.totalPaid - b.paid)).toBeLessThan(0.05);
      expect(Math.abs(a.totalPaid - principal - a.totalInterest)).toBeLessThan(0.05);
      expect(a.actualMonths).toBe(b.months);
      a.schedule.forEach((row, i) => expect(Math.abs(row.payment - b.payments[i]!)).toBeLessThan(0.01));
    }
  });

  it("已知数值：100 万 / 4.9% / 30 年", () => {
    const ep = simulate({ principal: 1e6, annualRate: 0.049, termMonths: 360, type: "equalPayment" });
    expect(ep.schedule[0]!.payment).toBeCloseTo(5307.27, 2);
    expect(ep.totalInterest).toBeCloseTo(910616.19, 0);
    const epr = simulate({ principal: 1e6, annualRate: 0.049, termMonths: 360, type: "equalPrincipal" });
    expect(epr.schedule[0]!.payment).toBeCloseTo(6861.11, 2);
    expect(epr.totalInterest).toBeCloseTo(737041.67, 1); // P·r·(n+1)/2
  });

  it("组合贷首月月供 = 两笔贷款按教科书公式之和（页面默认值）", () => {
    const annuity = (p: number, y: number, n: number) => {
      const r = y / 12,
        f = (1 + r) ** n;
      return (p * r * f) / (f - 1);
    };
    const r = simulateCombined({
      housePrice: 4.2e6,
      downPayment: 2e6,
      pfLoanAmount: 2e6,
      pfAnnualRate: 0.0305,
      pfTermMonths: 360,
      commercialAnnualRate: 0.0395,
      commercialTermMonths: 360,
      repaymentType: "equalPayment",
    });
    expect(r.firstMonthPayment).toBeCloseTo(annuity(2e6, 0.0305, 360) + annuity(2e5, 0.0395, 360), 6);
  });

  it("年冲不多付利息，且不晚于月冲还清", () => {
    const f = compareFlushModes({ principal: 2e5, annualRate: 0.0395, termMonths: 360, type: "equalPayment" }, 3000);
    expect(f.savedByAnnual).toBeGreaterThan(0);
    expect(f.annualFlushActualMonths).toBeLessThan(f.monthlyFlushActualMonths);
  });
});

describe("提前还款年月与期数换算（本月为第 1 期）", () => {
  const start = { year: 2026, month: 10 };
  it("本月是第 1 期，跨年按月顺延", () => {
    expect(periodOf(2026, 10, start)).toBe(1);
    expect(periodOf(2027, 3, start)).toBe(6);
    expect(periodOf(2026, 9, start)).toBe(0);
  });
  it("期数换回年月", () => {
    expect(calendarOf(1, start)).toEqual({ year: 2026, month: 10 });
    expect(calendarOf(6, start)).toEqual({ year: 2027, month: 3 });
    expect(calendarOf(15, start)).toEqual({ year: 2027, month: 12 });
    for (let n = 1; n <= 600; n++) {
      const c = calendarOf(n, start);
      expect(periodOf(c.year, c.month, start)).toBe(n);
    }
  });
});

describe("万元显示", () => {
  it("浮点误差留下的极小负差额显示为 0.00万", () => {
    expect(formatWan(-0.000001)).toBe("0.00万");
    expect(formatWan(-100)).toBe("-0.01万");
    expect(formatWan(123456)).toBe("12.35万");
  });
});
