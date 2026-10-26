// Adapted from spliit-app/spliit 1.30.0 src/lib/shares.ts and balances.ts (MIT).
// Prisma and server persistence removed. Amounts remain integer minor units.
import { z } from "zod";
const participantSchema = z.object({ id: z.string().min(1).max(80), name: z.string().trim().min(1).max(40) });
const expenseSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  amount: z.number().int().positive().max(1000000000),
  paidBy: z.string().min(1),
  splitMode: z.enum(["EVENLY", "BY_SHARES"]),
  paidFor: z
    .array(z.object({ participantId: z.string().min(1), shares: z.number().int().positive().max(10000) }))
    .min(1)
    .max(30),
});
export type Expense = z.infer<typeof expenseSchema>;
export const splitDocumentSchema = z
  .object({
    format: z.literal("onenova-spliit"),
    version: z.literal(1),
    name: z.string().max(80),
    participants: z.array(participantSchema).min(2).max(30),
    expenses: z.array(expenseSchema).max(10000),
  })
  .superRefine((doc, ctx) => {
    const ids = new Set(doc.participants.map((p) => p.id));
    if (ids.size !== doc.participants.length || new Set(doc.expenses.map((e) => e.id)).size !== doc.expenses.length)
      ctx.addIssue({ code: "custom", message: "编号重复。" });
    for (const e of doc.expenses)
      if (
        !ids.has(e.paidBy) ||
        e.paidFor.some((p) => !ids.has(p.participantId)) ||
        new Set(e.paidFor.map((p) => p.participantId)).size !== e.paidFor.length
      )
        ctx.addIssue({ code: "custom", message: "账目参与人不存在或重复。" });
  });
export type SplitDocument = z.infer<typeof splitDocumentSchema>;
export const initialSplitDocument: SplitDocument = {
  format: "onenova-spliit",
  version: 1,
  name: "一起分账",
  participants: [
    { id: "p1", name: "我" },
    { id: "p2", name: "同伴" },
  ],
  expenses: [],
};
function hashString(value: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
export function getExpenseShares(expense: Expense): Map<string, number> {
  const people = [...expense.paidFor].sort((a, b) => (a.participantId < b.participantId ? -1 : 1));
  const weights = people.map((p) => (expense.splitMode === "EVENLY" ? 1 : p.shares));
  const total = weights.reduce((a, b) => a + b, 0),
    offset = hashString(expense.id) % people.length;
  const amounts = weights.map((w) => Math.floor((expense.amount * w) / total));
  const remaining = expense.amount - amounts.reduce((a, b) => a + b, 0);
  const remainders = weights.map((w, index) => ({ index, remainder: expense.amount * w - amounts[index]! * total }));
  remainders.sort(
    (a, b) =>
      b.remainder - a.remainder ||
      ((a.index - offset + people.length) % people.length) - ((b.index - offset + people.length) % people.length),
  );
  for (let i = 0; i < remaining; i++) {
    const index = remainders[i]!.index;
    amounts[index] = amounts[index]! + 1;
  }
  return new Map(people.map((p, i) => [p.participantId, amounts[i]!]));
}
export function getBalances(doc: SplitDocument): Record<string, number> {
  const balances: Record<string, number> = Object.fromEntries(doc.participants.map((p) => [p.id, 0]));
  for (const expense of doc.expenses) {
    balances[expense.paidBy] = (balances[expense.paidBy] ?? 0) + expense.amount;
    for (const [id, share] of getExpenseShares(expense)) balances[id] = (balances[id] ?? 0) - share;
  }
  return balances;
}
export function getSuggestedReimbursements(balances: Record<string, number>) {
  const pending = Object.entries(balances)
    .map(([participantId, total]) => ({ participantId, total }))
    .filter((b) => b.total !== 0);
  pending.sort((a, b) =>
    a.total > 0 && b.total < 0 ? -1 : b.total > 0 && a.total < 0 ? 1 : a.participantId < b.participantId ? -1 : 1,
  );
  const result: { from: string; to: string; amount: number }[] = [];
  while (pending.length > 1) {
    const first = pending[0]!,
      last = pending[pending.length - 1]!,
      sum = first.total + last.total;
    if (first.total > -last.total) {
      result.push({ from: last.participantId, to: first.participantId, amount: -last.total });
      first.total = sum;
      pending.pop();
    } else {
      result.push({ from: last.participantId, to: first.participantId, amount: first.total });
      last.total = sum;
      pending.shift();
    }
  }
  return result.filter((r) => r.amount > 0);
}
export function yuanToCents(value: string) {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value)) throw new Error("金额应为正数，最多两位小数。");
  const [whole, decimal = ""] = value.split("."),
    amount = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
  if (amount <= 0 || amount > 1000000000) throw new Error("金额应在 0.01 元到 1000 万元之间。");
  return amount;
}
export const money = (cents: number) => (cents / 100).toFixed(2);
