import type { Metadata, Viewport } from 'next';
import { clientEnv } from '@/lib/env';
import { messages } from '@/messages/zh-CN';
import '@/styles/globals.css';

export const metadata: Metadata = {
  // 绝对 URL 一律由环境变量注入，禁止硬编码域名（ADR-0008）
  metadataBase: new URL(clientEnv.NEXT_PUBLIC_SITE_URL),
  title: {
    default: `${messages.brand.name} — ${messages.brand.tagline}`,
    template: `%s | ${messages.brand.name}`,
  },
  description: messages.home.heroSubtitle,
  applicationName: messages.brand.name,
  appleWebApp: { capable: true, title: '一新生活', statusBarStyle: 'default' },
  icons: { apple: '/pwa/apple.png', icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
  openGraph: {
    type: 'website',
    siteName: messages.brand.name,
    locale: 'zh_CN',
  },
  // 非生产环境全站 Disallow，防止预发布内容被搜索引擎收录
  robots:
    clientEnv.NEXT_PUBLIC_SITE_ENV === 'production'
      ? { index: true, follow: true }
      : { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fff7eb',
  colorScheme: 'light dark',
};

/**
 * 主题防闪烁。
 *
 * 必须在首帧之前同步执行，否则「系统深色 + 手动选浅色」的用户会先看到一帧深色。
 * 只处理手动选择：'system' 不写属性，交给 CSS 的 prefers-color-scheme。
 * storage key 必须与 ThemeToggle 的 THEME_STORAGE_KEY 一致。
 */
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('on-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t)}}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
