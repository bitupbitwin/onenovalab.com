import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: { default: '管理后台', template: '%s | 管理后台' },
  robots: { index: false, follow: false, nocache: true },
};

// 后台永不静态化：内容随权限与数据实时变化
export const dynamic = 'force-dynamic';

const NAV = [
  { href: '/admin', label: '仪表盘' },
  { href: '/admin/products', label: '产品' },
  { href: '/admin/content', label: '内容' },
  { href: '/admin/feedback', label: '反馈' },
  { href: '/admin/settings', label: '设置' },
] as const;

/**
 * 管理后台外壳。
 *
 * 路由守卫在 src/middleware.ts —— 但那只是第一道门。
 * 每个后台 API 调用仍必须在服务端校验 Policies.Admin，
 * 中间件只检查 Cookie 是否存在，不代表会话有效或具备管理员角色。
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <aside
        className="hidden w-56 shrink-0 border-r p-4 md:block"
        style={{ borderColor: 'var(--on-color-border)' }}
      >
        <Link href="/admin" className="text-sm font-semibold tracking-tight">
          OneNova Lab 后台
        </Link>
        <nav className="mt-6" aria-label="后台导航">
          <ul className="space-y-1 text-sm">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="block rounded-[var(--radius-sm)] px-2 py-1.5 transition-colors hover:opacity-70"
                  style={{ color: 'var(--on-color-text-muted)' }}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
