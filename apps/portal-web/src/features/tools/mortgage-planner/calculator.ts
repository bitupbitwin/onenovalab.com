/**
 * 房贷计算核心。
 *
 * 移植自 MortgagePlanner（Flutter）的 lib/core/ —— 该目录只依赖 dart:math，
 * 是纯计算，没有任何 UI 依赖，因此可以逐行翻译并逐位校验。
 *
 * **这里的每一处都必须与 Dart 原实现保持一致**，包括 0.01 的收敛阈值、
 * 本金截断顺序、以及提前还款发生在当期扣本金之后。改动请连同测试一起改。
 *
 * 金额单位一律为元，利率一律为小数（3.9% 写作 0.039）。
 */

export type RepaymentType = 'equalPayment' | 'equalPrincipal';
export type PrepaymentMode = 'reducePayment' | 'shortenTerm';

/** 提前还款节点：在第 atMonth 期正常还款后，额外偿还 amount */
export interface Prepayment {
  atMonth: number;
  amount: number;
}

export interface LoanInput {
  principal: number;
  /** 年利率，小数。3.9% => 0.039 */
  annualRate: number;
  termMonths: number;
  type: RepaymentType;
  /** 提前还款后是「减少月供」还是「缩短年限」。默认减少月供 */
  prepaymentMode?: PrepaymentMode;
  prepayments?: Prepayment[];
}

export interface MonthlyRecord {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
  prepayment: number;
}

export interface LoanResult {
  schedule: MonthlyRecord[];
  totalInterest: number;
  totalPaid: number;
  actualMonths: number;
}

export function monthlyRateOf(annualRate: number): number {
  return annualRate / 12;
}

/**
 * 等额本息月供。
 *
 * 剩余期数 <= 1 时视为一次性结清（防御性，正常流程不可达）。
 */
function monthlyPayment(balance: number, monthlyRate: number, remaining: number): number {
  if (remaining <= 1) return balance * (1 + monthlyRate);
  if (monthlyRate === 0) return balance / remaining;
  const factor = Math.pow(1 + monthlyRate, remaining);
  return (balance * monthlyRate * factor) / (factor - 1);
}

/** 等额本息首月月供。UI 用它做即时预览，不必跑完整摊销 */
export function equalPaymentInstalment(input: {
  principal: number;
  annualRate: number;
  termMonths: number;
}): number {
  return monthlyPayment(input.principal, monthlyRateOf(input.annualRate), input.termMonths);
}

export function simulate(input: LoanInput): LoanResult {
  const { principal, annualRate, termMonths, type } = input;
  if (!Number.isFinite(principal) || principal < 0 || !Number.isFinite(annualRate) ||
      annualRate < 0 || annualRate > 0.3 || !Number.isInteger(termMonths) ||
      termMonths < 1 || termMonths > 600)
    throw new RangeError('贷款本金、利率或期限无效');
  const prepaymentMode = input.prepaymentMode ?? 'reducePayment';
  const prepayments = input.prepayments ?? [];
  // 负数提前还款会被当成「再借一笔」加回余额，算出来的利息和期数都是错的
  for (const p of prepayments) {
    if (!Number.isInteger(p.atMonth) || p.atMonth < 1 || !Number.isFinite(p.amount) || p.amount < 0)
      throw new RangeError('提前还款期数或金额无效');
  }

  const r = monthlyRateOf(annualRate);
  const shortenTerm = prepaymentMode === 'shortenTerm';

  // 缩期模式下月供（或每期本金）锁定为原始方案的值，提前还款只压缩期数
  const fixedPayment =
    shortenTerm && type === 'equalPayment' ? monthlyPayment(principal, r, termMonths) : 0;
  const fixedPrincipal = shortenTerm && type === 'equalPrincipal' ? principal / termMonths : 0;

  let balance = principal;
  let remaining = termMonths;
  const schedule: MonthlyRecord[] = [];
  let totalInterest = 0;
  let totalPaid = 0;

  // 期数上限：任何情况下都不可能超过原始期限。超出即为逻辑错误，宁可停也不悬挂浏览器
  const maxMonths = Math.max(1, Math.ceil(termMonths));

  for (let month = 1; balance > 0.01; month++) {
    if (month > maxMonths) break;

    const interest = balance * r;
    let prinPaid: number;
    let payment: number;

    if (type === 'equalPayment') {
      const mp = shortenTerm ? fixedPayment : monthlyPayment(balance, r, remaining);
      prinPaid = mp - interest;
      if (prinPaid > balance) prinPaid = balance;
      if (prinPaid < 0) prinPaid = 0;
      payment = interest + prinPaid;
    } else {
      prinPaid = shortenTerm ? fixedPrincipal : balance / remaining;
      if (prinPaid > balance) prinPaid = balance;
      payment = prinPaid + interest;
    }

    balance -= prinPaid;
    remaining -= 1;
    if (balance < 0.01) balance = 0;

    // 提前还款发生在当期正常扣本金之后
    let prepay = 0;
    for (const p of prepayments) {
      if (p.atMonth === month) prepay += p.amount;
    }
    prepay = Math.min(prepay, balance);
    balance -= prepay;
    if (balance < 0.01) balance = 0;

    totalInterest += interest;
    totalPaid += payment + prepay;

    schedule.push({ month, payment, interest, principal: prinPaid, balance, prepayment: prepay });

    // 本期既没还进本金也没提前还款 —— 余额不再下降，继续循环没有意义
    if (prinPaid <= 0 && prepay <= 0) break;
    if (balance <= 0.01) break;
  }

  // schedule.length 只有在真的还清时才是「实际还款期数」；没还清就不能报成还清
  if (balance > 0.01) throw new RangeError('按当前输入无法还清贷款');

  return { schedule, totalInterest, totalPaid, actualMonths: schedule.length };
}

