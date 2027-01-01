import { notFound } from 'next/navigation';
import { personas, personaById } from '@/features/community/rehearsal';
import { PersonaProfile } from '@/features/community/PersonaProfile';
import { DemoSwitch } from '@/features/demo/DemoSwitch';
import { CommunityTabs } from '@/features/community/Journal';
import { isCommunityDemoEnabled } from '@/features/demo/config';

export const dynamicParams = false;
export function generateStaticParams() {
  return isCommunityDemoEnabled ? personas.map(persona => ({ persona: persona.id })) : [];
}
type Props = { params: Promise<{ persona: string }> };
export async function generateMetadata({ params }: Props) {
  const persona = isCommunityDemoEnabled ? personaById((await params).persona) : undefined;
  if (!persona) notFound();
  return { title: `${persona.nickname}（虚拟人物）`, description: persona.bio, robots: { index: false, follow: false } };
}
export default async function Page({ params }: Props) {
  const persona = isCommunityDemoEnabled ? personaById((await params).persona) : undefined;
  if (!persona) notFound();
  return <div className="site-page community-page"><DemoSwitch /><CommunityTabs current="stories" /><PersonaProfile persona={persona} /></div>;
}
