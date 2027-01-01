'use client';

import Link from 'next/link';
import { storyKindNames } from '@/features/community/content';
import { useDemo } from '@/features/demo/DemoProvider';
import { topicById, familyModules, matchModules, type TopicId } from './catalog';
import { ModuleGrid, PinError, ShareLink } from './Modules';
import { usePins } from './usePins';

export function TopicPage({ code }: { code: TopicId }) {
  const pins = usePins();
  const demo = useDemo();
  const topic = topicById(code)!;
  const parents = code === 'family';
  const modules = matchModules('', code, pins.owner);
  const others = parents ? modules.filter(m => m.source === 'catalog') : [];
  const posts = demo.allStories.filter(s => s.topic === code);
  return <div className="space-page">
    <div className="space-crumb">
      <Link href="/topics">← 全部主题</Link>
      <Link href="/my">我的常用{pins.ready ? ' · ' + pins.items.length : ''}</Link>
    </div>
    <header className={'space-hero space-' + code}>
      <div>
        <h1>{topic.name}</h1>
        <p>{parents ? '从迎接宝宝到陪伴成长' : topic.subtitle}</p>
      </div>
      <ShareLink />
    </header>
    <div className="space-title">
      <h2>{parents ? '新手父母' : '相关模块'}</h2>
      <span>点 ＋ 加到「我的」</span>
    </div>
    <PinError pins={pins} />
    <ModuleGrid items={parents ? familyModules : modules} pins={pins} />
    {parents && pins.owner && <p className="space-caption">带锁的入口仅自己可见，家庭资料随账号同步。</p>}
    <section className="space-stories">
      <div className="space-title"><h2>相关经历</h2>
        <Link href={'/my#write/' + code}>写一条本机手记 →</Link>
      </div>
      {posts.length ? posts.map(post => (
        <Link className="space-story" key={post.id} href={post.official ? post.sourceHref! : '/community/' + post.id}>
          <span>{post.official ? '站长记录' : '虚拟人物 · 演示'} · {storyKindNames[post.kind]} · {post.stage}</span>
          <strong>{post.title}</strong><span aria-hidden>→</span>
        </Link>
      )) : <p>这个主题暂时还没有公开经历。</p>}
    </section>
    {!!others.length && <>
      <div className="space-title"><h2>更多工具与学习</h2><Link href="/products?scene=family">查看全部 →</Link></div>
      <ModuleGrid items={others} pins={pins} />
    </>}
  </div>;
}
