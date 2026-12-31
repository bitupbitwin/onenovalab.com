import { clientEnv } from '@/lib/env';

export function demoAllowed(flag: string | undefined, siteEnvironment: string): boolean {
  return flag === 'true' && siteEnvironment !== 'production';
}

export const isCommunityDemoEnabled = demoAllowed(
  clientEnv.NEXT_PUBLIC_COMMUNITY_DEMO,
  clientEnv.NEXT_PUBLIC_SITE_ENV,
);
