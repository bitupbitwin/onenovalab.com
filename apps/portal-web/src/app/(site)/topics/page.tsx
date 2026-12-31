import { TopicDirectory } from '@/features/space/Modules';

export const metadata = {
  title: '主题广场',
  description: '按生活主题发现经历、清单和工具，挑选自己的常用模块。',
  alternates: { canonical: '/topics' },
};

export default function Topics() {
  return <div className="site-page space-page"><TopicDirectory /></div>;
}
