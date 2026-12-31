import { notFound } from 'next/navigation';
import { topicById, topics, topicHref } from '@/features/space/catalog';
import { TopicPage } from '@/features/space/TopicPage';

export const dynamicParams = false;

export function generateStaticParams() {
  return topics.map(t => ({ topic: t.code }));
}

type Props = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Props) {
  const t = topicById((await params).topic);
  if (!t) notFound();
  return { title: t.name, description: t.subtitle, alternates: { canonical: topicHref(t.code) } };
}

export default async function Page({ params }: Props) {
  const t = topicById((await params).topic);
  if (!t) notFound();
  return <div className="site-page"><TopicPage code={t.code} /></div>;
}
