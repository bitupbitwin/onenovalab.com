'use client';

import Link from 'next/link';
import { StoryBoard } from './StoryBoard';
import { QuestionBoard } from './QuestionBoard';
import { StoryDetail } from './StoryDetail';
import { storyById } from './content';
import { DemoSwitch } from '@/features/demo/DemoSwitch';
import { isCommunityDemoEnabled } from '@/features/demo/config';
import { CommunitySearch } from './CommunitySearch';

export function CommunityTabs({ current }: { current: 'stories' | 'questions' }) {
  return <nav className="community-route-tabs" aria-label="社区内容类型"><Link aria-current={current === 'stories' ? 'page' : undefined} href="/community">生活分享</Link><Link aria-current={current === 'questions' ? 'page' : undefined} href="/questions">互助问答</Link><Link href="/topics">按主题浏览</Link></nav>;
}

export function CommunityPage({ params }: { params: Record<string, unknown> }) {
  const storyParam = typeof params.story === 'string' ? params.story : '';
  const story = storyParam ? storyById(storyParam) : undefined;
  if (story) return <div className="site-page community-page"><DemoSwitch /><CommunityTabs current="stories" /><StoryDetail story={story} /></div>;
  if (storyParam) return <div className="site-page community-empty"><h1>这篇分享已不可用</h1><Link href="/community">查看生活分享</Link></div>;
  return <div className="site-page community-page">
    <DemoSwitch />
    <header className="community-masthead"><div><span className="on-eyebrow on-eyebrow-cjk">生活分享</span><h1>把走过的弯路，讲成别人能参考的经历</h1><p>看一段真实过程、一种解决办法，或一次使用后的修正。提问请到独立的互助问答。</p></div><CommunitySearch compact /></header>
    <CommunityTabs current="stories" />
    <StoryBoard initialKind={typeof params.kind === 'string' ? params.kind : ''} initialTopic={typeof params.topic === 'string' ? params.topic : ''} />
  </div>;
}

export function QuestionsPage({ params }: { params: Record<string, unknown> }) {
  return <div className="site-page community-page">
    <DemoSwitch />
    <header className="community-masthead"><div><span className="on-eyebrow on-eyebrow-cjk">互助问答</span><h1>围绕一个具体问题，听听不同的实际做法</h1><p>{isCommunityDemoEnabled ? '问题由虚拟人物提出，回答只属于问题；完整经历仍通过链接回到生活分享。' : '公众问答尚未正式开放。演示内容只在专用配置下出现，不会写入正式数据。'}</p></div><CommunitySearch compact /></header>
    <CommunityTabs current="questions" />
    <QuestionBoard initialTopic={typeof params.topic === 'string' ? params.topic : ''} />
  </div>;
}
