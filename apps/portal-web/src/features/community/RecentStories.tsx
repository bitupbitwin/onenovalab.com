'use client';

import { useDemo } from '@/features/demo/DemoProvider';
import { StoryCard } from './StoryCard';

export function RecentStories() {
  const demo = useDemo();
  const shares = [...demo.allStories].sort((a, b) => Number(!!a.official) - Number(!!b.official) || b.publishedAt.localeCompare(a.publishedAt)).slice(0, 5);
  return <div className="community-home-story-grid">{shares.map(story => <StoryCard key={story.id} story={story} />)}</div>;
}
