import Link from 'next/link';
import { ButtonLink } from '@/features/shared/Button';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProgressSync, SyncStatus, SyncedFrame } from '@/features/owner/ProgressSync';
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
 * sandbox 默认只给 allow-scripts：模块跑在不透明源里，脚本能执行，但碰不到主站的任何东西。
 *
 * persistProgress 的模块额外给 allow-same-origin，让 localStorage 能跨刷新保存学习进度。
 * ⚠ allow-scripts + allow-same-origin 等于不再隔离：模块脚本能访问主站同源的
 *   localStorage，也能访问非 HttpOnly 的 cookie。只能给自己写的、不加载外部脚本的模块开。
 *   模块的存储键不能和主站的 on- 前缀冲突。
 *   唯一例外是第三方的多帕速算（ADR-0017）：原样收录前逐文件审过，无网络请求、无外部脚本、
 *   不碰 parent，存储键都以 dopa-drill 开头。升级它的文件时必须按 ADR 重新审一遍。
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

  // 站长登录后同步进度（ADR-0019）；没有 progressKeys 的模块 ProgressSync 什么都不做
  const progressKeys = ('progressKeys' in found && found.progressKeys) || [];

  return (
    <ProgressSync slug={found.slug} keys={progressKeys}>
      {/* 极窄返回条：模块页没有全站导航，这是唯一的出口 */}
      <header className="border-line bg-canvas flex h-11 shrink-0 items-center gap-3 border-b px-4 sm:px-6">
        <ButtonLink href="/learn" size="sm" className="shrink-0">
          <span aria-hidden="true">←</span>
          {messages.learn.backToLearn}
        </ButtonLink>
        <span className="bg-line h-3.5 w-px shrink-0" aria-hidden="true" />
        <h1 className="on-heading-cjk truncate text-sm font-medium">{found.title}</h1>
        {/* 第三方作品：窄屏放不下整句署名，至少保留「收录」标记，完整署名在悬停与学习列表页 */}
        {'credit' in found && (
          <span
            className="text-muted hidden min-w-0 truncate text-[0.6875rem] sm:inline"
            title={found.credit}
          >
            {found.credit}
          </span>
        )}
        {'credit' in found && found.slug !== 'evolution-of-trust' && (
          <span
            className="border-line-strong text-muted shrink-0 rounded-[var(--radius-full)] border border-dashed px-2 text-[0.6875rem] sm:hidden"
            title={found.credit}
          >
            {messages.productCard.originCurated}
          </span>
        )}
        <span className="ml-auto" />
        <SyncStatus />
        {found.slug === 'evolution-of-trust' && (
          <a href="/open-source/evolution-of-trust/NOTICE.txt" target="_blank" rel="noopener noreferrer" className="text-muted shrink-0 text-xs underline">
            <span className="sm:hidden">来源</span><span className="hidden sm:inline">来源与许可</span>
          </a>
        )}
        <Link
          href="/"
          className={`text-muted hover:text-fg shrink-0 text-xs font-semibold tracking-tight transition-colors ${found.slug === 'evolution-of-trust' ? 'hidden sm:inline' : ''}`}
        >
          {messages.brand.name}
        </Link>
      </header>

      <SyncedFrame
        id="module"
        src={found.entry}
        title={`${found.title} — ${messages.learn.frameLabel}`}
        sandbox={[
          'allow-scripts',
          'persistProgress' in found && found.persistProgress && 'allow-same-origin',
          'allowPopups' in found && found.allowPopups && 'allow-popups allow-popups-to-escape-sandbox',
        ]
          .filter(Boolean)
          .join(' ')}
        className="min-h-0 w-full flex-1 border-0"
      />
    </ProgressSync>
  );
}
