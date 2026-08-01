'use client';

import { useEffect, useState } from 'react';
import { messages } from '@/messages/zh-CN';

/**
 * 主题切换 —— 三态：跟随系统 / 浅色 / 深色。
 *
 * 深浅主题都是一等公民，默认跟随系统；手动选择后写 localStorage 并覆盖系统偏好。
 * 首帧防闪烁由 layout.tsx 的内联脚本负责，两处必须用同一个 storage key。
 *
 * 这是全站唯一的客户端组件，压缩后约 1 KB —— 首页 JS 预算 40 KB（设计规范 §10.1）。
 */

export const THEME_STORAGE_KEY = 'on-theme';

const OPTIONS = [
  { value: 'system', label: messages.theme.system },
  { value: 'light', label: messages.theme.light },
  { value: 'dark', label: messages.theme.dark },
] as const;

type ThemeChoice = (typeof OPTIONS)[number]['value'];

function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', choice);
  }
}

export function ThemeToggle() {
  // 服务端与首帧统一渲染 'system'，挂载后再读 localStorage，避免 hydration 不一致
  const [choice, setChoice] = useState<ThemeChoice>('system');

  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      setChoice(stored);
    }
  }, []);

  function select(next: ThemeChoice) {
    setChoice(next);
    applyTheme(next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
  }

  return (
    <div
      role="radiogroup"
      aria-label={messages.theme.label}
      className="border-line-strong inline-flex items-center gap-0.5 rounded-[var(--radius-full)] border p-0.5"
    >
      {OPTIONS.map((option) => {
        const active = choice === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={option.label}
            title={option.label}
            onClick={() => select(option.value)}
            className={[
              'grid size-7 place-content-center rounded-[var(--radius-full)] transition-colors',
              active ? 'bg-subtle text-fg' : 'text-muted hover:text-fg',
            ].join(' ')}
          >
            <ThemeIcon value={option.value} />
          </button>
        );
      })}
    </div>
  );
}

function ThemeIcon({ value }: { value: ThemeChoice }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };

  if (value === 'light') {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1v1.6M8 13.4V15M15 8h-1.6M2.6 8H1M12.9 3.1l-1.1 1.1M4.2 11.8l-1.1 1.1M12.9 12.9l-1.1-1.1M4.2 4.2L3.1 3.1" />
      </svg>
    );
  }

  if (value === 'dark') {
    return (
      <svg {...common}>
        <path d="M13.5 9.6A5.8 5.8 0 1 1 6.4 2.5a4.6 4.6 0 0 0 7.1 7.1Z" />
      </svg>
    );
  }

  // 跟随系统：半明半暗的圆
  return (
    <svg {...common}>
      <circle cx="8" cy="8" r="5.6" />
      <path d="M8 2.4a5.6 5.6 0 0 1 0 11.2Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
