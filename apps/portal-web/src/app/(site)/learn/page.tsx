import type { Metadata } from 'next';
import { PagePlaceholder } from '@/features/shared/PagePlaceholder';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.learn.title,
  description: messages.learn.subtitle,
};

export default function LearnPage() {
  return (
    <PagePlaceholder
      title={messages.learn.title}
      subtitle={messages.learn.subtitle}
      body={messages.learn.comingSoonBody}
    />
  );
}
