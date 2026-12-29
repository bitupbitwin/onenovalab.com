export type OrderKind = 'self' | 'meal' | 'returned' | 'payment';
export type Charge = {
  date: string;
  group: string;
  no: number;
  name: string;
  price: number;
  qty: string;
  amount: number;
};
export type Order = {
  id: string;
  date: string;
  time: string;
  channel: string;
  kind: OrderKind;
  amount: number;
  name: string;
  merchant: string;
  note?: string;
  paymentType?: 'deposit' | 'supplement' | 'other';
};
export type Statement = { edition?: number; charges: Charge[]; orders: Order[]; partialDay?: string; note?: string };
export type Choices = Record<string, 'self' | 'meal'>;
export const labels = { self: '自行花费', meal: '日常三餐', returned: '退货记录', payment: '医院付款' };
const format = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (cents: number) => format.format(cents / 100);
export const dayLabel = (date: string) =>
  date ? Number(date.slice(5, 7)) + '月' + Number(date.slice(8)) + '日' : '日期待核实';
export const yuan = (amount: number) => (amount < 0 ? '−¥' : '¥') + money(Math.abs(amount));
export const sum = (rows: { amount: number }[]) => rows.reduce((s, x) => s + x.amount, 0);
export function classify(data: Statement, choices: Choices = {}): Statement {
  return {
    ...data,
    orders: data.orders.map((o) =>
      (o.kind === 'self' || o.kind === 'meal') && choices[o.id] ? { ...o, kind: choices[o.id] ?? o.kind } : o,
    ),
  };
}
export function totals({ charges, orders }: Statement, day?: string) {
  const bills = charges.filter((r) => day === undefined || r.date === day);
  const records = orders.filter((r) => day === undefined || r.date === day);
  const group = (kind: OrderKind) => records.filter((r) => r.kind === kind);
  const self = group('self'),
    meal = group('meal'),
    payment = group('payment'),
    returned = group('returned');
  const net = sum(self) + sum(meal),
    original = net + sum(returned);
  const deposit = sum(payment.filter((p) => p.paymentType === 'deposit'));
  const credits = sum(bills.filter((c) => c.amount < 0));
  return { bills, self, meal, payment, returned, original, net, deposit, credits, total: sum(bills) + sum(self) };
}
export function byGroup(rows: Charge[]) {
  const groups = new Map<string, Charge[]>();
  for (const r of rows) {
    if (!groups.has(r.group)) groups.set(r.group, []);
    groups.get(r.group)!.push(r);
  }
  return Array.from(groups);
}
export function csv(data: Statement) {
  const rows: (number | string)[][] = [
    [
      '日期',
      '类别',
      '原序号',
      '时间',
      '科目或渠道',
      '项目',
      '商户或备注',
      '单价（元）',
      '数量',
      '原金额（元）',
      '计入金额（元）',
      '处理说明',
    ],
  ];
  const amt = (v: number) => (v / 100).toFixed(2);
  for (const c of data.charges)
    rows.push([
      c.date,
      '住院清单',
      c.no,
      '',
      c.group,
      c.name,
      c.date === data.partialDay ? '截至拍摄时' : '',
      amt(c.price),
      c.qty,
      amt(c.amount),
      amt(c.amount),
      c.amount < 0 ? '账面冲减' : '计入',
    ]);
  const notes = {
    self: '计入',
    meal: '日常三餐单列',
    payment: '付款单列，待出院核对',
    returned: '已退货，到账情况待核实',
  };
  for (const o of data.orders)
    rows.push([
      o.date || '日期待核实',
      labels[o.kind],
      o.kind === 'payment' ? data.orders.filter((r) => r.kind === 'payment').indexOf(o) + 1 : o.id.slice(1),
      o.time,
      o.channel,
      o.name,
      [o.merchant, o.note].filter(Boolean).join(' · '),
      '',
      '',
      amt(o.amount),
      amt(o.kind === 'self' ? o.amount : 0),
      o.kind === 'payment' && o.paymentType === 'deposit' ? '预缴单列' : notes[o.kind],
    ]);
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map(
            (v, index) =>
              '"' +
              (index >= 7 && index <= 10 && /^-\d+(?:\.\d+)?$/.test(String(v))
                ? String(v)
                : String(v).replace(/^\s*[=+@-]/, "'$&")
              ).replaceAll('"', '""') +
              '"',
          )
          .join(','),
      )
      .join('\r\n')
  );
}

export type Line = Order | Charge;
export type Category = OrderKind | 'hospital';
export function categoryOf(row: Line): Category {
  return 'kind' in row ? row.kind : 'hospital';
}
export function contribution(row: Line) {
  return 'kind' in row && row.kind !== 'self' ? 0 : row.amount;
}
export function toCents(value: string) {
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return cents <= 1_000_000_000 ? cents : null;
}

// 原清单的序号在每天内唯一。移动日期才分配新序号，删除不会改变其余行。
export function changeLine(data: Statement, previous?: Line, next?: Line): Statement {
  const sameOrder = previous && 'id' in previous ? previous : null;
  const sameCharge = previous && 'no' in previous ? previous : null;
  const orders = data.orders.filter((o) => o.id !== sameOrder?.id);
  const charges = data.charges.filter((c) => c.date !== sameCharge?.date || c.no !== sameCharge.no);
  if (next && 'id' in next) {
    const no = data.orders.reduce((n, o) => Math.max(n, Number(o.id.slice(1))), 0) + 1;
    orders.push({ ...next, id: sameOrder?.id ?? 's' + String(no).padStart(2, '0') });
    orders.sort((a, b) => a.date.localeCompare(b.date) || Number(a.id.slice(1)) - Number(b.id.slice(1)));
  }
  if (next && 'no' in next) {
    const no =
      sameCharge?.date === next.date
        ? sameCharge.no
        : charges.reduce((n, c) => (c.date === next.date ? Math.max(n, c.no) : n), 0) + 1;
    charges.push({ ...next, no });
    charges.sort((a, b) => a.date.localeCompare(b.date) || a.no - b.no);
  }
  return { ...data, orders, charges };
}
