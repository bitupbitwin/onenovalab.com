import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { headers } from 'next/headers';
import type { PetStep } from './actions';

const QUOTA_URL = 'http://api:8080/api/v1/ai/quota/pet-image';

export function hasQuotaConfiguration(): boolean {
  return (process.env.AI_QUOTA_INTERNAL_TOKEN?.length ?? 0) >= 32;
}

export async function reservePetQuota(step: PetStep): Promise<{ allowed: boolean; remainingStep: number } | null> {
  const token = process.env.AI_QUOTA_INTERNAL_TOKEN;
  if (!token || token.length < 32) return null;

  // Nginx 将 X-Real-IP 覆盖为 $remote_addr；缺少可信地址时拒绝生成。
  const ip = (await headers()).get('x-real-ip');
  if (!ip || !isIP(ip)) return null;
  const fingerprint = createHmac('sha256', token).update(ip).digest('hex');

  try {
    const response = await fetch(QUOTA_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ step, fingerprint }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null || !('allowed' in body) || !('remainingStep' in body) ||
        typeof body.allowed !== 'boolean' || !Number.isInteger(body.remainingStep) ||
        typeof body.remainingStep !== 'number' || body.remainingStep < 0 || body.remainingStep > 3) return null;
    return { allowed: body.allowed, remainingStep: body.remainingStep };
  } catch {
    return null;
  }
}
