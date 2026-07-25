import { NextResponse, type NextRequest } from 'next/server';

/**
 * 中间件。
 *
 * MVP 采用单域名路径路由（ADR-0001），因此这里**不做 Host 路由**，
 * 只负责 /admin 的会话守卫。
 *
 * 注意：这是第一道门，不是唯一一道。中间件只检查会话 Cookie 是否存在，
 * 真正的身份与权限校验必须在 API 侧完成 —— Cookie 存在不代表有效，
 * 更不代表是管理员。
 */

const ADMIN_PREFIX = '/admin';
const LOGIN_PATH = '/account/login';
const SESSION_COOKIE = 'on_at';

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!pathname.startsWith(ADMIN_PREFIX)) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.has(SESSION_COOKIE);
  if (hasSession) {
    return NextResponse.next();
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = LOGIN_PATH;
  loginUrl.search = '';
  // 登录后回跳。只保留站内路径，避免开放重定向。
  loginUrl.searchParams.set('returnTo', pathname + search);

  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    /*
     * 匹配 /admin 下全部路径。
     * 显式排除静态资源，避免中间件在每个 chunk 请求上空转。
     */
    '/admin/:path*',
  ],
};
