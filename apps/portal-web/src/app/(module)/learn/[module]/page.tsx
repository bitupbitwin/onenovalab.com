import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { messages } from '@/messages/zh-CN';

/**
 * Learn 模块承载页（全屏）。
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
 * 模块跑在不透明源里 —— 脚本能执行，但碰不到主站的任何东西。
 * 部分模块用 localStorage 记进度，但都包了 try/catch：在沙箱里读写失败会静默跳过，
 * 模块照常可用，只是进度不跨刷新保存。
 * allowPopups 的模块额外允许在新标签页打开外链（如百花谱跳转图片搜索）。
 *
 * 布局走 (module) 路由组，不套 SiteShell：模块占满整屏，页面本身不滚动，
 * 滚动条只有模块自己那一条。
 */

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

  return (
    <>
      {/* 极窄返回条：模块页没有全站导航，这是唯一的出口 */}
      <header className="border-line bg-canvas flex h-11 shrink-0 items-center gap-3 border-b px-4 sm:px-6">
        <Link
          href="/learn"
          className="text-muted hover:text-fg on-numeric inline-flex shrink-0 items-center gap-1.5 text-xs transition-colors"
        >
          <span aria-hidden="true">←</span>
          {messages.learn.backToLearn}
        </Link>
        <span className="bg-line h-3.5 w-px shrink-0" aria-hidden="true" />
        <h1 className="on-heading-cjk truncate text-sm font-medium">{found.title}</h1>
        <Link
          href="/"
          className="text-muted hover:text-fg ml-auto shrink-0 text-xs font-semibold tracking-tight transition-colors"
        >
          {messages.brand.name}
        </Link>
      </header>

      <iframe
        id="module"
        src={found.entry}
        title={`${found.title} — ${messages.learn.frameLabel}`}
        sandbox={
          'allowPopups' in found && found.allowPopups
            ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox'
            : 'allow-scripts'
        }
        className="min-h-0 w-full flex-1 border-0"
      />
    </>
  );
}
