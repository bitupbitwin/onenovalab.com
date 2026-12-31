import { notFound } from 'next/navigation';
import { publicStories, storyById } from '@/features/community/content';
import { StoryDetail } from '@/features/community/StoryDetail';
import { DemoSwitch } from '@/features/demo/DemoSwitch';
import { CommunityTabs } from '@/features/community/Journal';
import { isCommunityDemoEnabled } from '@/features/demo/config';

export function generateStaticParams() {
  return publicStories().map(story => ({ story: story.id }));
}
type Props = { params: Promise<{ story: string }> };
export async function generateMetadata({ params }: Props) {
  const id = (await params).story;
  const story = storyById(id);
  if (!story && !isCommunityDemoEnabled) notFound();
  return story
    ? { title: story.title, description: story.summary, robots: story.official ? undefined : { index: false, follow: false } }
    : { title: '本机演示分享', robots: { index: false, follow: false } };
}
export default async function Page({ params }: Props) {
  const id = (await params).story;
  const story = storyById(id);
  if (!story && !isCommunityDemoEnabled) notFound();
  return <div className="site-page community-page"><DemoSwitch /><CommunityTabs current="stories" /><StoryDetail story={story} storyId={id} /></div>;
}
