'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { LocalBookmark } from '@/features/community/LocalBookmark';
import { officialStories } from '@/features/community/official';
import { isCommunityDemoEnabled } from '@/features/demo/config';
import { homeResources } from './resources';

export function HomeSave({ id, title }: { id: string; title: string }) {
  if (isCommunityDemoEnabled) return null;
  return <LocalBookmark id={id} iconLabel={title} />;
}

const filters = ['推荐', '经验', '清单', '工具'] as const;

export function HomeDiscovery({ articles }: { articles: { slug: string; title: string }[] }) {
  const [filter, setFilter] = useState<typeof filters[number]>('推荐');
  const stories = articles.map(({slug, title}) => {
    const href = '/life/' + slug;
    const official = officialStories.find(item => item.sourceHref === href);
    return { title, href, id: official?.id ?? homeResources.find(item => item.href === href)?.id,
      label: '站长 · ' + (official?.stage ?? '人生记录'),
      art: slug === 'new-home' ? 'kitchen' : 'desk', category: slug === 'new-home' ? '清单' : '经验' };
  });
  const cards = [...stories];
  cards.splice(1, 0, ...homeResources.filter(item => item.category === '经验'));
  const visible = filter === '推荐' ? cards.slice(0, 3)
    : [...stories, ...homeResources].filter(item => item.category === filter);
  return <section className="lake-feed" aria-labelledby="discover-title">
    <div className="lake-heading">
      <h2 id="discover-title">发现生活</h2>
      <div role="group" aria-label="筛选发现内容">
        {filters.map(name => <button key={name} type="button" aria-pressed={filter === name}
          onClick={() => setFilter(name)}>{name}</button>)}
      </div>
      <Link href="/community">更多分享 →</Link>
    </div>
    <div className="lake-cards">
      {visible.map(card => <article key={card.href}>
        <Link href={card.href}>
          <Image src={`/images/home/${card.art}.webp`} alt="" width={640} height={356} unoptimized
            className={['baby', 'laptop', 'tools', 'downloads'].includes(card.art) ? 'lake-object' : undefined} />
          <div><h3>{card.title}</h3><p>{card.label}</p></div>
        </Link>
        {card.id && <HomeSave id={card.id} title={card.title} />}
      </article>)}
    </div>
  </section>;
}
