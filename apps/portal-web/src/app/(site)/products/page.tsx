import type { Metadata } from 'next';
import { PagePlaceholder } from '@/features/shared/PagePlaceholder';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.products.title,
  description: messages.products.subtitle,
};

export default function ProductsPage() {
  return (
    <PagePlaceholder
      title={messages.products.title}
      subtitle={messages.products.subtitle}
      body={messages.products.placeholder}
    />
  );
}
