'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from './Avatar';
import { StoryCard } from './StoryCard';
import { QuestionCard } from './QuestionCard';
import { useDemo } from '@/features/demo/DemoProvider';
import { spaceModules } from '@/features/space/catalog';
import type { Persona } from './personas';

export function PersonaProfile(props: { persona: Persona }) {
  const { state } = useDemo();
  // Remount only the editor on identity/content changes, including reset to visitor.
  return <PersonaProfileView key={state.activePersonaId + ':' + (props.persona.id)} {...props} />;
}

function PersonaProfileView({ persona }: { persona: Persona }) {
  const demo = useDemo();
  const [moduleId, setModuleId] = useState('');
  const [message, setMessage] = useState('');
  const stories = demo.allStories.filter(story => story.authorId === persona.id);
  const questions = demo.allQuestions.filter(question => question.authorId === persona.id);
  const answers = demo.allQuestions.flatMap(question => question.answers.filter(answer => answer.authorId === persona.id).map(answer => ({ question, answer })));
  const followKey = 'person:' + persona.id;
  const ownSpace = demo.activePersona?.id === persona.id;
  const actor = demo.state.actors[persona.id as keyof typeof demo.state.actors];
  const selectedModules = spaceModules.filter(module => actor?.modules.includes(module.id));
  const availableModules = spaceModules.filter(module => module.access === 'public' && !actor?.modules.includes(module.id));
  const bookmarks = ownSpace ? demo.actor.bookmarks.map(key => {
    const [type, ...rest] = key.split(':'); const id = rest.join(':');
    if (type === 'story') { const story = demo.allStories.find(item => item.id === id); return story ? { key, title: story.title, href: `/community/${story.id}` } : null; }
    if (type === 'question') { const question = demo.allQuestions.find(item => item.id === id); return question ? { key, title: question.title, href: `/questions/${question.id}` } : null; }
    return null;
  }).filter(Boolean) : [];
  return <div className="community-profile">
    <header><Avatar authorId={persona.id} /><div><span className="community-kind">虚构人物 · 公开主页</span><h1>{persona.nickname}</h1><p>{persona.bio}</p><small>{persona.age} 岁 · {persona.province}{persona.city} · {persona.occupation}</small><small>{persona.familyStatus} · {persona.stage}</small></div>
      {ownSpace ? <span className="community-current-persona">当前演示身份</span> : demo.canInteract ? <button type="button" aria-pressed={demo.actor.following.includes(followKey)} onClick={() => demo.toggleFollow(followKey)}>{demo.actor.following.includes(followKey) ? '已关注' : '关注人物'}</button> : <small>访客只读</small>}</header>
    <div className="community-profile-tags">{persona.interests.map(item => <span key={item}>{item}</span>)}</div>
    <section className="community-persona-modules"><div className="community-section-heading"><h2>这个人物选择的模块</h2><span>{selectedModules.length} 个</span></div>
      <div>{selectedModules.map(module => <span key={module.id}><Link href={module.href}>{module.title}</Link>{ownSpace && <button type="button" aria-label={`从演示空间移除${module.title}`} onClick={() => { demo.toggleModule(module.id); setMessage('只调整了演示空间入口；历史分享、问题和回答仍然保留。'); }}>移除</button>}</span>)}</div>
      {!selectedModules.length && <p>当前没有常用模块，但公开内容仍保留。</p>}
      {ownSpace && <div className="community-module-add"><label htmlFor="demo-module">给演示空间添加公开模块</label><select id="demo-module" value={moduleId} onChange={event => setModuleId(event.target.value)}><option value="">选择一个模块</option>{availableModules.map(module => <option key={module.id} value={module.id}>{module.title}</option>)}</select><button type="button" disabled={!moduleId} onClick={() => { demo.toggleModule(moduleId); setModuleId(''); setMessage('模块已添加到演示空间，不会改变真实「我的空间」。'); }}>添加到演示空间</button></div>}
      {ownSpace && <p>这里只操作虚构人物的模块，不读写真实常用模块。可以先移除，再确认下方历史内容仍在。</p>}
      {message && ownSpace && <p role="status">{message}</p>}
    </section>
    {ownSpace && <section className="community-demo-private"><h2>我的演示空间 · 仅当前身份可见</h2><p>收藏与互动按人物隔离，切到其他人物或访客后，这块私密彩排区域不会显示。</p><h3>演示收藏</h3>{bookmarks.length ? bookmarks.map(item => item && <Link key={item.key} href={item.href}>{item.title} →</Link>) : <p>还没有演示收藏。</p>}<Link href={`/people/${persona.id}`}>查看自己的公开主页与内容</Link></section>}
    <section><div className="community-section-heading"><h2>发布的生活分享</h2><span>{stories.length} 篇</span></div><div className="community-story-list">{stories.map(story => <StoryCard key={story.id} story={story} />)}</div></section>
    <section><div className="community-section-heading"><h2>提出的问题</h2><span>{questions.length} 个</span></div>{questions.length ? questions.map(question => <QuestionCard key={question.id} question={question} />) : <p>这个人物还没有提出问题。</p>}</section>
    <section><div className="community-section-heading"><h2>给出的回答</h2><span>{answers.length} 条</span></div>{answers.map(({ question, answer }) => <Link className="community-profile-answer" key={answer.id} href={`/questions/${question.id}`}><span>回答：{question.title}</span><p>{answer.body[0]}</p></Link>)}</section>
  </div>;
}
