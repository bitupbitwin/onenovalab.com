/**
 * 站长接口的浏览器端调用（ADR-0019）。全部走同源 /api/v1/me，Cookie 由浏览器自动带上。
 * 非 GET 请求必须带 X-OneNova-Owner: 1（服务端的 CSRF 门槛）。
 */
const BASE = '/api/v1/me';

export type ProgressData = Record<string, string>;
export type ServerProgress = { data: ProgressData; version: number; modifiedAt: string };

export class OwnerApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly current?: ServerProgress,
  ) {
    super(code);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.method && init.method !== 'GET' ? { 'X-OneNova-Owner': '1' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new OwnerApiError(0, 'network');
  }
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    current?: ServerProgress;
  };
  if (!response.ok) {
    const code = body.error ?? (response.status === 429 ? 'rate_limited' : 'http_' + response.status);
    throw new OwnerApiError(response.status, code, body.current);
  }
  return body as T;
}

export function getSession(): Promise<{ configured: boolean; authenticated: boolean }> {
  return call('/session');
}

export function login(password: string): Promise<{ authenticated: boolean }> {
  return call('/login', { method: 'POST', body: JSON.stringify({ password }) });
}

export function logout(): Promise<void> {
  return call('/logout', { method: 'POST', body: '{}' });
}

/** 服务器上还没有这个模块的进度时返回 null */
export async function getProgress(slug: string): Promise<ServerProgress | null> {
  try {
    return await call<ServerProgress>('/progress/' + slug);
  } catch (error) {
    if (error instanceof OwnerApiError && error.status === 404) return null;
    throw error;
  }
}

/** keepalive：页面关闭时也尽量送达（浏览器限 64 KB，超出时调用方改用普通请求） */
export function putProgress(
  slug: string,
  data: ProgressData,
  modifiedAt: string,
  keepalive = false,
): Promise<ServerProgress> {
  return call('/progress/' + slug, {
    method: 'PUT',
    body: JSON.stringify({ data, modifiedAt }),
    keepalive,
  });
}

export function readFamily() {
  return call<{ version: number; data: unknown; handbook?: unknown }>('/family');
}

export function saveFamily(data: unknown, version: number) {
  return call<{ version: number }>('/family', {
    method: 'PUT',
    body: JSON.stringify({ data, version }),
  });
}
