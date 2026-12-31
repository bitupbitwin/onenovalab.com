'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { PlaygroundIcon as Icon } from '@/features/home/PlaygroundArt';
import { matchModules, topicById, topicHref } from '@/features/space/catalog';
import { cities, filterStories, initialFilter, provinces, stories, topics, type Story } from './stories';

const savedKey = 'onenova-stories-saved-v1';
const { nav } = messages;

// 只用于演示选填标签，不参与用户检索，也不写入收藏或 URL。
const contextTags = [
  ['经历地区', '上海', '浙江 · 杭州', '浙江 · 宁波', '江苏 · 苏州', '江苏 · 南京', '其他地区'],
  ['年龄段', '18–24 岁', '25–34 岁', '35–44 岁', '45–59 岁', '60 岁以上'],
  ['性别', '男', '女'],
  ['感情状态', '单身', '恋爱中', '有伴侣'],
  ['婚姻状况', '未婚', '已婚', '离异', '丧偶'],
] as const;

function StoryPreview({ questions }: { questions: boolean }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState(questions ? '我遇到了问题' : '分享生活');
  const [tags, setTags] = useState<Record<string, string>>({});
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [view, setView] = useState(false);
  return (
    <>
      <button className="journal-write" onClick={() => modal.current?.showModal()}>
        <Icon name="write" />试写一条
      </button>
      <dialog ref={modal} className="journal-dialog" aria-labelledby="write-heading"
        onClose={() => { setView(false); setTitle(''); setBody(''); setTags({}); }}>
        <div className="journal-head">
          <h2 id="write-heading">{view ? '发布效果预览' : '试写一条'}</h2>
          <button aria-label="关闭试写" onClick={() => modal.current?.close()}>×</button>
        </div>
        <p>仅预览，不会上传或保存。关闭后内容即清空。</p>
        {view ? (
          <div className="journal-draft">
            <small>{[type, ...Object.values(tags).filter(Boolean), '仅自己可见'].join(' · ')}</small>
            <h3>{title}</h3>
            <p>{body}</p>
            <button onClick={() => setView(false)}>返回编辑</button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); setView(true); }}>
            <label>记录类型<select value={type} onChange={(e) => setType(e.target.value)}>
              <option>分享生活</option><option>我遇到了问题</option><option>我解决了一个问题</option>
            </select></label>
            <label>标题<input maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
            <label>正文<textarea rows={5} maxLength={1500} required value={body} placeholder={
              type === '分享生活' ? '今天，有什么值得记下来的事？' : '当时遇到了什么？试过哪些办法？后来怎么样了？'
            } onChange={(e) => setBody(e.target.value)} /></label>
            <details className="journal-context">
              <summary>经历背景（选填）</summary>
              <div>
                {contextTags.map(([name, ...options]) => (
                  <label key={name}>{name}
                    <select value={tags[name] ?? ''} onChange={(e) => setTags({ ...tags, [name]: e.target.value })}>
                      <option value="">不显示</option>
                      {options.map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </details>
            <button className="journal-write" disabled={!title.trim() || !body.trim()}>预览效果</button>
          </form>
        )}
      </dialog>
    </>
  );
}

function StoryRow({ item, saved, toggle, expanded }: { item: Story; saved: boolean; toggle: () => void; expanded: boolean }) {
  const [open, setOpen] = useState(expanded);
  return (
    <article className={'journal-row tone-' + topics.indexOf(item.topic)}>
      <div className="journal-avatar" aria-hidden="true">{item.author.slice(0, 1)}</div>
      <div className="journal-content">
        <div className="journal-meta">
          <strong>{item.author}</strong>
          {item.kind !== '站内' && <span className="journal-sample">示例</span>}
          {item.city && <span>{item.city}</span>}
          <Link href={topicHref(item.topic)}>{topicById(item.topic)?.name}</Link>
          <span>{item.stage}</span>
          <span className="journal-status">{({ 经历: '有后续', 问题: '待解决', 生活: '生活片段', 站内: '本站记录' })[item.kind]}</span>
        </div>
        <h3><button aria-expanded={open} aria-controls={'detail-' + item.id} onClick={() => setOpen(!open)}>
          {item.title}<span aria-hidden="true">{open ? ' −' : ' ＋'}</span>
        </button></h3>
        <p>{item.intro}</p>
        <div hidden={!open} id={'detail-' + item.id} className="journal-answer">
          <b>{item.kind === '问题' ? '目前的打算' : item.kind === '生活' ? '生活片段' : '做法与结果'}</b>
          <p>{item.result}</p>
          {item.later && <><b>后来怎么样了</b><p>{item.later}</p></>}
          <Link href={item.href}>{item.related} →</Link>
        </div>
      </div>
      <button className="journal-save" aria-pressed={saved} onClick={toggle}
        aria-label={(saved ? '取消收藏' : '收藏') + item.title} title={saved ? '取消收藏' : '收藏到本机'}>
        <Icon name="bookmark" />
      </button>
    </article>
  );
}

export function StoryBoard({ compact = false, questions = false, query = '', topic = '', story = '' }: {
  compact?: boolean; questions?: boolean; query?: string; topic?: string; story?: string;
}) {
  const [mode, setMode] = useState(questions);
  const [filters, setFilters] = useState({ ...initialFilter, query, topic });
  const [saved, setSaved] = useState<string[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(savedKey) ?? '[]');
      if (Array.isArray(data)) setSaved(stories.filter((s) => data.includes(s.id)).map((s) => s.id));
    } catch { setError(true); }
  }, []);

  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter((v) => v !== id) : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem(savedKey, JSON.stringify(next));
      setError(false);
    } catch { setError(true); }
  }

  const results = filterStories(filters, mode).filter((s) => !savedOnly || saved.includes(s.id));
  const term = filters.query.trim();
  const tools = term || filters.topic ? matchModules(term, filters.topic) : [];
  const queryParams = new URLSearchParams();
  if (filters.topic) queryParams.set('topic', filters.topic);
  if (term) queryParams.set('q', term);
  const suffix = queryParams.size ? '?' + queryParams.toString() : '';
  const selected = topicById(filters.topic);
  const focused = results.find(item => item.id === story);
  const rows = focused ? [focused, ...results.filter(item => item !== focused)] : results;
  const href = mode ? '/questions' : '/community';
  return (
    <section className="journal-panel journal-board" aria-label="生活经验浏览">
      <div className="journal-head">
        <div className="journal-tabs">
          {[false, true].map((q) => compact ?
            <button key={String(q)} aria-pressed={mode === q} onClick={() => setMode(q)}>
              {q ? nav.questions : nav.community}
            </button>
            : <Link key={String(q)} href={(q ? '/questions' : '/community') + suffix} aria-current={mode === q ? 'page' : undefined}>
              {q ? nav.questions : nav.community}
            </Link>)}
        </div>
        {compact ? <Link href={href + suffix}>全部 →</Link> : <StoryPreview questions={mode} />}
      </div>
      {!compact && <div className="journal-filters">
        <label className="journal-query"><Icon name="search" />
          <input type="search" maxLength={100} aria-label={messages.playground.searchLabel}
            placeholder={messages.playground.searchPlaceholder} value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
        </label>
        <select aria-label="省份" value={filters.province}
          onChange={(e) => setFilters({ ...filters, province: e.target.value, city: '' })}>
          <option value="">全部省份</option>{provinces.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="城市" value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })}>
          <option value="">全部城市</option>{cities(filters.province).map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="类型" value={filters.kind} onChange={(e) => setFilters({ ...filters, kind: e.target.value })}>
          <option value="">全部类型</option><option value="站内">本站记录</option>
          <option value="问题">待解决</option><option value="经历">有后续</option>
          {!mode && <option value="生活">生活片段</option>}
        </select>
      </div>}
      <div className="journal-topics">
        {['', ...topics].map((topic) => (
          <button key={topic} aria-pressed={filters.topic === topic}
            onClick={() => setFilters({ ...filters, topic })}>{topicById(topic)?.name ?? '全部'}</button>
        ))}
        {!compact && <button aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>
          <Icon name="bookmark" />我的收藏
        </button>}
      </div>
      {!!tools.length && !savedOnly && <div className="journal-matches">
        <Link href={selected ? topicHref(selected.code) : '/topics?q=' + encodeURIComponent(term)}>
          {selected ? selected.name : '相关模块'} · {tools.length} →
        </Link>
        {tools.slice(0, 4).map(m => <a key={m.id} href={m.href}>{m.title}</a>)}
      </div>}
      {error && <p role="status">无法保存到浏览器，收藏仅本次有效。</p>}
      {!compact && <div className="journal-count" role="status">
        共 {results.length} 条 · 公开投稿与留言尚未开放
        <button onClick={() => { setSavedOnly(false); setFilters(initialFilter); }}>清除筛选</button>
      </div>}
      {!results.length && <p className="journal-empty">{savedOnly ? '当前筛选下还没有收藏，点书签可在本机收藏。' : '没有符合条件的经历，试试其他城市或关键词。'}</p>}
      {(compact ? rows.slice(0, 3) : rows).map((s) => (
        <StoryRow key={s.id} item={s} expanded={s.id === story} toggle={() => toggle(s.id)} saved={saved.includes(s.id)} />
      ))}
      {compact && <div className="journal-count">示例为虚构内容，收藏仅存本机。<Link href={href + suffix}>按城市查看 →</Link></div>}
    </section>
  );
}
