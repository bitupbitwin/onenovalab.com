'use client';
import Link from 'next/link';

import { PinnedModules } from '@/features/space/Modules';
import { byId, matchModules, topics, topicById, type TopicId } from '@/features/space/catalog';
import { usePins } from '@/features/space/usePins';
import { useEffect, useRef, useState } from 'react';
import { PlaygroundIcon as Icon } from '@/features/home/PlaygroundArt';
import { stories } from '@/features/community/stories';
import { install, isStandalone, prepareOffline } from './install';
import { noteTopic, decode, encode, localDay, merge, noteKey, save, type Note } from './notes';

function InstallPanel() {
  const [status, setStatus] = useState('正在下载离线清单…');
  const [message, setMessage] = useState('');
  const [standalone, setStandalone] = useState(false);
  const guide = useRef<HTMLDetailsElement>(null);

  function prepare() {
    setStatus('正在下载离线清单…');
    prepareOffline().then(() => setStatus('离线清单已就绪'), () => setStatus('离线包未就绪'));
  }
  useEffect(() => {
    setStandalone(isStandalone());
    prepare();
    const installed = () => setMessage('已安装，可以从桌面打开。');
    window.addEventListener('appinstalled', installed);
    return () => window.removeEventListener('appinstalled', installed);
  }, []);
  async function add() {
    const result = await install().catch(() => 'manual');
    if (result === 'accepted') setMessage('已确认安装，请在桌面或应用列表查看。');
    else if (guide.current) guide.current.open = true;
  }
  return (
    <section className="my-install my-panel">
      <div className="my-line">
        <Icon name="mobile" />
        <div><h2>一新生活</h2><span role="status">{status}</span></div>
        {status === '离线包未就绪' && <button onClick={prepare}>重试</button>}
        {!standalone && <button className="my-outline" onClick={add}>添加到桌面</button>}
      </div>
      {message && <p role="status">{message}</p>}
      <details ref={guide}>
        <summary>{standalone ? '离线使用说明' : '安装与离线使用说明'}</summary>
        <p>iPhone 请在 Safari 打开本站，点“分享” → “添加到主屏幕”，如有“作为网页 App 打开”请开启。</p>
        <p>安卓请用系统浏览器或 Chrome 打开，在菜单里选“安装应用”或“添加到主屏幕”。微信内请先选择用浏览器打开。</p>
        <p>安装后请先联网打开一次“我的”，等离线清单就绪。断网时可打开首页、手记、待产包、家电预算、用车记录和一周菜单。答题、搜索与其他页面需要联网。</p>
        <p>桌面应用和浏览器可能使用不同的存储空间。切换前请导出手记，清理网站数据会删除本机内容。</p>
      </details>
    </section>
  );
}

function blank(topic: TopicId = 'life', module?: string): Note {
  return { id: '', day: localDay(), category: '日常', body: '', topic, module };
}

