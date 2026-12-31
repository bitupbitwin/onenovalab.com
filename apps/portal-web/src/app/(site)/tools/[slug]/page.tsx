import Link from "next/link";
import { ButtonLink } from "@/features/shared/Button";
import type { Metadata } from "next";
import { latestByPlatform } from "@/features/download/releases";
import { notFound } from "next/navigation";
import { MortgageCalculator } from "@/features/tools/mortgage-planner/MortgageCalculator";
import { DeepQuestionTool } from "@/features/tools/deep-question/DeepQuestionTool";
import { AIModelHubTool } from "@/features/tools/ai-model-hub/AIModelHubTool";
import { FreshParentsTool } from "@/features/tools/fresh-parents/FreshParentsTool";
import { PetForgeTool } from "@/features/tools/pet-forge/PetForgeTool";
import { StockPilotOverview } from "@/features/tools/stock-pilot/StockPilotOverview";
import { availableQuestions, bankStats } from "@/features/tools/fresh-parents/questions";
import { slimCategories } from "@/features/tools/deep-question/categories";
import { messages } from "@/messages/zh-CN";
import { integrationDefinitions, type IntegrationSlug } from "@/features/integrations/catalog";
import { IntegrationCredit } from "@/features/integrations/IntegrationCredit";
import IntegratedTool from "@/features/integrations/IntegratedTool";

/**
 * 在线工具承载页。
 *
 * 「打开网页就能用」的产品走这条路由；需要下载的走 /downloads。
 * 同一个产品可以两者都有（产品注册表用 platforms 位标志表达，不建两条记录）。
 *
 * 每个工具是独立的客户端组件，按路由自动代码分割，互不进对方的包体，
 * 也都不进首页包体（设计规范 §7.2：单个 Demo ≤ 30 KB gz）。
 */

const TOOLS = {
  ...Object.fromEntries(
    integrationDefinitions.map((p) => [
      p.slug,
      { slug: p.slug, title: p.displayName, subtitle: p.blurb, privacy: p.privacy },
    ]),
  ),
  [messages.tools.mortgagePlanner.slug]: messages.tools.mortgagePlanner,
  [messages.tools.deepQuestion.slug]: messages.tools.deepQuestion,
  [messages.tools.aiModelHub.slug]: messages.tools.aiModelHub,
  [messages.tools.freshParents.slug]: messages.tools.freshParents,
  [messages.tools.petForge.slug]: messages.tools.petForge,
  [messages.tools.stockPilot.slug]: messages.tools.stockPilot,
  [messages.tools.shanghaiMap.slug]: messages.tools.shanghaiMap,
} as const;

type Params = { slug: string };

// 只渲染 generateStaticParams 列出的路径，其余一律 404。
// 否则扫描器请求 /downloads/.env 之类的路径会被当场渲染并写进 ISR 缓存
// （2026-09 线上事故中实际观察到数十个此类缓存文件）。
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return Object.keys(TOOLS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = TOOLS[slug as keyof typeof TOOLS];
  if (!tool) return { title: messages.common.notFoundTitle };
  if (slug === 'fresh-parents') return {
    title: '迎接宝宝 · 新手父母', description: '按待产准备、住院期间和出院回家整理清单与生活记录。',
    alternates: { canonical: '/tools/fresh-parents' },
  };
  return { title: tool.title, description: tool.subtitle };
}

export default async function ToolPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const tool = TOOLS[slug as keyof typeof TOOLS];

  if (!tool) {
    notFound();
  }

  // 直接进入清单或答题页时，页签与标题共用一行，介绍保留在产品详情和搜索摘要中。
  if (slug === messages.tools.freshParents.slug) {
    return (
      <section className="site-page tool-page">
        <FreshParentsSection />
      </section>
    );
  }

  // 同一个产品还有安装包时（如房贷计算器的 Android 版），在标题下提一句，下载在详情页里
  const apps = latestByPlatform(slug);

  return (
    <section className="site-page tool-page">
      {/* 「←」是回到上一级：工具页的上一级是产品中心，不是同一产品的详情页（ADR-0021） */}
      <ButtonLink href="/products" variant="ghost" size="sm" className="tool-back">
        <span aria-hidden="true">←</span>
        {messages.products.backToProducts}
      </ButtonLink>

      <div className="tool-intro">
        <h1 className="on-heading-cjk text-2xl font-bold sm:text-[1.75rem]">{tool.title}</h1>
        <p className="text-muted text-sm sm:text-[0.9375rem]">{tool.subtitle}</p>
        <p className="text-muted on-numeric text-xs">{tool.privacy}</p>
        {apps.length > 0 && (
          <p className="text-muted max-w-2xl text-sm">
            {messages.products.alsoApp.replace("{platforms}", apps.map((release) => release.platform).join(" / "))}
            <Link href={`/products/${slug}#download`} className="text-brand font-medium hover:underline">
              {messages.productCard.learnAndDownload} →
            </Link>
          </p>
        )}
      </div>

      <div className="mt-3 sm:mt-4">
        {integrationDefinitions.some((p) => p.slug === slug) && <IntegratedTool slug={slug as IntegrationSlug} />}
        {slug === messages.tools.mortgagePlanner.slug && <MortgageCalculator />}
        {/* 题库留在服务端，这里只把精简的分类列表传给客户端 */}
        {slug === messages.tools.deepQuestion.slug && <DeepQuestionTool categories={slimCategories()} />}
        {slug === messages.tools.aiModelHub.slug && <AIModelHubTool />}
        {slug === messages.tools.petForge.slug && <PetForgeTool />}
        {slug === messages.tools.stockPilot.slug && <StockPilotOverview />}
        {/* 独立的静态页（Leaflet + 天地图），iframe 隔离其脚本与样式，不进站点包体 */}
        {slug === messages.tools.shanghaiMap.slug && (
          <iframe
            src="/tools-static/shanghai-map/index.html"
            title={messages.tools.shanghaiMap.frameTitle}
            allow="geolocation"
            loading="lazy"
            className="border-line h-[75vh] min-h-[480px] w-full rounded-[var(--radius-lg)] border"
          />
        )}
      </div>
      <IntegrationCredit slug={slug} />
    </section>
  );
}

/**
 * 题库的分类与题量在服务端算好再传下去，整份题库不进浏览器。
 *
 * 「尚未审核」的数量走 bankStats() 实时统计，不写死 ——
 * 审核推进后页面上的数字会自己变。
 */
function FreshParentsSection() {
  const all = availableQuestions();
  const stats = bankStats();
  const counts = new Map<string, number>();
  for (const q of all) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);

  return (
    <FreshParentsTool
      categories={[...counts].map(([name, count]) => ({ name, count }))}
      total={all.length}
      pending={stats.pending}
    />
  );
}