/* ────────────────────────────────────────────────────────────────
 * 公积金月冲 / 年冲对比
 * ──────────────────────────────────────────────────────────────── */

export interface FlushComparisonResult {
  monthlyFlushInterest: number;
  annualFlushInterest: number;
  monthlyFlushActualMonths: number;
  annualFlushActualMonths: number;
  monthlyPfAmount: number;
  /** 年冲相比月冲少付的利息 */
  savedByAnnual: number;
}

export function compareFlushModes(input: LoanInput, monthlyPfAmount: number): FlushComparisonResult {
  if (!Number.isFinite(monthlyPfAmount) || monthlyPfAmount < 0)
    throw new RangeError('每月公积金入账无效');
  // 月冲：按选定还款方式正常摊销，无额外提前还款
  const monthlyResult = simulate({
    principal: input.principal,
    annualRate: input.annualRate,
    termMonths: input.termMonths,
    type: input.type,
    prepayments: [],
  });

  // 年冲：每 12 个月底把积攒的公积金一次性提前还款，100% 冲抵本金
  const annualAmount = monthlyPfAmount * 12;
  const maxYears = Math.ceil(input.termMonths / 12);
  const annualPrepayments: Prepayment[] = Array.from({ length: maxYears }, (_, i) => ({
    atMonth: (i + 1) * 12,
    amount: annualAmount,
  }));

  const annualResult = simulate({
    principal: input.principal,
    annualRate: input.annualRate,
    termMonths: input.termMonths,
    type: input.type,
    prepayments: annualPrepayments,
    prepaymentMode: 'shortenTerm',
  });

  return {
    monthlyFlushInterest: monthlyResult.totalInterest,
    annualFlushInterest: annualResult.totalInterest,
    monthlyFlushActualMonths: monthlyResult.actualMonths,
    annualFlushActualMonths: annualResult.actualMonths,
    monthlyPfAmount,
    savedByAnnual: monthlyResult.totalInterest - annualResult.totalInterest,
  };
}

/* ────────────────────────────────────────────────────────────────
 * 提前还款年度快照：同一笔贷款在两种还款方式下的对照
 * ──────────────────────────────────────────────────────────────── */

export interface YearSnapshot {
  year: number;
  atMonth: number;
  prepaymentAmount: number;
  originalPrincipal: number;
  balanceEP: number;
  paidInterestEP: number;
  nextPaymentEP: number;
  balanceEPrincipal: number;
  paidInterestEPrincipal: number;
  nextPaymentEPrincipal: number;
}

export function buildSnapshots(params: {
  principal: number;
  annualRate: number;
  termMonths: number;
  prepayments: Prepayment[];
  loanStartYear?: number;
  prepaymentMode?: PrepaymentMode;
}): YearSnapshot[] {
  const startYear = params.loanStartYear ?? new Date().getFullYear();
  const prepaymentMode = params.prepaymentMode ?? 'reducePayment';

  const snapshotMonths = [...new Set(params.prepayments.map((p) => p.atMonth))].sort((a, b) => a - b);
  if (snapshotMonths.length === 0) return [];

  const base = {
    principal: params.principal,
    annualRate: params.annualRate,
    termMonths: params.termMonths,
    prepaymentMode,
    prepayments: params.prepayments,
  };
  const resultEP = simulate({ ...base, type: 'equalPayment' });
  const resultEPri = simulate({ ...base, type: 'equalPrincipal' });

  const snapshots: YearSnapshot[] = [];

  for (const month of snapshotMonths) {
    const epRecord = month <= resultEP.schedule.length ? resultEP.schedule[month - 1] : undefined;
    const epriRecord =
      month <= resultEPri.schedule.length ? resultEPri.schedule[month - 1] : undefined;
    if (!epRecord || !epriRecord) continue;

    // 累计利息含当期
    let paidInterestEP = 0;
    let paidInterestEPri = 0;
    for (let i = 0; i < month; i++) {
      const ep = resultEP.schedule[i];
      if (ep) paidInterestEP += ep.interest;
      const epri = resultEPri.schedule[i];
      if (epri) paidInterestEPri += epri.interest;
    }

    // 下一期月供：提前还款生效之后的那一期
    const nextPaymentEP = resultEP.schedule[month]?.payment ?? 0;
    const nextPaymentEPri = resultEPri.schedule[month]?.payment ?? 0;

    let prepayAmt = 0;
    for (const p of params.prepayments) {
      if (p.atMonth === month) prepayAmt += p.amount;
    }

    snapshots.push({
      year: startYear + Math.floor((month - 1) / 12),
      atMonth: month,
      prepaymentAmount: prepayAmt,
      originalPrincipal: params.principal,
      balanceEP: epRecord.balance,
      paidInterestEP,
      nextPaymentEP,
      balanceEPrincipal: epriRecord.balance,
      paidInterestEPrincipal: paidInterestEPri,
      nextPaymentEPrincipal: nextPaymentEPri,
    });
  }

  return snapshots;
}

