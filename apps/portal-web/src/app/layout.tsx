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
  openGraph: {
    type: 'website',
    siteName: messages.brand.name,
    locale: 'zh_CN',
  },
  // 备案完成前全站 Disallow，防止被搜索引擎收录（ADR-0008）
  robots:
    clientEnv.NEXT_PUBLIC_SITE_ENV === 'production'
      ? { index: true, follow: true }
      : { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
