import { CommunityPage } from '@/features/community/Journal';
import { messages } from '@/messages/zh-CN';

export const metadata = { title: messages.nav.community, robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <CommunityPage query={typeof q === 'string' ? q.slice(0, 100).trim() : ''} />;
}
