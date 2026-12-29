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
export const updateSchema = z.object({ before: statementSchema, after: statementSchema });
export type StatementUpdate = z.infer<typeof updateSchema>;
const backup = z.object({
  format: z.literal(1),
  plan: schema.refine((p) => p.family.nick.trim() && date.safeParse(p.family.birth).success),
  statement: statementSchema,
});

export type Backup = z.infer<typeof backup>;
export type VaultKey = { key: CryptoKey; salt: Uint8Array<ArrayBuffer> };
const utf8 = new TextEncoder();
const context = utf8.encode('OneNovaLab/family/v1');
const limit = 256 * 1024;

export function parseBackup(content: string): Backup {
  const value = backup.parse(JSON.parse(content));
  if (utf8.encode(JSON.stringify(value)).length + 45 > limit) throw new RangeError();
  return value;
}

// 版本 1 的参数随格式固定。口令只在本机使用，密钥不可导出。
export async function derive(secret: string, salt = crypto.getRandomValues(new Uint8Array(16))): Promise<VaultKey> {
  const material = await crypto.subtle.importKey('raw', utf8.encode(secret), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt };
}

export async function seal(data: Backup, { key, salt }: VaultKey) {
  const content = utf8.encode(JSON.stringify(backup.parse(data)));
  if (content.length + 45 > limit) throw new RangeError();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context }, key, content);
  const bytes = new Uint8Array(29 + cipher.byteLength);
  bytes[0] = 1;
  bytes.set(salt, 1);
  bytes.set(iv, 17);
  bytes.set(new Uint8Array(cipher), 29);
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}

export async function unlock(box: string, secret: string) {
  const bytes = Uint8Array.from(atob(box), (c) => c.charCodeAt(0));
  if (bytes.length <= 45 || bytes.length > limit || bytes[0] !== 1) throw new Error('invalid_box');
  const vault = await derive(secret, bytes.slice(1, 17));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(17, 29), additionalData: context },
    vault.key,
    bytes.slice(29),
  );
  return { vault, data: parseBackup(new TextDecoder().decode(plain)) };
}
