import { z } from 'zod';
import { schema } from './model';

const date = z.string().date();
const text = z.string().max(500);
const cents = z.number().int().min(0).max(1_000_000_000);
const charge = z.object({
  date,
  group: text,
  no: z.number().int().positive(),
  name: text,
  price: cents,
  qty: text,
  amount: z.number().int().min(-1_000_000_000).max(1_000_000_000),
});
const order = z
  .object({
    id: z.string().regex(/^s\d+$/),
    date: date.or(z.literal('')),
    paymentType: z.enum(['deposit', 'supplement', 'other']).optional(),
    time: text,
    channel: text,
    kind: z.enum(['self', 'meal', 'returned', 'payment']),
    amount: cents,
    name: text,
    merchant: text,
    note: text.optional(),
  })
  .refine((o) => o.kind === 'payment' || !!o.date);
export const statementSchema = z
  .object({
    edition: z.number().int().positive().optional(),
    charges: z.array(charge),
    orders: z.array(order),
    partialDay: date.optional(),
    note: text.optional(),
  })
  .refine(
    (s) =>
      new Set(s.orders.map((o) => o.id)).size === s.orders.length &&
      new Set(s.charges.map((c) => c.date + '#' + c.no)).size === s.charges.length,
  );
const backup = z.object({
  format: z.literal(1),
  plan: schema.refine((p) => p.family.nick.trim() && date.safeParse(p.family.birth).success),
  statement: statementSchema,
});

export type Backup = z.infer<typeof backup>;

const section = z.object({
  title: text,
  meta: text,
  tone: z.literal('attention').optional(),
  checklist: z.boolean().optional(),
  rows: z.array(z.union([z.tuple([text, text]), z.tuple([text, text, text])])).nonempty(),
});
export const handbookSchema = z.object({
  pages: z
    .array(
      z.object({
        title: text,
        label: text,
        intro: text,
        sections: z.array(section).nonempty(),
      }),
    )
    .nonempty(),
  emergency: section,
});
export type Handbook = z.infer<typeof handbookSchema>;

export function validateFamily(data: unknown): Backup {
  const value = backup.parse(data);
  if (new TextEncoder().encode(JSON.stringify(value)).length > 256 * 1024) throw new RangeError();
  return value;
}
