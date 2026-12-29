import type { Charge, Order, Statement } from './ledger';
import type { StatementUpdate } from './vault';

const same = (a: Charge | Order, b: Charge | Order) =>
  Object.entries({ ...a, ...b }).every(([key]) => Reflect.get(a, key) === Reflect.get(b, key));

function completeDay(current: Charge[], previous: Charge[], updated: Charge[]) {
  if (updated.every((u) => current.some((c) => same(c, u)))) return current;
  // 完整清单可能在开头插入新科目。按项目和单价对应旧行，每行只配对一次。
  const originals = [...previous];
  const remaining = [...current];
  const result: Charge[] = [];
  for (const row of updated) {
    const index = originals.findIndex(
      (old) => old.group === row.group && old.name === row.name && old.price === row.price,
    );
    const old = index < 0 ? undefined : originals.splice(index, 1)[0];
    if (old) {
      const i = remaining.findIndex((c) => c.no === old.no);
      if (i < 0) continue; // 已手工删除
      const local = remaining.splice(i, 1)[0]!;
      result.push(same(local, old) ? row : { ...local, no: row.no });
    } else {
      const i = remaining.findIndex(
        (c) => !previous.some((p) => p.no === c.no) && c.name === row.name && c.amount === row.amount,
      );
      result.push(i < 0 ? row : { ...remaining.splice(i, 1)[0]!, no: row.no });
    }
  }
  let no = Math.max(0, ...updated.map((r) => r.no), ...remaining.map((r) => r.no));
  for (const line of remaining) result.push(result.some((r) => r.no === line.no) ? { ...line, no: ++no } : line);
  return result;
}

export function reconcile(current: Statement, update?: StatementUpdate): Statement {
  if (!update || (current.edition ?? 0) >= (update.after.edition ?? 0)) return current;
  const { before, after } = update;
  if (!current.charges.length && !current.orders.length) return after;
  // 无关家庭的备份不能拼接到本账本。
  const related =
    before.charges.some((b) => current.charges.some((c) => same(c, b))) ||
    before.orders.some((b) => current.orders.some((o) => same(o, b)));
  if (!related) return current;
  let charges = [...current.charges];
  for (const date of new Set(after.charges.map((r) => r.date))) {
    const previous = before.charges.filter((r) => r.date === date);
    const updated = after.charges.filter((r) => r.date === date);
    if (previous.length === updated.length && updated.every((u, i) => same(u, previous[i]!))) continue;
    const local = charges.filter((r) => r.date === date);
    charges = [...charges.filter((r) => r.date !== date), ...completeDay(local, previous, updated)];
  }
  charges.sort((a, b) => a.date.localeCompare(b.date) || a.no - b.no);
  const orders = [...current.orders];
  for (const order of after.orders) {
    const prev = before.orders.find((r) => r.id === order.id);
    const i = orders.findIndex((r) => r.id === order.id);
    if (prev) {
      if (i >= 0 && same(orders[i]!, prev)) orders[i] = order;
      continue;
    }
    if (
      orders.some(
        (o) =>
          o.kind === order.kind &&
          o.amount === order.amount &&
          (o.name === order.name || (o.kind === 'payment' && !order.date)),
      )
    )
      continue;
    const id = i < 0 ? order.id : 's' + (Math.max(...orders.map((o) => Number(o.id.slice(1)))) + 1);
    orders.push({ ...order, id });
  }
  return {
    ...current,
    charges,
    orders,
    edition: after.edition,
    partialDay: current.partialDay === before.partialDay ? after.partialDay : current.partialDay,
    note: current.note === before.note ? after.note : current.note,
  };
}
