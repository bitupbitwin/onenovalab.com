'use client';

import { useMemo, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import {
  compareFlushModes,
  deriveHouse,
  simulateCombined,
  type HouseInput,
  type HousePrepayment,
  type LoanResult,
  type PrepaymentMode,
  type RepaymentType,
} from './calculator';
import { calendarOf, formatCurrency, formatTerm, formatWan, periodOf } from './format';

const t = messages.tools.mortgagePlanner;

/**
 * 房贷计算器。
 *
 * **输入结构与手机 App 的 HouseScreen 逐节对齐**，顺序不改：
 *   1 房屋信息 → 2 首付与贷款 → 3 组合贷款配置 → 4 还款方式 → 5 提前还款计划 → 6 实时预览
 * App 里点「立即计算」跳结果页；Web 上结果直接实时显示在右侧，这是唯一的交互差异。
 *
 * 默认值以 App 的 house_provider 为基础：420 万 / 首付 200 万 / 公积金 200 万 /
 * 公积金 2.6% 360 期 / 商贷 3.05% 360 期 / 中介费 2% / 契税 1%。
 * 公积金利率按上海首套住房、5 年以上档设置（2025-05-08 起执行），可手动调整。
 */

/** App 里金额一律以万元输入 */
const WAN = 10000;

const DEFAULTS = {
  housePrice: '420',
  downPayment: '200',
  agentFeeRate: '2.0',
  deedTaxRate: '1.0',
  pfLoanAmount: '200',
  pfAnnualRate: '2.6000',
  pfTermMonths: '360',
  commercialAnnualRate: '3.0500',
  commercialTermMonths: '360',
};

type PrepaymentRow = HousePrepayment & { id: number };

function num(value: string, fallback = 0): number {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : fallback;
}

export function MortgageCalculator() {
  const [form, setForm] = useState(DEFAULTS);
  const [type, setType] = useState<RepaymentType>('equalPayment');
  const [mode, setMode] = useState<PrepaymentMode>('reducePayment');
  const [prepayments, setPrepayments] = useState<PrepaymentRow[]>([]);
  const [nextId, setNextId] = useState(1);
  const [adding, setAdding] = useState(false);
  const [showFlush, setShowFlush] = useState(false);
  const [pfMonthlyWan, setPfMonthlyWan] = useState('0.3');

  const start = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, []);
  const set = (key: keyof typeof DEFAULTS) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const input: HouseInput = useMemo(
    () => ({
      housePrice: num(form.housePrice) * WAN,
      downPayment: num(form.downPayment) * WAN,
      agentFeeRate: num(form.agentFeeRate, 2) / 100,
      deedTaxRate: num(form.deedTaxRate, 1) / 100,
      pfLoanAmount: num(form.pfLoanAmount) * WAN,
      pfAnnualRate: num(form.pfAnnualRate, Number(DEFAULTS.pfAnnualRate)) / 100,
      pfTermMonths: Math.round(num(form.pfTermMonths, 360)),
      commercialAnnualRate: num(form.commercialAnnualRate, Number(DEFAULTS.commercialAnnualRate)) / 100,
      commercialTermMonths: Math.round(num(form.commercialTermMonths, 360)),
      repaymentType: type,
      prepaymentMode: mode,
      prepayments: prepayments.map(({ atMonth, pfAmount, commercialAmount }) => ({
        atMonth,
        pfAmount,
        commercialAmount,
      })),
    }),
    [form, type, mode, prepayments],
  );

  const derived = useMemo(() => deriveHouse(input), [input]);
  const errors = useMemo(() => {
    const list: string[] = [];
    if (!(num(form.housePrice) > 0)) list.push(t.errHousePrice);
    if (!(num(form.downPayment) >= 0)) list.push(t.errDownPayment);
    if (!(num(form.pfLoanAmount) >= 0)) list.push(t.errPfNegative);
    if (num(form.downPayment) > num(form.housePrice) && num(form.housePrice) > 0) {
      list.push(t.errDownOverPrice);
    }
    for (const r of [form.agentFeeRate, form.deedTaxRate]) {
      if (!(num(r) >= 0 && num(r) <= 20)) list.push(t.errFeeRate);
    }
    if (derived.hasPfLoan) {
      if (!(num(form.pfAnnualRate) > 0 && num(form.pfAnnualRate) <= 30)) list.push(t.errRate);
      const term = num(form.pfTermMonths);
      if (!(Number.isInteger(term) && term > 0 && term <= 600)) list.push(t.errTerm);
    }
    if (derived.hasCommercialLoan) {
      if (!(num(form.commercialAnnualRate) > 0 && num(form.commercialAnnualRate) <= 30)) {
        list.push(t.errRate);
      }
      const term = num(form.commercialTermMonths);
      if (!(Number.isInteger(term) && term > 0 && term <= 600)) list.push(t.errTerm);
    }
    if (derived.totalLoan > 0 && num(form.pfLoanAmount) * WAN > derived.totalLoan + 1) {
      list.push(t.errPfOverTotal.replace('{amount}', formatWan(derived.totalLoan)));
    }
    return [...new Set(list)];
  }, [form, derived]);

  // 输入未通过校验时不运行最长 600 期的摊销，也不展示错误的即时结果。
  const result = useMemo(() => errors.length === 0 ? simulateCombined(input) : null, [input, errors]);

  // 每月公积金入账可以填 0（相当于不冲），但不能为负：负数会被当成年底再借一笔
  const pfMonthly = num(pfMonthlyWan, -1);
  const flushError = pfMonthly >= 0 ? null : t.errFlushPf;

  const flush = useMemo(() => {
    if (!showFlush || !derived.hasAnyLoan || errors.length > 0 || flushError) return null;
    // App 的口径：有商贷时用商贷做样本，否则用公积金贷款
    const target = derived.hasCommercialLoan
      ? {
          principal: derived.commercialLoanAmount,
          annualRate: input.commercialAnnualRate,
          termMonths: input.commercialTermMonths,
        }
      : {
          principal: derived.effectivePfLoan,
          annualRate: input.pfAnnualRate,
          termMonths: input.pfTermMonths,
        };
    return compareFlushModes({ ...target, type }, pfMonthly * WAN);
  }, [showFlush, derived, input, type, pfMonthly, errors, flushError]);

  function addPrepayment(row: Omit<PrepaymentRow, 'id'>) {
    setPrepayments((rows) =>
      [...rows, { ...row, id: nextId }].sort((a, b) => a.atMonth - b.atMonth),
    );
    setNextId((n) => n + 1);
    setAdding(false);
  }

  const rateText = (r: number) => `${(r * 100).toFixed(1)}%`;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start">
      {/* ══ 输入：与 App 的 HouseScreen 同序 ══ */}
      <form className="flex flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
        {/* 1. 房屋信息 */}
        <Section title={t.houseSection}>
          <Field
            label={t.housePrice}
            hint={t.housePriceHint}
            unit={t.amountUnitWan}
            value={form.housePrice}
            onChange={set('housePrice')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={t.agentFeeRate}
              hint={t.agentFeeRateHint}
              unit="%"
              value={form.agentFeeRate}
              onChange={set('agentFeeRate')}
              step="0.1"
            />
            <Field
              label={t.deedTaxRate}
              hint={t.deedTaxRateHint}
              unit="%"
              value={form.deedTaxRate}
              onChange={set('deedTaxRate')}
              step="0.1"
            />
          </div>
          {input.housePrice > 0 && (
            <InfoBox>
              <div className="flex items-center justify-around gap-2 text-center">
                <MiniStat label={t.agentFee} value={formatWan(derived.agentFee)} />
                <Sep />
                <MiniStat label={t.deedTax} value={formatWan(derived.deedTax)} />
                <Sep />
                <MiniStat label={t.totalCost} value={formatWan(derived.totalCost)} highlight />
              </div>
            </InfoBox>
          )}
        </Section>

        {/* 2. 首付与贷款 */}
        <Section title={t.fundingSection}>
          <Field
            label={t.downPayment}
            hint={t.downPaymentHint}
            unit={t.amountUnitWan}
            value={form.downPayment}
            onChange={set('downPayment')}
          />
          {input.housePrice > 0 && (
            <InfoBox>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-muted text-[0.8125rem]">{t.effectiveDownPayment}</span>
                <span className="on-numeric text-[0.9375rem] font-semibold">
                  {formatWan(derived.effectiveDownPayment)}
                </span>
              </div>
              <p className="text-muted on-numeric mt-1 text-[0.6875rem]">
                {t.effectiveDownPaymentFormula
                  .replace('{down}', formatWan(input.downPayment))
                  .replace('{extra}', formatWan(derived.extraCost))}
              </p>
              <div className="border-line my-3 border-t" />
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-muted on-numeric text-[0.8125rem]">
                  {t.downPaymentRate.replace(
                    '{rate}',
                    `${(derived.downPaymentRateOnPrice * 100).toFixed(1)}%`,
                  )}
                </span>
                <span
                  className="on-numeric text-[0.9375rem] font-semibold"
                  style={{ color: 'var(--on-color-impact)' }}
                >
                  {t.totalLoan.replace('{amount}', formatWan(derived.totalLoan))}
                </span>
              </div>
              <p className="text-muted on-numeric mt-1 text-right text-[0.6875rem]">
                {t.totalLoanFormula}
              </p>
            </InfoBox>
          )}
        </Section>

        {/* 3. 组合贷款配置 */}
        <Section title={t.combinedSection}>
          <LoanBlock
            title={t.pfLoan}
            badge={derived.hasPfLoan ? formatWan(derived.effectivePfLoan) : t.pfUnused}
            muted={!derived.hasPfLoan}
          >
            <Field
              label={t.pfLoanAmount}
              hint={t.pfLoanAmountHint}
              unit={t.amountUnitWan}
              value={form.pfLoanAmount}
              onChange={set('pfLoanAmount')}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                label={t.annualRate}
                hint={t.pfRateHint}
                unit="%"
                value={form.pfAnnualRate}
                onChange={set('pfAnnualRate')}
                step="0.0001"
              />
              <Field
                label={t.term}
                hint={t.termHint}
                unit={t.termUnit}
                value={form.pfTermMonths}
                onChange={set('pfTermMonths')}
              />
            </div>
          </LoanBlock>

          <LoanBlock title={t.commercialLoan} badge={t.autoDerived} badgeTone="impact">
            {/* 商贷金额是推算值，App 里也是只读 */}
            <div className="border-line bg-canvas flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border px-3 py-3">
              <span className="text-muted text-sm">{t.pfLoanAmount}</span>
              <span
                className="on-numeric text-right text-sm font-semibold"
                style={{ color: 'var(--on-color-impact)' }}
              >
                {formatWan(derived.commercialLoanAmount)}
                <span className="text-muted ml-1 font-normal">{t.commercialAmountFormula}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label={t.annualRate}
                hint={t.commercialRateHint}
                unit="%"
                value={form.commercialAnnualRate}
                onChange={set('commercialAnnualRate')}
                step="0.0001"
              />
              <Field
                label={t.term}
                hint={t.termHint}
                unit={t.termUnit}
                value={form.commercialTermMonths}
                onChange={set('commercialTermMonths')}
              />
            </div>
          </LoanBlock>
        </Section>

        {/* 4. 还款方式 */}
        <Section title={t.repaymentSection}>
          <Toggle
            legend={t.repaymentSection}
            value={type}
            onChange={setType}
            options={[
              { value: 'equalPayment', label: t.typeEqualPayment },
              { value: 'equalPrincipal', label: t.typeEqualPrincipal },
            ]}
          />
          <Toggle
            legend={t.prepaymentModeLabel}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'reducePayment', label: t.modeReducePayment },
              { value: 'shortenTerm', label: t.modeShortenTerm },
            ]}
          />
        </Section>

        {/* 5. 提前还款计划 */}
        <Section
          title={t.prepaymentSection}
          action={
            derived.hasAnyLoan ? (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="text-brand text-xs font-medium hover:underline"
              >
                + {t.addNode}
              </button>
            ) : undefined
          }
        >
          {!derived.hasAnyLoan ? (
            <p className="text-muted text-[0.8125rem]">{t.prepaymentNoLoan}</p>
          ) : prepayments.length === 0 ? (
            <p className="text-muted text-[0.8125rem]">{t.prepaymentEmpty}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {prepayments.map((row) => (
                <li
                  key={row.id}
                  className="border-line bg-canvas flex items-center gap-3 rounded-[var(--radius-sm)] border px-3 py-2"
                >
                  <span className="on-numeric text-xs font-medium">
                    {calendarOf(row.atMonth, start).year}
                    {t.yearUnit}
                    {calendarOf(row.atMonth, start).month}
                    {t.monthUnit}
                    <span className="text-muted font-normal">
                      {' '}
                      {t.periodNo.replace('{n}', String(row.atMonth))}
                    </span>
                  </span>
                  <span className="on-numeric text-muted flex-1 text-[0.6875rem]">
                    {row.pfAmount > 0 && `${t.pfLoan} ${formatWan(row.pfAmount)}`}
                    {row.pfAmount > 0 && row.commercialAmount > 0 && ' · '}
                    {row.commercialAmount > 0 &&
                      `${t.commercialLoan} ${formatWan(row.commercialAmount)}`}
                  </span>
                  <button
                    type="button"
                    aria-label={t.remove}
                    onClick={() => setPrepayments((rows) => rows.filter((r) => r.id !== row.id))}
                    className="text-muted hover:text-fg text-sm"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          {adding && (
            <PrepaymentEditor
              start={start}
              hasPf={derived.hasPfLoan}
              hasCommercial={derived.hasCommercialLoan}
              onCancel={() => setAdding(false)}
              onConfirm={addPrepayment}
            />
          )}
        </Section>

        {errors.length > 0 && (
          <ul
            role="alert"
            className="flex flex-col gap-1 text-xs"
            style={{ color: 'var(--on-color-danger)' }}
          >
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </form>

      {/* ══ 结果 ══ */}
      <div className="flex flex-col gap-4">
        {errors.length > 0 || result === null ? (
          <div className="border-line text-muted rounded-[var(--radius-lg)] border border-dashed p-10 text-center text-sm">
            {t.fixInput}
          </div>
        ) : !derived.hasAnyLoan ? (
          <div className="border-line text-muted rounded-[var(--radius-lg)] border border-dashed p-10 text-center text-sm">
            {t.noLoan}
          </div>
        ) : (
          <>
            {/* 6. 实时预览 */}
            <Card>
              <h2 className="text-brand text-sm font-semibold">{t.previewSection}</h2>
              <div className="mt-3 grid grid-cols-2 gap-4">
                <Stat
                  label={t.firstMonthTotal}
                  value={formatCurrency(result.firstMonthPayment)}
                  large
                />
                <Stat label={t.totalInterestSum} value={formatWan(result.totalInterest)} />
              </div>
              {derived.hasPfLoan && derived.hasCommercialLoan && (
                <div className="border-line mt-4 grid grid-cols-2 gap-4 border-t pt-4">
                  <Stat
                    label={t.pfMonthly}
                    value={formatCurrency(result.pfResult?.schedule[0]?.payment ?? 0)}
                  />
                  <Stat
                    label={t.commercialMonthly}
                    value={formatCurrency(result.commercialResult?.schedule[0]?.payment ?? 0)}
                  />
                </div>
              )}
            </Card>

            {/* 购房全程总支出 */}
            <Card>
              <h2 className="text-sm font-semibold">{t.grandTotal}</h2>
              <p className="on-numeric mt-2 text-3xl font-bold">
                {formatWan(derived.effectiveDownPayment + result.totalPaid)}
              </p>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <Stat label={t.grandTotalDown} value={formatWan(derived.effectiveDownPayment)} />
                <Stat label={t.grandTotalPrincipal} value={formatWan(derived.totalLoan)} />
                <Stat label={t.grandTotalInterest} value={formatWan(result.totalInterest)} />
              </div>
            </Card>

            {/* 购房成本 */}
            <Card>
              <h2 className="text-sm font-semibold">{t.costTitle}</h2>
              <dl className="mt-3 flex flex-col gap-2 text-[0.8125rem]">
                <Row label={t.costHousePrice} value={formatWan(input.housePrice)} />
                <Row
                  label={t.costAgentFee.replace('{rate}', rateText(input.agentFeeRate ?? 0.02))}
                  value={formatWan(derived.agentFee)}
                />
                <Row
                  label={t.costDeedTax.replace('{rate}', rateText(input.deedTaxRate ?? 0.01))}
                  value={formatWan(derived.deedTax)}
                />
                <Row label={t.costExtra} value={formatWan(derived.extraCost)} />
                <Row
                  label={t.costDownPayment.replace(
                    '{rate}',
                    `${(derived.downPaymentRateOnPrice * 100).toFixed(1)}%`,
                  )}
                  value={formatWan(input.downPayment)}
                />
                <Row label={t.costTotalLoan} value={formatWan(derived.totalLoan)} strong />
              </dl>
            </Card>

            {/* 利息 */}
            <Card>
              <h2 className="text-sm font-semibold">{t.interestTitle}</h2>
              <dl className="mt-3 flex flex-col gap-2 text-[0.8125rem]">
                {result.pfResult && (
                  <Row label={t.interestPf} value={formatWan(result.pfResult.totalInterest)} />
                )}
                {result.commercialResult && (
                  <Row
                    label={t.interestCommercial}
                    value={formatWan(result.commercialResult.totalInterest)}
                  />
                )}
                <Row label={t.interestTotal} value={formatWan(result.totalInterest)} strong />
                <Row label={t.interestGrand} value={formatWan(result.totalPaid)} />
                <Row label={t.actualTerm} value={formatTerm(result.actualMonths)} />
              </dl>
              <PrincipalInterestBar
                principal={derived.totalLoan}
                interest={result.totalInterest}
              />
            </Card>

            {/* 月冲 vs 年冲 */}
            <Card>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">{t.flushTitle}</h2>
                <button
                  type="button"
                  onClick={() => setShowFlush((v) => !v)}
                  className="text-brand text-xs font-medium hover:underline"
                >
                  {showFlush ? t.showLess : t.confirm}
                </button>
              </div>
              {showFlush && (
                <>
                  <p className="text-muted mt-1 text-xs">
                    {derived.hasCommercialLoan ? t.flushSubtitleCommercial : t.flushSubtitlePf}
                  </p>
                  <div className="mt-3 max-w-56">
                    <Field
                      label={t.flushMonthlyPf}
                      hint="0.3"
                      unit={t.amountUnitWan}
                      value={pfMonthlyWan}
                      onChange={setPfMonthlyWan}
                      step="0.1"
                      min="0"
                    />
                  </div>
                  {flushError && (
                    <p className="mt-2 text-xs" style={{ color: 'var(--on-color-danger)' }} role="alert">
                      {flushError}
                    </p>
                  )}
                  {flush && (
                    <>
                      <div className="mt-4 grid grid-cols-3 gap-3">
                      <Stat
                        label={t.flushMonthly}
                        value={formatWan(flush.monthlyFlushInterest)}
                      />
                      <Stat label={t.flushAnnual} value={formatWan(flush.annualFlushInterest)} />
                      <Stat
                        label={t.flushSaved}
                        value={formatWan(flush.savedByAnnual)}
                        tone="brand"
                      />
                      </div>
                      <p className="text-muted mt-3 text-xs leading-relaxed">
                        {t.flushTerms
                          .replace('{monthly}', formatTerm(flush.monthlyFlushActualMonths))
                          .replace('{annual}', formatTerm(flush.annualFlushActualMonths))}
                        {t.flushNote}
                      </p>
                    </>
                  )}
                </>
              )}
            </Card>

            {result.pfResult && (
              <ScheduleTable title={t.schedulePf} result={result.pfResult} />
            )}
            {result.commercialResult && (
              <ScheduleTable title={t.scheduleCommercial} result={result.commercialResult} />
            )}
          </>
        )}

        <p className="text-muted text-xs leading-relaxed">{t.disclaimer}</p>
      </div>
    </div>
  );
}

/* ══ 布局小件 ══════════════════════════════════════════════ */

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-brand text-[0.9375rem] font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-line bg-surface rounded-[var(--radius-lg)] border p-3 sm:p-4">{children}</div>
  );
}

function InfoBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-line bg-subtle rounded-[var(--radius-sm)] border px-3.5 py-3">
      {children}
    </div>
  );
}

function LoanBlock({
  title,
  badge,
  badgeTone,
  muted,
  children,
}: {
  title: string;
  badge: string;
  badgeTone?: 'impact';
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="border-line bg-subtle flex flex-col gap-3 rounded-[var(--radius-md)] border p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold">{title}</h3>
        <span
          className={[
            'on-numeric rounded-[var(--radius-full)] px-2 py-0.5 text-[0.6875rem] font-semibold',
            muted ? 'text-muted' : '',
          ].join(' ')}
          style={
            badgeTone === 'impact'
              ? {
                  color: 'var(--on-color-impact)',
                  border: '1px solid color-mix(in oklch, var(--on-color-impact) 45%, transparent)',
                }
              : undefined
          }
        >
          {badge}
        </span>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  hint,
  unit,
  value,
  onChange,
  ...rest
}: {
  label: string;
  hint: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[0.8125rem] font-semibold">{label}</span>
      <span className="relative flex items-center">
        <input
          type="number"
          inputMode="decimal"
          placeholder={hint}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="border-line-strong bg-surface on-numeric h-11 w-full rounded-[var(--radius-sm)] border px-3 pr-12 text-sm"
          {...rest}
        />
        <span className="text-muted pointer-events-none absolute right-3 text-xs">{unit}</span>
      </span>
    </label>
  );
}

function Toggle<T extends string>({
  legend,
  value,
  onChange,
  options,
}: {
  legend: string;
  value: T;
  onChange: (v: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[0.8125rem] font-semibold">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.value)}
              className={[
                'h-11 rounded-[var(--radius-sm)] border text-sm transition-colors',
                active
                  ? 'bg-fg text-canvas border-transparent font-semibold'
                  : 'border-line-strong text-muted hover:text-fg',
              ].join(' ')}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function PrepaymentEditor({
  start,
  hasPf,
  hasCommercial,
  onCancel,
  onConfirm,
}: {
  start: { year: number; month: number };
  hasPf: boolean;
  hasCommercial: boolean;
  onCancel: () => void;
  onConfirm: (row: Omit<PrepaymentRow, 'id'>) => void;
}) {
  const [year, setYear] = useState(start.year);
  const [month, setMonth] = useState(start.month);
  const [pf, setPf] = useState('');
  const [commercial, setCommercial] = useState('');
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    const pfAmount = num(pf) * WAN;
    const commercialAmount = num(commercial) * WAN;
    if (pfAmount < 0 || commercialAmount < 0) {
      setError(t.prepayNegative);
      return;
    }
    if (pfAmount <= 0 && commercialAmount <= 0) {
      setError(t.prepayNeedOne);
      return;
    }
    const atMonth = periodOf(year, month, start);
    if (atMonth < 1) {
      setError(t.prepayBeforeStart);
      return;
    }
    onConfirm({ atMonth, pfAmount, commercialAmount });
  }

  return (
    <div className="border-line bg-subtle flex flex-col gap-3 rounded-[var(--radius-md)] border p-4">
      <h4 className="text-[0.8125rem] font-semibold">{t.prepaymentDialogAdd}</h4>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-muted text-[0.6875rem]">{t.yearLabel}</span>
          <select
            value={year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              setError(null);
            }}
            className="border-line-strong bg-surface on-numeric h-10 rounded-[var(--radius-sm)] border px-2 text-sm"
          >
            {Array.from({ length: 51 }, (_, i) => start.year + i).map((y) => (
              <option key={y} value={y}>
                {y}
                {t.yearUnit}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-muted text-[0.6875rem]">{t.monthLabel}</span>
          <select
            value={month}
            onChange={(e) => {
              setMonth(Number(e.target.value));
              setError(null);
            }}
            className="border-line-strong bg-surface on-numeric h-10 rounded-[var(--radius-sm)] border px-2 text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {m}
                {t.monthUnit}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-muted text-[0.6875rem]">
        {t.prepayPeriodHint
          .replace('{date}', `${start.year}${t.yearUnit}${start.month}${t.monthUnit}`)
          .replace('{n}', String(periodOf(year, month, start)))}
      </p>
      <p className="text-muted text-[0.6875rem]">{t.prepayAmountHint}</p>

      {hasPf && (
        <Field
          label={t.pfPrepay}
          hint="0"
          unit={t.amountUnitWan}
          value={pf}
          onChange={(v) => {
            setPf(v);
            setError(null);
          }}
        />
      )}
      {hasCommercial && (
        <Field
          label={t.commercialPrepay}
          hint="0"
          unit={t.amountUnitWan}
          value={commercial}
          onChange={(v) => {
            setCommercial(v);
            setError(null);
          }}
        />
      )}

      {error && (
        <p className="text-xs" style={{ color: 'var(--on-color-danger)' }} role="alert">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={confirm}
          className="bg-impact text-impact-contrast on-impact-target h-9 flex-1 rounded-[var(--radius-sm)] text-sm font-semibold"
        >
          {t.confirm}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="border-line-strong text-muted hover:text-fg h-9 flex-1 rounded-[var(--radius-sm)] border text-sm"
        >
          {t.cancel}
        </button>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  large,
  tone,
}: {
  label: string;
  value: string;
  large?: boolean;
  tone?: 'brand';
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted text-[0.6875rem]">{label}</span>
      <span
        className={[
          'on-numeric font-semibold',
          large ? 'text-2xl' : 'text-base',
          tone === 'brand' ? 'text-brand' : '',
        ].join(' ')}
      >
        {value}
      </span>
    </div>
  );
}

function MiniStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-[0.625rem]">{label}</span>
      <span
        className={['on-numeric text-xs font-semibold', highlight ? 'text-brand' : ''].join(' ')}
      >
        {value}
      </span>
    </div>
  );
}

function Sep() {
  return <span className="bg-line h-6 w-px shrink-0" aria-hidden="true" />;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={['on-numeric', strong ? 'font-semibold' : ''].join(' ')}>{value}</dd>
    </div>
  );
}

/** 本金 / 利息占比。App 里是饼图，Web 上用条形 —— 同样的信息，读数更准 */
function PrincipalInterestBar({
  principal,
  interest,
}: {
  principal: number;
  interest: number;
}) {
  const total = principal + interest;
  if (total <= 0) return null;
  const pct = (principal / total) * 100;

  return (
    <div className="mt-4">
      <div className="border-line flex h-2.5 overflow-hidden rounded-[var(--radius-full)] border">
        <span style={{ width: `${pct}%`, background: 'var(--on-color-brand-figure)' }} />
        <span style={{ width: `${100 - pct}%`, background: 'var(--on-color-impact)' }} />
      </div>
      <div className="on-numeric text-muted mt-2 flex justify-between text-[0.6875rem]">
        <span>
          {t.piePrincipal} {pct.toFixed(1)}%
        </span>
        <span>
          {t.pieInterest} {(100 - pct).toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

function ScheduleTable({ title, result }: { title: string; result: LoanResult }) {
  const [showAll, setShowAll] = useState(false);
  const rows = showAll ? result.schedule : result.schedule.slice(0, 12);

  return (
    <div className="border-line bg-surface overflow-hidden rounded-[var(--radius-lg)] border">
      <div className="border-line flex items-center justify-between border-b px-5 py-3.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {result.schedule.length > 12 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-brand text-xs font-medium hover:underline"
          >
            {showAll ? t.showLess : t.showAll.replace('{n}', String(result.schedule.length))}
          </button>
        )}
      </div>
      <div className="max-h-96 overflow-auto">
        <table className="on-numeric w-full min-w-[34rem] text-right text-xs">
          <thead className="bg-subtle text-muted sticky top-0">
            <tr>
              <th scope="col" className="px-4 py-2 text-left font-medium">
                {t.colMonth}
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                {t.colPayment}
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                {t.colPrincipal}
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                {t.colInterest}
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                {t.colPrepayment}
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                {t.colBalance}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.month} className="border-line border-t">
                <th scope="row" className="px-4 py-1.5 text-left font-normal">
                  {row.month}
                </th>
                <td className="px-4 py-1.5">{formatCurrency(row.payment)}</td>
                <td className="text-muted px-4 py-1.5">{formatCurrency(row.principal)}</td>
                <td className="text-muted px-4 py-1.5">{formatCurrency(row.interest)}</td>
                <td className="px-4 py-1.5">
                  {row.prepayment > 0 ? (
                    <span style={{ color: 'var(--on-color-impact)' }}>
                      {formatCurrency(row.prepayment)}
                    </span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-1.5">{formatCurrency(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
