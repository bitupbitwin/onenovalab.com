'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * 移动端导航菜单。
 *
 * 仍是原生 details（ADR-0016），没有 JavaScript 时照样能开合；这里只补上原生
 * details 缺的关闭时机：点菜单外任意处、按 Esc、点菜单里的链接、页面跳转后。
 * 原生 details 只认 summary 的点击，站内跳转又不会重建页头，不补的话菜单会一直挂着。
 */
export function MobileMenu({
  label,
  items,
}: {
  label: string;
  items: readonly { href: string; label: string }[];
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  // 站内跳转后收起（也覆盖浏览器前进后退）
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const close = () => {
      if (ref.current) ref.current.open = false;
    };
    // pointerdown 比 click 早：点到页面上的按钮时，菜单先收起，按钮照常响应
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !ref.current?.open) return;
      close();
      ref.current.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <details ref={ref} className="on-site-mobile-menu">
      <summary aria-label={label}>
        <span aria-hidden="true">☰</span>
      </summary>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            {/* 点当前页的链接不会触发跳转，单独收起 */}
            <Link
              href={item.href}
              onClick={() => {
                if (ref.current) ref.current.open = false;
              }}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
