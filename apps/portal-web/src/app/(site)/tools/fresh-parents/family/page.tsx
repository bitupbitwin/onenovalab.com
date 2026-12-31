import Link from 'next/link';
import { messages } from '@/messages/zh-CN';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { hasOwnerSession } from '@/features/owner/server-session';
import FamilyGate from '@/features/tools/fresh-parents/family/FamilyGate';
import '@/features/tools/fresh-parents/family/family.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: messages.account.menu.family,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function FamilyPage() {
  if (!(await hasOwnerSession()))
    redirect('/account/login?returnTo=' + messages.account.menu.familyHref);
  return (
    <div className="site-page family-planner">
      <div className="family-path">
        <Link href="/topics/family">← 学做爸妈</Link>
        <Link href="/tools/fresh-parents">迎接宝宝</Link>
        <Link href="/my">我的常用</Link>
      </div>
      <FamilyGate />
    </div>
  );
}
