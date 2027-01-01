'use client';

import Link from 'next/link';
import { LocalBookmark } from './LocalBookmark';
import { authorOf, storyKindNames } from './content';
import { useDemo } from '@/features/demo/DemoProvider';
import { Avatar } from './Avatar';
import { topicById } from '@/features/space/catalog';
import type { Story } from './types';

export function StoryCard({ story: input }: { story: Story }) {
  const demo = useDemo();
  const story = demo.allStories.find(item => item.id === input.id) ?? input;
  const key = 'story:' + story.id;
  const author = authorOf(story.authorId);
  const reaction = demo.actor.reactions[key];
  const bookmarked = demo.actor.bookmarks.includes(key);
  const href = story.official ? story.sourceHref! : `/community/${story.id}`;
  return <article className="story-card">
    <header className="community-author-line">
      <Avatar authorId={story.authorId} />
      <div><strong>{author.nickname}</strong><span>{author.official ? '官方站长内容' : '虚拟人物'} · {story.stage}</span></div>
      <Link href={`/topics/${story.topic}`}>{topicById(story.topic)?.name}</Link>
    </header>
    <div className="story-card-copy">
      <span className={`community-kind community-kind-${story.kind}`}>{storyKindNames[story.kind]}</span>
      {!!story.updates?.length && <span className="community-update-badge">有后续</span>}
      <h3><Link href={href}>{story.title}</Link></h3>
      <p>{story.summary}</p>
    </div>
    <footer className="community-card-actions">
      <span><time>{story.publishedAt}</time> · {story.comments.length} 条讨论</span>
      {!story.official && demo.enabled && demo.canInteract && <div>
        <button type="button" aria-pressed={reaction === 'like'} onClick={() => demo.react(key, 'like')}>有用 {story.likeCount + (reaction === 'like' ? 1 : 0)}</button>
        <button type="button" aria-pressed={bookmarked} onClick={() => demo.toggleBookmark(key)}>{bookmarked ? '已收藏' : '收藏'}</button>
      </div>}
      {!story.official && demo.enabled && !demo.canInteract && <small>访客只读 · 选择人物可互动</small>}
      {story.official && !demo.enabled && <LocalBookmark id={story.id} />}
      {story.official && <Link href={href}>阅读站长原文 →</Link>}
    </footer>
  </article>;
}
