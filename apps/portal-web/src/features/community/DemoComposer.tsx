'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useDemo } from '@/features/demo/DemoProvider';
import { spaceModules, topics, type TopicId } from '@/features/space/catalog';
import type { StoryKind } from './types';

export function DemoComposer(props: { mode: 'story' | 'question' }) {
  const { state } = useDemo();
  // Remount only the editor on identity/content changes, including reset to visitor.
  return <DemoComposerView key={state.activePersonaId + ':' + (props.mode)} {...props} />;
}

function DemoComposerView({ mode }: { mode: 'story' | 'question' }) {
  const demo = useDemo();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [topic, setTopic] = useState<TopicId>('life');
  const [kind, setKind] = useState<StoryKind>('experience');
  const [moduleId, setModuleId] = useState('');
  const [tags, setTags] = useState('');
  const [message, setMessage] = useState('');
  if (!demo.enabled) return null;
  if (!demo.activePersona) return <p className="community-visitor-note">当前是普通访客，可阅读全部公开演示内容；在顶部选择虚拟人物后，可彩排发布与互动。</p>;
  const modules = spaceModules.filter(module => demo.actor.modules.includes(module.id));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (mode === 'story') {
      const id = demo.addStory({ title, summary, body, topic, kind, moduleId: moduleId || undefined });
      if (!id) { setMessage('未能保存，请检查标题、正文和存储状态。'); return; }
      setOpen(false); setTitle(''); setSummary(''); setBody(''); setMessage('已保存到本机演示。');
      router.push(`/community/${id}`);
    } else {
      const id = demo.addQuestion({ title, details: body, topic, moduleId: moduleId || undefined, tags: tags.split(/[,，]/) });
      if (!id) { setMessage('未能保存，请检查标题、问题描述和存储状态。'); return; }
      setOpen(false); setTitle(''); setBody(''); setTags(''); setMessage('问题已保存到本机演示。');
      router.push(`/questions/${id}`);
    }
  }
  return <section className="community-composer" aria-label={mode === 'story' ? '发布本机演示分享' : '提出本机演示问题'}>
    <button type="button" className="community-compose-open" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? '收起编辑' : mode === 'story' ? '以当前人物写生活分享' : '以当前人物提问题'}</button>
    {open && <form onSubmit={submit}>
      <p>仅以 <strong>{demo.activePersona.nickname}</strong> 的虚构身份保存到当前浏览器，不会进入正式网站。</p>
      <label>标题<input required maxLength={mode === 'story' ? 160 : 180} value={title} onChange={event => setTitle(event.target.value)} placeholder={mode === 'story' ? '把一段具体经历说清楚' : '把最想解决的问题说清楚'} /></label>
      <div className="community-composer-row">
        <label>所属主题<select value={topic} onChange={event => setTopic(event.target.value as TopicId)}>{topics.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
        {mode === 'story' ? <label>分享类型<select value={kind} onChange={event => setKind(event.target.value as StoryKind)}><option value="experience">经历</option><option value="solution">解决办法</option><option value="use-later">用后反馈</option></select></label> : <label>标签<input value={tags} onChange={event => setTags(event.target.value)} placeholder="用逗号分隔，最多 8 个" /></label>}
        <label>关联我的模块<select value={moduleId} onChange={event => setModuleId(event.target.value)}><option value="">不关联模块</option>{modules.map(module => <option key={module.id} value={module.id}>{module.title}</option>)}</select></label>
      </div>
      {mode === 'story' && <label>摘要（可留空）<input maxLength={500} value={summary} onChange={event => setSummary(event.target.value)} placeholder="读者先看到的一两句结果" /></label>}
      <label>{mode === 'story' ? '完整经历' : '问题描述'}<textarea required rows={mode === 'story' ? 8 : 5} maxLength={3000} value={body} onChange={event => setBody(event.target.value)} placeholder={mode === 'story' ? '写过程、踩坑和结果。空一行可分段。' : '说明背景、已经试过的方法，以及仍想确认的部分。'} /></label>
      <div><small>本机草稿仅提交后进入演示存储；最长 3000 字。</small><button type="submit" disabled={!demo.canInteract || !title.trim() || !body.trim()}>{mode === 'story' ? '保存演示分享并查看' : '保存演示问题并查看'}</button></div>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
