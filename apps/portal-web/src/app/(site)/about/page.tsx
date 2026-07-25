import { PagePlaceholder } from '@/features/shared/PagePlaceholder';
import { messages } from '@/messages/zh-CN';

export default function AboutPage() {
  return (
    <PagePlaceholder
      title={`关于 ${messages.brand.name}`}
      subtitle={messages.brand.tagline}
      body="品牌故事与开发者介绍由后台内容驱动。"
    />
  );
}
