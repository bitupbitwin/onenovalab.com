import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { getServerEnv } from '@/lib/env';

/**
 * ISR 失效回调。由 API 在后台保存内容后调用，走容器网络
 * （http://portal-web:3000/internal/revalidate），Nginx 对外 deny。
 *
 * 这是低配服务器能扛住公开流量的关键：90% 的页面走静态产物，
 * 只在内容真正变更时失效，而不是靠短 TTL 反复回源。
 */
export const dynamic = 'force-dynamic';

function isValidSecret(expected: string | undefined, actual: string | null): boolean {
  if (!expected || !actual) return false;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export async function POST(request: Request) {
  const secret = getServerEnv().REVALIDATE_SECRET;

  // 未配置密钥时直接拒绝，避免出现无鉴权的失效接口
  if (!isValidSecret(secret, request.headers.get('x-revalidate-secret'))) {
    return Response.json({ code: 'UNAUTHORIZED' }, { status: 401 });
  }

  let tags: unknown;
  try {
    ({ tags } = (await request.json()) as { tags?: unknown });
  } catch {
    return Response.json({ code: 'VALIDATION_FAILED' }, { status: 400 });
  }

  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    return Response.json({ code: 'VALIDATION_FAILED' }, { status: 400 });
  }

  for (const tag of tags as string[]) {
    revalidateTag(tag);
  }

  return Response.json({ revalidated: tags.length });
}
