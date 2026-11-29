import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ModuleFrame } from '@/features/learn/ModuleFrame';
import { messages } from '@/messages/zh-CN';

type Params = { module: string };

function findModule(slug: string) {
  return messages.learnModules.find((item) => item.slug === slug);
}

// 只渲染 generateStaticParams 列出的路径，其余一律 404。
// 否则扫描器请求 /downloads/.env 之类的路径会被当场渲染并写进 ISR 缓存
// （2026-09 线上事故中实际观察到数十个此类缓存文件）。
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return messages.learnModules.map((item) => ({ module: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { module: slug } = await params;
  const found = findModule(slug);

  if (!found) {
    return { title: messages.common.notFoundTitle };
  }

  return { title: found.title, description: found.blurb };
}

export default async function LearnModulePage({ params }: { params: Promise<Params> }) {
  const { module: slug } = await params;
  const found = findModule(slug);

  if (!found) {
    notFound();
  }

  return <ModuleFrame module={found} />;
}
