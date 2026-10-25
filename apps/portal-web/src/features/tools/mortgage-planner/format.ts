/**
 * 房贷计算器的数字格式化。
 *
 * 移植自 MortgagePlanner 的 lib/core/formatters.dart，保持相同的取整与展示口径：
 * 金额四舍五入到元后加千分位，万元保留两位小数，利率保留四位小数。
 */

/** 千分位。仅用于非负整数金额，与 Dart 版的 _formatNumber 一致 */
function groupThousands(n: number): string {
  const negative = n < 0;
  const s = Math.abs(n).toString();
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return negative ? `-${out}` : out;
}

/** ¥12,345 —— 金额四舍五入到元 */
export function formatCurrency(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  return `¥${groupThousands(Math.round(amount))}`;
}

/** 123.45万 */
export function formatWan(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  const text = (amount / 10000).toFixed(2);
  // 两种算法的浮点误差会留下 -0.000001 这样的差额，不能显示成「-0.00万」
  return `${text === '-0.00' ? '0.00' : text}万`;
}

/** 金额大于一万时用万作单位，否则用元 */
export function formatSmart(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  return Math.abs(amount) >= 10000 ? formatWan(amount) : formatCurrency(amount);
}

/** 3.9000% */
export function formatRate(rate: number): string {
  if (!Number.isFinite(rate)) return '—';
  return `${(rate * 100).toFixed(4)}%`;
}

/** 30 年 / 30 年 6 个月 / 8 个月 */
export function formatTerm(months: number): string {
  if (!Number.isFinite(months) || months <= 0) return '—';
  const whole = Math.round(months);
  const years = Math.floor(whole / 12);
  const rest = whole % 12;
  if (years === 0) return `${rest} 个月`;
  if (rest === 0) return `${years} 年`;
  return `${years} 年 ${rest} 个月`;
}

/** 第 1 期月供按本月计：所选年月对应的期数（早于本月时小于 1） */
export function periodOf(year: number, month: number, start: { year: number; month: number }): number {
  return (year - start.year) * 12 + (month - start.month) + 1;
}

/** 第 atMonth 期对应的年月 */
export function calendarOf(atMonth: number, start: { year: number; month: number }) {
  const offset = start.month - 1 + atMonth - 1;
  return { year: start.year + Math.floor(offset / 12), month: (offset % 12) + 1 };
}
