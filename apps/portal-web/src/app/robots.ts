import type { MetadataRoute } from 'next';
import { clientEnv } from '@/lib/env';

/**
 * 非生产环境全站禁止索引。
 * NEXT_PUBLIC_SITE_ENV 为 production 时自动放开。
 */
export default function robots(): MetadataRoute.Robots {
  const isProduction = clientEnv.NEXT_PUBLIC_SITE_ENV === 'production';

  if (!isProduction) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }

  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/internal', '/api', '/questions', '/people'] }],
    sitemap: `${clientEnv.NEXT_PUBLIC_SITE_URL}/sitemap.xml`,
  };
}
