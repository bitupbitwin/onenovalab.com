import type { Metadata } from 'next';
import { PagePlaceholder } from '@/features/shared/PagePlaceholder';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.downloads.title,
  description: messages.downloads.subtitle,
};

export default function DownloadsPage() {
  return (
    <PagePlaceholder
      title={messages.downloads.title}
      subtitle={messages.downloads.subtitle}
      body={messages.downloads.placeholder}
    />
  );
}
