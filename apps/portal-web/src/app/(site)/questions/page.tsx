import { CommunityPage } from '@/features/community/Journal';
import { messages } from '@/messages/zh-CN';

export const metadata = { title: messages.nav.questions, robots: { index: false } };

export default function Page() {
  return <CommunityPage questions />;
}
