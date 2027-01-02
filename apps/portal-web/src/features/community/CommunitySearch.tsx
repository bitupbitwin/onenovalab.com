'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { searchCommunity } from './search';
import { useDemo } from '@/features/demo/DemoProvider';
import { PlaygroundIcon as Icon } from '@/features/home/PlaygroundArt';

const filters = [['', '全部'], ['主题', '主题'], ['分享', '分享'], ['问答', '问答'], ['工具', '工具'], ['用户', '用户']] as const;
function Highlight({ text, query }: { text: string; query: string }) {
  const term = query.trim().split(/\s+/)[0];
  if (!term) return text;
  const index = text.toLocaleLowerCase('zh-CN').indexOf(term.toLocaleLowerCase('zh-CN'));
  if (index < 0) return text;
  return <>{text.slice(0, index)}<mark>{text.slice(index, index + term.length)}</mark>{text.slice(index + term.length)}</>;
}

export function CommunitySearch({ compact = false }: { compact?: boolean }) {
  const demo = useDemo();
  const input = useRef<HTMLInputElement>(null);
  const id = compact ? 'community-search-compact' : 'community-search-home';
  const storageKey = `onenova.community.search.${compact ? 'compact' : 'home'}`;
  const typeStorageKey = `${storageKey}.type`;
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      setQuery(sessionStorage.getItem(storageKey) ?? '');
      const savedType = sessionStorage.getItem(typeStorageKey) ?? '';
      setType(filters.some(([value]) => value === savedType) ? savedType : '');
    } catch { /* Search still works without storage. */ }
    setRestored(true);
  }, [storageKey, typeStorageKey]);
  useEffect(() => {
    if (!restored) return;
    try {
      sessionStorage.setItem(storageKey, query);
      sessionStorage.setItem(typeStorageKey, type);
    } catch { /* Nonessential convenience only. */ }
  }, [query, type, restored, storageKey, typeStorageKey]);
  const results = useMemo(() => searchCommunity(query, demo.enabled, demo.allStories, demo.allQuestions), [query, demo.enabled, demo.allStories, demo.allQuestions]);
  const visible = type ? results.filter(result => result.type === type) : results;
  function clear() { setQuery(''); setType(''); }
  return <div className={'community-search' + (compact ? ' community-search-compact' : '')} role="search">
    <label htmlFor={id}>搜索经历、问答、工具、主题或人物</label>
    <div>{compact && <Icon name="search" />}<input ref={input} id={id} value={query} onChange={event => setQuery(event.target.value)} placeholder={compact ? "例如：徐马、待产包、家电" : "搜索经验、问答和工具"} autoComplete="off" />
      {query && <button className="community-search-clear" type="button" onClick={clear} aria-label="清空社区搜索">清空</button>}
      {!compact && <button type="button" className="lake-search" aria-label="搜索" onClick={() => input.current?.focus()}><Icon name="search" /></button>}
    </div>
    {query.trim() && <div className="community-search-results" aria-live="polite">
      <div className="community-search-types" role="group" aria-label="搜索结果分类">
        {filters.map(([value, label]) => <button key={value || 'all'} type="button" aria-pressed={type === value} onClick={() => setType(value)}>{label}</button>)}
      </div>
      <span role="status">{visible.length ? `找到 ${visible.length} 条相关结果` : '没有完全匹配的结果，试试更短的关键词或切换分类。'}</span>
      {visible.map(result => <Link key={result.type + result.id} href={result.href}><span>{result.type}</span><div><strong><Highlight text={result.title} query={query} /></strong><small><Highlight text={result.summary} query={query} /></small></div></Link>)}
    </div>}
  </div>;
}
