import { topics, topicHref, parentsPath } from '@/features/space/catalog';
import type { MetadataRoute } from 'next';
import { clientEnv } from '@/lib/env';

const STATIC_ROUTES = ['', '/topics', ...topics.map(t => topicHref(t.code)), parentsPath, '/products', '/life', '/downloads', '/learn', '/labs', '/about', '/contact'];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = clientEnv.NEXT_PUBLIC_SITE_URL;
  const now = new Date();

  // 产品与文章的动态条目在 M3 接入 API 后补充
  return STATIC_ROUTES.map((route) => ({
    url: `${base}${route}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1 : 0.7,
  }));
}
