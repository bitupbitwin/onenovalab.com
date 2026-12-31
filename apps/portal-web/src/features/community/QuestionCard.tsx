'use client';

import Link from 'next/link';
import { useDemo } from '@/features/demo/DemoProvider';
import { Avatar } from './Avatar';
import { authorOf } from './content';
import { topicById } from '@/features/space/catalog';
import type { Question } from './types';

const statusNames = { waiting: '等待回答', answered: '已有回答', resolved: '已解决' } as const;
export function QuestionCard({ question: input }: { question: Question }) {
  const demo = useDemo();
  const question = demo.allQuestions.find(item => item.id === input.id) ?? input;
  const key = 'question:' + question.id;
  const followKey = 'follow:' + question.id;
  return <article className="question-card">
    <div className="question-answer-count"><strong>{question.answers.length}</strong><span>个回答</span></div>
    <div className="question-card-main">
      <div className="question-tags"><Link href={`/topics/${question.topic}`}>{topicById(question.topic)?.name}</Link>{question.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
      <h3><Link href={`/questions/${question.id}`}>{question.title}</Link></h3>
      <p>{question.details[0]}</p>
      <div className="community-author-line"><Avatar authorId={question.authorId} small /><span>{authorOf(question.authorId).nickname} · {question.askedAt} · {statusNames[question.status]}</span></div>
    </div>
    <footer className="community-card-actions">
      {demo.canInteract ? <>
        <button type="button" aria-pressed={demo.actor.following.includes(followKey)} onClick={() => demo.toggleFollow(followKey)}>{demo.actor.following.includes(followKey) ? '已关注问题' : '关注问题'}</button>
        <button type="button" aria-pressed={demo.actor.bookmarks.includes(key)} onClick={() => demo.toggleBookmark(key)}>{demo.actor.bookmarks.includes(key) ? '已收藏' : '收藏'}</button>
      </> : <small>访客只读 · 选择人物可参与</small>}
    </footer>
  </article>;
}
