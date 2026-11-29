import 'server-only';

import { cookies } from 'next/headers';
import { cache } from 'react';
import { apiFetch } from '@/lib/api/server';

export const hasOwnerSession = cache(async (): Promise<boolean> => {
  const name = 'onenova.owner.session';
  const cookie = (await cookies()).get(name);
  if (!cookie) return false;

  try {
    const session = await apiFetch<{ configured: boolean; authenticated: boolean }>('/v1/me/session', {
      headers: { Cookie: `${name}=${encodeURIComponent(cookie.value)}` },
      redirect: 'error',
      revalidate: 0,
      signal: AbortSignal.timeout(2500),
    });
    return session.configured === true && session.authenticated === true;
  } catch {
    return false;
  }
});
