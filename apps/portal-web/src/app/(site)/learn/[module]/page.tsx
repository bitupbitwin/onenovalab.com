import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { messages } from '@/messages/zh-CN';

/**
 * Learn 模块承载页。
 *
 * 移植三阶段的**第一阶段**（产品注册表 §2）：原样移植，接入导航壳。
 *
 * 为什么用 iframe 而不是把 HTML 内联进 React：
 *   1. 这些模块用了内联 <script> / <style> 与内联事件处理器。主站将来上严格 CSP 时，
 *      iframe 让它们成为独立文档，不会逼着主站开 'unsafe-inline'。
 *   2. 它们自带完整 CSS，内联会和站点设计系统互相污染。
 *   3. 「原样移植」意味着源文件一个字节都不改 —— 改了就不叫原样。
 *
 * sandbox 只给 allow-scripts，不给 allow-same-origin：
 * 模块经实测不使用 localStorage / cookie / postMessage，
 * 因此可以跑在不透明源里 —— 脚本能执行，但碰不到主站的任何东西。
 */

type Params = { module: string };

function findModule(slug: string) {
  return messages.learnModules.find((item) => item.slug === slug);
}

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

  return (
    <div className="mx-auto flex max-w-[var(--on-layout-wide)] flex-col gap-4 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/learn"
            className="text-muted hover:text-fg on-numeric inline-flex w-fit items-center gap-1 text-xs transition-colors"
          >
            <span aria-hidden="true">←</span>
            {messages.learn.backToLearn}
          </Link>
          <h1 className="on-heading-cjk text-xl font-semibold sm:text-2xl">{found.title}</h1>
        </div>

        {/* 模块本身是完整页面，全屏打开往往比嵌在框里好用 */}
        <a
          href={found.entry}
          target="_blank"
          rel="noreferrer"
          className="text-brand on-numeric inline-flex items-center gap-1 text-xs hover:underline"
        >
          {messages.learn.openInNewTab}
          <span aria-hidden="true">↗</span>
        </a>
      </div>

      <iframe
        src={found.entry}
        title={`${found.title} — ${messages.learn.frameLabel}`}
        sandbox="allow-scripts"
        className="border-line bg-surface h-[calc(100dvh-13rem)] min-h-[32rem] w-full rounded-[var(--radius-lg)] border"
      />
    </div>
  );
}