export function Notebook() {
  const pins = usePins();
  const [moduleId, setModuleId] = useState('');
  const [activeTopic, setActiveTopic] = useState('');
  const moduleItem = byId(moduleId);
  const [notes, setNotes] = useState<Note[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<Note>(blank);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  function edit(item: Note) {
    setDraft(item);
    setError('');
    dialog.current?.showModal();
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem(noteKey);
      setNotes(raw === null ? [] : decode(raw));
      setReady(true);
    } catch {
      setNotice('手记读取失败，已停止写入。请检查浏览器存储设置。');
      return;
    }
    try {
      const ids = JSON.parse(localStorage.getItem('onenova-stories-saved-v1') ?? '[]');
      if (Array.isArray(ids)) setFavorites(ids);
    } catch { /* A broken bookmark must not prevent opening the diary. */ }
    function write() {
      const [action, id = ''] = location.hash.slice(1).split('/');
      if (action === 'write') {
        history.replaceState(history.state, '', location.pathname);
        setModuleId('');
        setActiveTopic('');
        edit(blank(topicById(id)?.code));
      } else {
        const item = action === 'module' ? byId(id) : undefined;
        setModuleId(item?.prompt ? item.id : '');
        if (item?.prompt) window.scrollTo(0, 0);
        setActiveTopic('');
      }
    }
    write();
    // A persisted back-navigation may restore a snapshot from before a later edit.
    function refresh(event: PageTransitionEvent) {
      if (event.persisted && !dialog.current?.open) window.location.reload();
    }
    window.addEventListener('pageshow', refresh);
    window.addEventListener('hashchange', write);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('hashchange', write);
    };
  }, []);

  function persist(next: Note[], message: string) {
    try {
      save(next, notes, localStorage);
      setNotes(next);
      setNotice(message);
      dialog.current?.close();
    } catch (e) {
      const notify = dialog.current?.open ? setError : setNotice;
      notify(e instanceof Error && e.message === 'conflict'
        ? '其他页面已更改手记，请复制未保存的内容后刷新。'
        : '未能保存，请检查日期、浏览器存储权限和剩余空间。');
    }
  }

  function submit() {
    const note = { ...draft, id: draft.id || crypto.randomUUID(), body: draft.body.trim() };
    persist([note, ...notes.filter(item => item.id !== note.id)], '已保存到本机');
  }

  function backup() {
    const url = URL.createObjectURL(new Blob([encode(notes)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = '一新生活-手记-' + localDay() + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function restore(file: File) {
    if (file.size > 16 * 1024 * 1024) return setNotice('备份过大，请选择本机导出的手记文件。');
    try {
      const next = merge(notes, decode(await file.text()));
      const count = next.length - notes.length;
      if (!count) setNotice('没有新的手记，现有记录已保留。');
      else if (confirm('添加 ' + count + ' 条手记？已有记录将保留。')) persist(next, '已导入 ' + count + ' 条手记');
    } catch {
      setNotice('无法识别此备份，请选择导出的手记 JSON 文件。');
    }
  }

  const saved = stories.filter(s => favorites.includes(s.id));
  const sorted = notes.filter(item => moduleItem ? item.module === moduleId :
    !activeTopic || noteTopic(item) === activeTopic).sort((a, b) => b.day.localeCompare(a.day));
  const create = () => edit(blank(moduleItem?.topic ?? topicById(activeTopic)?.code, moduleItem?.id));
  const draftModule = draft.module ? byId(draft.module) : undefined;
  const journals = matchModules('').filter(m => m.prompt);
  return (
    <div className={'site-page my-book' + (moduleItem ? ' my-module' : '')}>
      <header>
        <h1>{moduleItem?.title ?? '我的生活手记'}</h1>
        <p>{moduleItem ? '仅存本机，共用此浏览器的人也能看到' : '手记与收藏仅存本机'}</p>
        <button className="my-primary" disabled={!ready} onClick={create}><Icon name="write" />{moduleItem ? '写' + moduleItem.title : '记一笔'}</button>
        {moduleItem && <a className="space-back" href="#all">所有手记 →</a>}
        {moduleItem?.topic === 'family' && <Link className="space-back" href="/tools/fresh-parents">迎接宝宝 →</Link>}
      </header>
      <aside className="my-side">
        <PinnedModules pins={pins} />
        <InstallPanel />
      </aside>
      <section className="my-panel my-entries">
        <div className="my-line"><h2>{moduleItem?.title ?? '生活手记'} · {sorted.length}</h2>
          <button onClick={backup} disabled={!notes.length}>导出全部</button>
          <label className="my-import">导入<input type="file" className="sr-only" accept=".json,application/json" disabled={!ready}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void restore(file);
            }} /></label>
        </div>
        <p className="my-tip">备份包含本机全部手记，文件未加密，请妥善保管。</p>
        {!moduleItem && <div className="space-select">
          <select aria-label="筛选手记主题" value={activeTopic} onChange={e => setActiveTopic(e.target.value)}>
            <option value="">全部主题</option>
            {topics.map(t => <option key={t.code} value={t.code}>{t.name}</option>)}
          </select>
          <select aria-label="打开记录模块" value="" onChange={e => { if (e.target.value) location.hash = 'module/' + e.target.value; }}>
            <option value="">按模块查看</option>
            {journals.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </div>}
        {notice && <p role="status">{notice}</p>}
        {!sorted.length && ready && <div className="my-empty">
          <b>{moduleItem ? '还没有' + moduleItem.title : '今天有什么值得记下？'}</b>
          <p>{moduleItem?.prompt ?? '把今天遇到的问题和尝试过的办法写下来。'}</p>
          <button onClick={create}>写下第一条手记 →</button>
        </div>}
        {sorted.map(item => <article key={item.id}>
          <div className="my-line"><time>{item.day}</time><span>{byId(item.module ?? '')?.title ?? topicById(noteTopic(item) ?? '')?.name ?? item.category}</span>
            <button onClick={() => edit(item)}>编辑</button>
            <button onClick={() => {
              if (confirm('删除这条手记？删除后无法撤销。')) persist(notes.filter(n => n.id !== item.id), '已删除');
            }}>删除</button>
          </div>
          <p>{item.body}</p>
        </article>)}
      </section>
      <section className="my-panel my-bookmarks">
        <div className="my-line"><h2>我的收藏 · {saved.length}</h2><Link href="/community">去发现 →</Link></div>
        {!saved.length && <p className="my-tip">点生活故事旁的收藏图标，就能在这里找到它。</p>}
        {saved.map(s => <details key={s.id}>
          <summary>{s.title}</summary><p>{s.result}</p>{s.later && <p>{s.later}</p>}<a href={s.href}>{s.related} →</a>
        </details>)}
      </section>
      <dialog ref={dialog} aria-labelledby="note-title" onCancel={event => {
        if (draft.body.trim() && !confirm('放弃未保存的内容？')) event.preventDefault();
      }}>
        <form onSubmit={event => { event.preventDefault(); submit(); }}>
          <div className="my-line"><h2 id="note-title">{draft.id ? '编辑手记' : draftModule?.title ?? '记一笔生活'}</h2>
            <button type="button" onClick={() => {
              if (!draft.body.trim() || confirm('放弃未保存的内容？')) dialog.current?.close();
            }}>取消</button></div>
          <label>日期<input type="date" required min="0001-01-01" max="9999-12-31" value={draft.day}
            onChange={e => setDraft({ ...draft, day: e.target.value })} /></label>
          <div className="space-select">
            <label>主题<select value={noteTopic(draft) ?? ''} onChange={e => {
              const topic = topicById(e.target.value)?.code;
              setDraft({ ...draft, topic, module: undefined });
            }}>
              {!draft.topic && !noteTopic(draft) && <option value="">{draft.category}（原分类）</option>}
              {topics.map(t => <option key={t.code} value={t.code}>{t.name}</option>)}
            </select></label>
            <label>模块<select value={draft.module ?? ''} onChange={e => setDraft({ ...draft, module: e.target.value || undefined })}>
              <option value="">普通手记</option>
              {journals.filter(m => m.topic === noteTopic(draft)).map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select></label>
          </div>
          <textarea aria-label="手记内容" rows={6} required maxLength={3000} placeholder={draftModule?.prompt ?? '发生了什么？后来是怎么解决的？'}
            value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} />
          {error && <p role="alert">{error}</p>}
          <div className="my-line"><small>仅本机 · {draft.body.length} / 3000</small>
            <button className="my-primary" type="submit" disabled={!draft.body.trim()}>保存手记</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
