'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PlaygroundIcon } from '@/features/home/PlaygroundArt';
import { messages } from '@/messages/zh-CN';
import { useOwner } from './OwnerSession';
import { logout, OwnerApiError } from './api';

const text = messages.account.menu;

/**
 * 页头右上角：未登录显示「登录」，站长登录后显示头像，悬停或点击展开菜单（ADR-0019）。
 *
 * 公开页面可以静态生成，页头在浏览器里问一次 /api/v1/me/session。
 * 悬停只是便利，点击同样能开合，触屏与键盘都可用；Esc、点外部、跳转后收起。
 */
export function OwnerMenu({ loginLabel }: { loginLabel: string }) {
  const owner = useOwner();
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      root.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!owner) {
    return (
      <Link href="/account/login" className="on-site-login">
        {loginLabel}
        <PlaygroundIcon name="corner" />
      </Link>
    );
  }

  async function signOut() {
    setLogoutError(false);
    try {
      await logout();
    } catch (error) {
      if (!(error instanceof OwnerApiError) || error.status !== 401) {
        setLogoutError(true);
        return;
      }
    }
    // 重新请求页面，清除客户端路由缓存中的站长内容。
    window.location.reload();
  }

  // 鼠标移到菜单上时不收起；离开后稍等一下，免得斜着移过去时菜单闪没
  const hoverOpen = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hoverClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 180);
  };

  return (
    <div ref={root} className="on-owner-menu" onMouseEnter={hoverOpen} onMouseLeave={hoverClose}>
      <button
        type="button"
        className="on-owner-avatar"
        aria-label={text.label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {text.avatar}
      </button>
      {open && (
        <div className="on-owner-panel" role="menu" aria-label={text.label}>
          <div className="on-owner-head">
            <p>
              <strong>{text.name}</strong>
              <span>{text.badge}</span>
            </p>
            <small>{text.note}</small>
          </div>
          <Link role="menuitem" href="/learn">
            {text.learn}
            <PlaygroundIcon name="learn" />
          </Link>
          <Link role="menuitem" href="/life">
            {text.life}
            <PlaygroundIcon name="home" />
          </Link>
          <Link role="menuitem" href="/resume" prefetch={false}>
            {messages.resume.title}
            <PlaygroundIcon name="learn" />
          </Link>
          <Link role="menuitem" href={text.familyHref} prefetch={false}>
            {text.family}
            <PlaygroundIcon name="home" />
          </Link>
          <Link role="menuitem" href="/tools/stock-pilot">
            {text.stock}
            <PlaygroundIcon name="chart" />
          </Link>
          <button type="button" role="menuitem" onClick={signOut} className="on-owner-logout">
            {messages.account.logout}
            <PlaygroundIcon name="arrow" />
          </button>
          {logoutError && <small role="alert">{messages.account.logoutFailed}</small>}
        </div>
      )}
    </div>
  );
}
