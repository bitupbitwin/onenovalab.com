import { redirect } from 'next/navigation';
import { newbornHref } from '@/features/community/bookmarks';
import { CommunityPage } from '@/features/community/Journal';
import { messages } from '@/messages/zh-CN';

export const metadata = { title: messages.nav.community, robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const params = await searchParams;
  if (params.story === 'newborn') redirect(newbornHref);
  return <CommunityPage params={params} />;
}
