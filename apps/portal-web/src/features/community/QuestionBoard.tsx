'use client';

import { useMemo, useState } from 'react';
import { QuestionCard } from './QuestionCard';
import { DemoComposer } from './DemoComposer';
import { useDemo } from '@/features/demo/DemoProvider';
import { topics } from '@/features/space/catalog';

export function QuestionBoard({ initialTopic = '' }: { initialTopic?: string }) {
  const demo = useDemo();
  const [status, setStatus] = useState('');
  const [topic, setTopic] = useState(topics.some(item => item.code === initialTopic) ? initialTopic : '');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('latest');
  const visible = useMemo(() => {
    const text = query.trim().toLocaleLowerCase('zh-CN');
    return demo.allQuestions.filter(question => (!status || question.status === status) &&
      (!topic || question.topic === topic) && (!text || [question.title, ...question.details, ...question.tags,
        ...question.answers.flatMap(answer => answer.body)].join(' ').toLocaleLowerCase('zh-CN').includes(text)))
      .sort((a, b) => sort === 'answers' ? b.answers.length - a.answers.length : b.askedAt.localeCompare(a.askedAt));
  }, [demo.allQuestions, status, topic, query, sort]);
  return <section className="community-feed question-board" aria-label="互助问答列表">
    <DemoComposer mode="question" />
    <div className="community-feed-tools">
      <div className="community-tabs" role="group" aria-label="问题状态">
        {([['', '全部问题'], ['waiting', '等待回答'], ['answered', '已有回答'], ['resolved', '已解决']] as const).map(([id, label]) => <button key={id || 'all'} type="button" aria-pressed={status === id} onClick={() => setStatus(id)}>{label}</button>)}
      </div>
      <input aria-label="搜索问题" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索问题、回答或标签" />
      <select aria-label="按主题筛选问题" value={topic} onChange={event => setTopic(event.target.value)}><option value="">全部主题</option>{topics.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select>
      <select aria-label="问题排序" value={sort} onChange={event => setSort(event.target.value)}><option value="latest">最近提问</option><option value="answers">回答较多</option></select>
    </div>
    <p className="community-result-count" role="status">{visible.length} 个问题；回答属于问题，不会变成生活分享。</p>
    <div className="community-question-list">{visible.map(question => <QuestionCard key={question.id} question={question} />)}
      {!visible.length && <div className="community-empty"><strong>{demo.allQuestions.length ? '没有符合筛选的问题' : '公众互助问答尚未正式开放'}</strong><p>{demo.allQuestions.length ? '换个关键词或主题试试。' : '当前没有真实公众问题；虚拟问题只在明确的演示环境出现。'}</p></div>}</div>
  </section>;
}
