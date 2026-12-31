'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowDown, ArrowUp, ArrowUpRight, Baby, NotebookPen, Hospital, BookHeart, BrainCircuit, BriefcaseBusiness,
  Car, Check, CircleHelp, Clapperboard, ClipboardCheck, Footprints, GraduationCap,
  Heart, House, HouseHeart, Leaf, ListChecks, LockKeyhole, Plus, ReceiptText, ShoppingBag,
  Wallet, X, type LucideIcon,
} from 'lucide-react';
import { canOpen, matchModules, topicHref, topics, type SpaceModule } from './catalog';
import { usePins, type PinControls } from './usePins';

const icons: Record<string, LucideIcon> = {
  family: Heart, home: House, car: Car, sport: Footprints, life: Leaf, ai: BrainCircuit,
  learning: GraduationCap, work: BriefcaseBusiness, video: Clapperboard, money: Wallet,
  welcome: Baby, ward: Hospital, discharge: NotebookPen, bag: ShoppingBag, prep: ListChecks, faq: CircleHelp, quiz: ClipboardCheck,
  plan: HouseHeart, expenses: ReceiptText, guide: BookHeart,
};
export function ModuleIcon({ name }: { name: string }) {
  const Icon = icons[name] ?? BookHeart;
  return <span className={'space-symbol symbol-' + name}><Icon aria-hidden size={21} /></span>;
}

// Always share the public landing page, without search, personal state or hash.
export function ShareLink() {
  const [text, setText] = useState('复制链接');
  async function share() {
    const url = new URL(location.pathname, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setText('链接已复制');
    } catch {
      window.prompt('请复制此公开链接', url);
    }
  }
  return <button aria-live="polite" type="button" onClick={share}>{text}</button>;
}

export function PinError({ pins }: { pins: PinControls }) {
  return pins.error ? <p className="space-error" role="alert">{pins.error}
    <button onClick={pins.retry}>重新读取</button>
  </p> : null;
}

export function ModuleGrid({ items, pins, onOpen }: {
  items: SpaceModule[]; pins: PinControls; onOpen?: (item: SpaceModule) => void;
}) {
  return <ul className="space-grid">
    {items.filter(m => canOpen(m, pins.owner)).map(item => {
      const saved = pins.items.some(m => m.id === item.id);
      const action = saved ? '从我的常用移除' : '添加到我的常用';
      return <li key={item.id}>
        <a href={item.href} onClick={event => {
          if (onOpen && item.access === 'public' && !event.ctrlKey && !event.metaKey &&
              !event.altKey && !event.shiftKey && event.button === 0) {
            event.preventDefault();
            onOpen(item);
          }
        }}>
          <ModuleIcon name={item.icon ?? item.topic} />
          <strong>{item.title}{item.access !== 'public' && <span className="space-private">
            <LockKeyhole size={12} aria-hidden />仅自己</span>}</strong>
          <small>{item.detail}</small>
        </a>
        <button type="button" aria-label={action + ' · ' + item.title} title={action}
          aria-pressed={saved} disabled={pins.disabled} onClick={() => pins.toggle(item.id)}>
          {saved ? <Check size={17} /> : <Plus size={17} />}
        </button>
      </li>;
    })}
  </ul>;
}

export function PinnedModules({ pins }: { pins: PinControls }) {
  const [editing, setEditing] = useState(false);
  return <section className="my-panel space-pins">
    <div className="my-line"><h2>我的常用</h2>
      {!!pins.items.length && <button onClick={() => setEditing(!editing)}>{editing ? '完成' : '整理'}</button>}
      <Link href="/topics">＋ 添加模块</Link>
    </div>
    <PinError pins={pins} />
    {!pins.error && !pins.ready && <p role="status">正在读取常用模块…</p>}
    {pins.ready && !pins.items.length && <p className="my-tip">从主题广场挑选常用的工具或记录，随时可以调整。</p>}
    <ul>{pins.items.map((m, i) => (
      <li key={m.id}>
        <a href={m.href}><ModuleIcon name={m.icon ?? m.topic} />{m.title}
          {m.access !== 'public' && <LockKeyhole size={13} aria-label="仅自己" />}</a>
        {editing ? <>
          <button disabled={pins.disabled || i === 0} aria-label={'上移' + m.title} onClick={() => pins.shift(i, -1)}><ArrowUp /></button>
          <button disabled={pins.disabled || i === pins.items.length - 1} aria-label={'下移' + m.title} onClick={() => pins.shift(i, 1)}><ArrowDown /></button>
          <button disabled={pins.disabled} aria-label={'移除' + m.title} onClick={() => pins.toggle(m.id)}><X /></button>
        </> : <ArrowUpRight size={15} aria-hidden />}
      </li>
    ))}</ul>
    <small>{editing ? '移除入口会保留原有记录。' : pins.owner ? '常用入口随站长账号同步' : '选择保存在这台设备的浏览器里'}</small>
  </section>;
}

export function TopicDirectory() {
  const pins = usePins();
  const [query, setQuery] = useState('');
  useEffect(() => {
    setQuery(new URLSearchParams(location.search).get('q')?.slice(0, 100) ?? '');
  }, []);
  function search(value: string) {
    setQuery(value);
    // Clear the original query when returning to the directory.
    if (!value && location.search) history.replaceState(history.state, '', location.pathname);
  }
  const result = matchModules(query, '', pins.owner);
  return <>
    <header className="space-hero">
      <div><h1>主题广场</h1><p>找到正在做的事，把需要的模块加到「我的」。</p></div>
      <Link href="/my">我的常用{pins.ready ? ' · ' + pins.items.length : ''} →</Link>
    </header>
    <input className="space-search" type="search" placeholder="搜主题或模块，比如待产包、徐州半马" maxLength={100}
      value={query} onChange={e => search(e.target.value)} aria-label="搜索主题或模块" />
    <PinError pins={pins} />
    {query.trim() ? <>
      <div className="space-title"><h2 role="status">找到 {result.length} 个模块</h2><button onClick={() => search('')}>返回全部主题</button></div>
      {result.length ? <ModuleGrid items={result} pins={pins} /> : <p>换个关键词，或从全部主题中挑选。</p>}
    </> : <ul className="space-directory">{topics.map(topic => (
      <li key={topic.code}>
        <Link href={topicHref(topic.code)}>
          <ModuleIcon name={topic.code} />
          <strong>{topic.name}</strong>
          <span>{topic.subtitle}</span>
          <ArrowUpRight size={17} aria-hidden />
        </Link>
      </li>
    ))}</ul>}
  </>;
}
