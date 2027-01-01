import { clientEnv } from '@/lib/env';
import { demoAllowed } from './policy';

export { demoAllowed };

export const isCommunityDemoEnabled = demoAllowed(
  clientEnv.NEXT_PUBLIC_COMMUNITY_DEMO,
  process.env.NEXT_PUBLIC_SITE_ENV,
);
