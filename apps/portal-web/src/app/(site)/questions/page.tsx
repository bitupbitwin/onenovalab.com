import { CommunityPage } from '@/features/community/Journal';
import { messages } from '@/messages/zh-CN';

export const metadata = { title: messages.nav.questions, robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  return <CommunityPage questions params={await searchParams} />;
}
