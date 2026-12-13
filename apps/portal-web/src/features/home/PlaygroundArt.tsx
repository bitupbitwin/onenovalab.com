import type { ReactNode } from 'react';

const glyphs: Record<string, ReactNode> = {
  person: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  compass: <><circle cx="12" cy="12" r="9.5"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/></>,
  plus: <path d="M5 12h14M12 5v14"/>,
  car: <path d="M3 11l3-6h12l3 6v8h-3v-2H6v2H3zM3 11h18M6 14h1m10 0h1" />,
  meal: <path d="M3 10h18a9 9 0 0 1-18 0ZM8 20h8M8 3v3m4-4v4m4-3v3" />,
  cards: <><rect x="6" y="7" width="15" height="13" rx="2"/><path d="M3 16V4h14m-7 8h7m-7 4h4"/></>,
  bookmark: <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z" />,
  write: <path d="M15 5l4 4M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19Z" />,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  corner: <path d="M6 18 18 6M6 6h12v12" />,
  search: (
    <>
      <circle cx="10" cy="10" r="6.5" />
      <path d="m15 15 6 6" />
    </>
  ),
  mobile: (
    <>
      <rect x="6" y="2" width="12" height="20" rx="3" />
      <path d="M10 18h4M10 5h4" />
    </>
  ),
  online: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M3 9h18" />
      <circle cx="12" cy="14.5" r="3.5" />
    </>
  ),
  desktop: (
    <>
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 22h8m-4-5v5m-5-11 3 3 7-7" />
    </>
  ),
  extension: (
    <path d="M4 4h6a3 3 0 1 1 6 0h4v6a3 3 0 1 0 0 6v4h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 1 0-6z" />
  ),
  learn: (
    <>
      <path d="M12 5v16M2 3c4-1 7 0 10 2 3-2 6-3 10-2v16c-4-1-7 0-10 2-3-2-6-3-10-2z" />
      <path d="M5 7l4 1M5 11l4 1m6-4 4-1m-4 5 4-1" />
    </>
  ),
  labs: (
    <>
      <path d="M8 2h8m-6 0v7L4 19c-1 2 0 3 2 3h12c2 0 3-1 2-3L14 9V2M7 16h10" />
      <circle cx="11" cy="13" r="1" />
    </>
  ),
  sparkle: <path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c-6 5-6 13 0 18 6-5 6-13 0-18" />
    </>
  ),
  chart: <path d="M3 3v18h18M6 16l4-6 4 3 6-9" />,
  heart: <path d="M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6z" />,
  download: <path d="M12 2v13m-5-5 5 5 5-5M3 17v5h18v-5" />,
  /* 人生场景用（ADR-0017） */
  video: (
    <>
      <rect x="2" y="5" width="15" height="14" rx="3" />
      <path d="m17 10 5-3v10l-5-3" />
    </>
  ),
  toolbox: (
    <>
      <rect x="3" y="8" width="18" height="12" rx="2" />
      <path d="M9 8V5h6v3M3 13h18M10 13v2h4v-2" />
    </>
  ),
  wallet: (
    <>
      <path d="M16 7V4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5" />
      <circle cx="16.5" cy="13.5" r="1.3" />
    </>
  ),
  home: (
    <>
      <path d="M3 11 12 3l9 8" />
      <path d="M5 9.5V20h14V9.5M10 20v-5h4v5" />
    </>
  ),
};

export function PlaygroundIcon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <svg
      className={'on-home-icon ' + className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {glyphs[name] ?? glyphs.sparkle}
    </svg>
  );
}
