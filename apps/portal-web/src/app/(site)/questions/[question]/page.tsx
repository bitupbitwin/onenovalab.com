import { notFound } from 'next/navigation';
import { publicQuestions, questionById } from '@/features/community/content';
import { QuestionDetail } from '@/features/community/QuestionDetail';
import { DemoSwitch } from '@/features/demo/DemoSwitch';
import { CommunityTabs } from '@/features/community/Journal';
import { isCommunityDemoEnabled } from '@/features/demo/config';

export function generateStaticParams() {
  return publicQuestions().map(question => ({ question: question.id }));
}
type Props = { params: Promise<{ question: string }> };
export async function generateMetadata({ params }: Props) {
  const id = (await params).question;
  const question = questionById(id);
  if (!question && !isCommunityDemoEnabled) notFound();
  return question
    ? { title: question.title, description: question.details[0], robots: { index: false, follow: false } }
    : { title: '本机演示问题', robots: { index: false, follow: false } };
}
export default async function Page({ params }: Props) {
  const id = (await params).question;
  const question = questionById(id);
  if (!question && !isCommunityDemoEnabled) notFound();
  return <div className="site-page community-page"><DemoSwitch /><CommunityTabs current="questions" /><QuestionDetail question={question} questionId={id} /></div>;
}
