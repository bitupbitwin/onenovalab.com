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
const heading = text.refine((s) => !!s.trim());
const body = z
  .string()
  .max(5000)
  .refine((s) => !!s.trim());
const checkKey = z
  .string()
  .max(100)
  .refine((s) => !!s.trim());
const section = z.object({
  title: heading,
  meta: text,
  tone: z.literal('attention').optional(),
  checklist: z.boolean().optional(),
  rows: z.array(z.union([z.tuple([heading, body]), z.tuple([heading, body, checkKey])])),
});
export const handbookSchema = z
  .object({
    pages: z.array(
      z.object({
        title: heading,
        label: heading,
        intro: text,
        sections: z.array(section),
      }),
    ),
    emergency: section,
  })
  .refine(({ pages, emergency }) => {
    if (emergency.checklist) return false;
    const keys = new Set<string>();
    for (const s of [emergency, ...pages.flatMap((p) => p.sections)]) {
      for (const [, , key] of s.rows) {
        if (!!key !== !!s.checklist || (key && keys.has(key))) return false;
        if (key) keys.add(key);
      }
    }
    return true;
  });
export type Handbook = z.infer<typeof handbookSchema>;

const backup = z.object({
  format: z.literal(1),
  plan: schema.refine((p) => p.family.nick.trim() && date.safeParse(p.family.birth).success),
  statement: statementSchema,
  handbook: handbookSchema.optional(),
});

export type Backup = z.infer<typeof backup>;

export function validateFamily(data: unknown): Backup {
  const value = backup.parse(data);
  if (new TextEncoder().encode(JSON.stringify(value)).length > 256 * 1024) throw new RangeError();
  return value;
}
