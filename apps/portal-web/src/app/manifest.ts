import type { MetadataRoute } from 'next';
import { messages } from '@/messages/zh-CN';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: '一新生活 · OneNova Lab', short_name: '一新生活',
    description: messages.brand.tagline, lang: 'zh-CN',
    start_url: '/', scope: '/', display: 'standalone',
    theme_color: '#fff7eb', background_color: '#fffdf9',
    icons: [
      { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/pwa/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: '记一笔生活', url: '/my#write' },
      { name: '待产包清单', url: '/tools/fresh-parents#bag' },
      { name: '一周菜单', url: '/tools/mealie' },
    ],
  };
}
