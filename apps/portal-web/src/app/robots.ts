import type { MetadataRoute } from 'next';
import { clientEnv } from '@/lib/env';

/**
 * 备案完成前全站禁止索引（ADR-0008）。
 * 备案通过后 NEXT_PUBLIC_SITE_ENV 改为 production，规则自动放开。
 */
export default function robots(): MetadataRoute.Robots {
  const isProduction = clientEnv.NEXT_PUBLIC_SITE_ENV === 'production';

  if (!isProduction) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }

  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/internal', '/api'] }],
    sitemap: `${clientEnv.NEXT_PUBLIC_SITE_URL}/sitemap.xml`,
  };
}
