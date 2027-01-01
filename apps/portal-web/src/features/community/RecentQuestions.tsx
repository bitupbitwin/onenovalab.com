'use client';

import Link from 'next/link';
import { useDemo } from '@/features/demo/DemoProvider';
import { authorOf } from './content';

export function RecentQuestions() {
  const demo = useDemo();
  const questions = [...demo.allQuestions].sort((a, b) => b.askedAt.localeCompare(a.askedAt)).slice(0, 3);
  if (!questions.length) return null;
  return <section className="on-home-section community-home-questions"><div className="on-home-heading"><div><span className="on-eyebrow on-eyebrow-cjk">一个问题，多种经验</span><h2>最近的互助问答</h2></div><Link href="/questions">查看全部问题 →</Link></div><div>{questions.map(question => <Link key={question.id} href={`/questions/${question.id}`}><span>{question.answers.length} 个回答 · {authorOf(question.authorId).nickname}</span><strong>{question.title}</strong><p>{question.details[0]}</p></Link>)}</div></section>;
}
