'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { personas } from '@/features/community/rehearsal';
import { StoryCard } from './StoryCard';
import { Avatar } from './Avatar';
import { DemoComposer } from './DemoComposer';
import { useDemo } from '@/features/demo/DemoProvider';
import { topics } from '@/features/space/catalog';
import type { StoryKind } from './types';

const filters: { id: '' | StoryKind; label: string }[] = [
  { id: '', label: '全部' }, { id: 'experience', label: '经历' },
  { id: 'solution', label: '解决办法' }, { id: 'use-later', label: '用后反馈' },
];
export function StoryBoard({ initialKind = '', initialTopic = '' }: { initialKind?: string; initialTopic?: string }) {
  const demo = useDemo();
  const [kind, setKind] = useState(filters.some(filter => filter.id === initialKind) ? initialKind : '');
  const [topic, setTopic] = useState(topics.some(item => item.code === initialTopic) ? initialTopic : '');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('latest');
  const [limit, setLimit] = useState(8);
  useEffect(() => setLimit(8), [kind, topic, query, sort]);
  const visible = useMemo(() => {
    const text = query.trim().toLocaleLowerCase('zh-CN');
    return demo.allStories.filter(story => (!kind || story.kind === kind) && (!topic || story.topic === topic) &&
      (!text || [story.title, story.summary, story.stage, ...story.body, ...(story.updates ?? []).map(update => update.body)]
        .join(' ').toLocaleLowerCase('zh-CN').includes(text)))
      .sort((a, b) => sort === 'discussed' ? b.comments.length - a.comments.length : b.publishedAt.localeCompare(a.publishedAt));
  }, [demo.allStories, kind, topic, query, sort]);
  return <div className="community-board-layout">
    <section className="community-feed" aria-label="生活分享信息流">
      <DemoComposer mode="story" />
      <div className="community-feed-tools">
        <div className="community-tabs" role="group" aria-label="分享类型">
          {filters.map(filter => <button key={filter.id || 'all'} type="button" aria-pressed={kind === filter.id} onClick={() => setKind(filter.id)}>{filter.label}</button>)}
        </div>
        <label className="community-filter-search"><span className="sr-only">搜索当前分享</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索分享" /></label>
        <select aria-label="按主题筛选分享" value={topic} onChange={event => setTopic(event.target.value)}>
          <option value="">全部主题</option>{topics.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
        <select aria-label="分享排序" value={sort} onChange={event => setSort(event.target.value)}><option value="latest">最近发布</option><option value="discussed">讨论较多</option></select>
      </div>
      <p className="community-result-count" role="status">{visible.length} 条生活分享；这里不混入问答卡片。</p>
      <div className="community-story-list">{visible.slice(0, limit).map(story => <StoryCard key={story.id} story={story} />)}
        {!visible.length && <p className="community-empty">没有符合筛选的分享，换个主题或关键词试试。</p>}</div>
      {limit < visible.length && <button className="community-load-more" type="button" onClick={() => setLimit(value => value + 8)}>再显示 {Math.min(8, visible.length - limit)} 篇分享</button>}
    </section>
    {demo.enabled && <aside className="community-people" aria-label="参与彩排的虚拟人物">
      <div className="community-section-heading"><h2>认识这些虚构人物</h2><span>只用于彩排</span></div>
      {personas.map(persona => {
        const followed = demo.actor.following.includes('person:' + persona.id);
        const current = demo.state.activePersonaId === persona.id;
        return <article key={persona.id}>
          <Link href={`/people/${persona.id}`}><Avatar authorId={persona.id} /><span><strong>{persona.nickname}</strong><small>{persona.city} · {persona.stage}</small></span></Link>
          <p>{persona.bio}</p>
          <button type="button" disabled={!demo.canInteract || current} aria-pressed={followed} onClick={() => demo.toggleFollow('person:' + persona.id)}>{current ? '当前人物' : followed ? '已关注人物' : '关注人物'}</button>
        </article>;
      })}
    </aside>}
  </div>;
}
