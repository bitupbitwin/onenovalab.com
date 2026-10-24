import Image from 'next/image';
import type { ReactNode } from 'react';
import { messages } from '@/messages/zh-CN';

const glyphs: Record<string, ReactNode> = {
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

export function PlaygroundImage({
  name,
  className = '',
}: {
  name: 'parents' | 'flower' | 'pid' | 'geography';
  className?: string;
}) {
  return (
    <Image
      src={'/images/home/' + name + '.svg'}
      alt=""
      width={name === 'pid' ? 480 : 300}
      height={250}
      unoptimized
      className={'on-home-art ' + className}
    />
  );
}

/** 示意窗口只作装饰，不含可交互控件或实际计算结果。 */
export function MortgagePreview() {
  const text = messages.playground.preview;
  return (
    <div className="on-home-window" aria-hidden="true">
      <div className="on-home-window-bar">
        <span className="on-home-dots">● ● ●</span>
        <span>{messages.catalog[0].displayName}</span>
        <span>{text.label}</span>
      </div>
      <div className="on-home-window-body">
        <strong>{text.title}</strong>
        <div className="on-home-preview-tabs">
          {text.tabs.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="on-home-preview-fields">
          {text.fields.map((f, i) => (
            <div key={f}>
              <small>{f}</small>
              <span>
                {text.values[i]} <span>↗</span>
              </span>
            </div>
          ))}
        </div>
        <p>{text.chart}</p>
        <svg
          className="on-home-loan-chart"
          viewBox="0 0 500 155"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 125H500M0 75H500M0 25H500"
            stroke="currentColor"
            opacity=".15"
            strokeDasharray="4 5"
          />
          <path
            d="M0 119C90 103 137 112 200 75S352 67 500 24V155H0Z"
            fill="currentColor"
            opacity=".07"
          />
          <path
            d="M0 119C90 103 137 112 200 75S352 67 500 24"
            stroke="currentColor"
            strokeWidth="3"
          />
          <path
            d="M0 35C117 39 203 74 300 79S410 103 500 116"
            stroke="currentColor"
            opacity=".4"
            strokeWidth="2"
            strokeDasharray="7 5"
          />
        </svg>
      </div>
    </div>
  );
}