/* ────────────────────────────────────────────────────────────────
 * 组合贷（公积金 + 商贷）
 * ──────────────────────────────────────────────────────────────── */

export interface HousePrepayment {
  atMonth: number;
  pfAmount: number;
  commercialAmount: number;
}

export interface HouseInput {
  housePrice: number;
  downPayment: number;
  /** 中介费率，默认 2% */
  agentFeeRate?: number;
  /** 契税率，默认 1% */
  deedTaxRate?: number;
  pfLoanAmount: number;
  pfAnnualRate: number;
  pfTermMonths: number;
  commercialAnnualRate: number;
  commercialTermMonths: number;
  repaymentType: RepaymentType;
  prepaymentMode?: PrepaymentMode;
  prepayments?: HousePrepayment[];
}

export interface HouseDerived {
  agentFee: number;
  deedTax: number;
  extraCost: number;
  /** 房价 + 税费，仅供展示参考 */
  totalCost: number;
  /** 中介费与契税在购房初期一次性缴纳，并入首付，不进贷款 */
  effectiveDownPayment: number;
  /** 贷款总额只基于房价：房价 − 首付 */
  totalLoan: number;
  effectivePfLoan: number;
  commercialLoanAmount: number;
  downPaymentRateOnPrice: number;
  hasPfLoan: boolean;
  hasCommercialLoan: boolean;
  hasAnyLoan: boolean;
}

export function deriveHouse(input: HouseInput): HouseDerived {
  const agentFeeRate = input.agentFeeRate ?? 0.02;
  const deedTaxRate = input.deedTaxRate ?? 0.01;

  const agentFee = input.housePrice * agentFeeRate;
  const deedTax = input.housePrice * deedTaxRate;
  const extraCost = agentFee + deedTax;
  const totalLoan = Math.max(0, input.housePrice - input.downPayment);
  const effectivePfLoan = Math.min(Math.max(0, input.pfLoanAmount), totalLoan);
  const commercialLoanAmount = Math.max(0, totalLoan - effectivePfLoan);

  return {
    agentFee,
    deedTax,
    extraCost,
    totalCost: input.housePrice + extraCost,
    effectiveDownPayment: input.downPayment + extraCost,
    totalLoan,
    effectivePfLoan,
    commercialLoanAmount,
    downPaymentRateOnPrice: input.housePrice > 0 ? input.downPayment / input.housePrice : 0,
    hasPfLoan: effectivePfLoan > 0,
    hasCommercialLoan: commercialLoanAmount > 0,
    hasAnyLoan: totalLoan > 0,
  };
}

export interface CombinedLoanResult {
  pfResult?: LoanResult;
  commercialResult?: LoanResult;
  firstMonthPayment: number;
  totalInterest: number;
  totalPaid: number;
  actualMonths: number;
}

export function simulateCombined(input: HouseInput): CombinedLoanResult {
  const derived = deriveHouse(input);
  const prepayments = input.prepayments ?? [];

  let pfResult: LoanResult | undefined;
  let commercialResult: LoanResult | undefined;

  if (derived.hasPfLoan) {
    pfResult = simulate({
      principal: derived.effectivePfLoan,
      annualRate: input.pfAnnualRate,
      termMonths: input.pfTermMonths,
      type: input.repaymentType,
      prepaymentMode: input.prepaymentMode,
      prepayments: prepayments
        .filter((p) => p.pfAmount > 0)
        .map((p) => ({ atMonth: p.atMonth, amount: p.pfAmount })),
    });
  }

  if (derived.hasCommercialLoan) {
    commercialResult = simulate({
      principal: derived.commercialLoanAmount,
      annualRate: input.commercialAnnualRate,
      termMonths: input.commercialTermMonths,
      type: input.repaymentType,
      prepaymentMode: input.prepaymentMode,
      prepayments: prepayments
        .filter((p) => p.commercialAmount > 0)
        .map((p) => ({ atMonth: p.atMonth, amount: p.commercialAmount })),
    });
  }

  const firstMonthPayment =
    (pfResult?.schedule[0]?.payment ?? 0) + (commercialResult?.schedule[0]?.payment ?? 0);

  return {
    pfResult,
    commercialResult,
    firstMonthPayment,
    totalInterest: (pfResult?.totalInterest ?? 0) + (commercialResult?.totalInterest ?? 0),
    totalPaid: (pfResult?.totalPaid ?? 0) + (commercialResult?.totalPaid ?? 0),
    actualMonths: Math.max(pfResult?.actualMonths ?? 0, commercialResult?.actualMonths ?? 0),
  };
}
