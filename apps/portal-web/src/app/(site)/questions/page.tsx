import { QuestionsPage } from '@/features/community/Journal';

export const metadata = { title: '互助问答', robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  return <QuestionsPage params={await searchParams} />;
}
