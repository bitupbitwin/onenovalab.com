import Link from 'next/link';
import { ButtonLink } from '@/features/shared/Button';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StatusPill } from '@/features/product/EntryCard';
import { SceneSymbol, sceneStyle } from '@/features/product/SceneMark';
import {
  allProducts,
  containerName,
  downloadHrefOf,
  externalOf,
  findProduct,
  findScene,
  isLive,
  toolHrefOf,
} from '@/features/product/catalog';
import { ProductGallery } from '@/features/product/ProductGallery';
import { ProductIntroduction } from '@/features/product/ProductIntroduction';
import { mediaFor } from '@/features/product/media';
import { clientEnv } from '@/lib/env';
import { messages } from '@/messages/zh-CN';

type Params = { slug: string };

// 只渲染 generateStaticParams 列出的路径，其余一律 404。
// 否则扫描器请求 /downloads/.env 之类的路径会被当场渲染并写进 ISR 缓存
// （2026-09 线上事故中实际观察到数十个此类缓存文件）。
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return allProducts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const product = findProduct(slug);
  if (!product) return { title: messages.common.notFoundTitle };
  return { title: `${product.displayName}（${product.name}）`, description: product.problem };
}

/**
 * 产品详情页。
 *
 * 在线可用的产品用「浏览器窗口」容器展示，地址栏显示真实路径 —— 设计规范 §7.2：
 * Web 是六类容器里唯一允许内嵌交互的，但产品页只做入口，真正的工具在 /tools 下，
 * 这样工具的包体不会进产品页的首屏。
 */
export default async function ProductDetailPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const product = findProduct(slug);

  if (!product) {
    notFound();
  }

  const live = isLive(product);
  const tool = toolHrefOf(product);
  const download = downloadHrefOf(product);
  const external = externalOf(product);
  const media = mediaFor(product.slug);
  const host = new URL(clientEnv.NEXT_PUBLIC_SITE_URL).host;

  return (
    <article className="mx-auto max-w-[var(--on-layout-content)] px-4 py-12 sm:px-6 sm:py-16">
      <ButtonLink href="/products">
        <span aria-hidden="true">←</span>
        {messages.products.backToProducts}
      </ButtonLink>

      <header className="mt-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">
            {product.displayName}
          </h1>
          <StatusPill live={live} />
        </div>
        <p className="on-numeric text-muted text-sm">{product.name}</p>

        <div className="flex flex-col gap-1.5">
          <p className="on-eyebrow on-eyebrow-cjk">{messages.productCard.solves}</p>
          <p className="max-w-2xl text-lg leading-relaxed">{product.problem}</p>
        </div>

        <p className="text-muted max-w-2xl">{product.blurb}</p>

        {/* 所在场景（ADR-0017）：从详情页回到同一类的其他工具 */}
        <ul className="flex flex-wrap gap-2" aria-label={messages.productCard.scenesLabel}>
          {product.scenes.map((code) => {
            const scene = findScene(code);
            return (
              scene && (
                <li key={code} style={sceneStyle(scene)}>
                  <Link href={'/products?scene=' + code} className="on-scene-chip">
                    <SceneSymbol scene={scene} className="on-scene-symbol-dot" />
                    {scene.name}
                  </Link>
                </li>
              )
            );
          })}
        </ul>

        <ul className="flex flex-wrap gap-2" aria-label={messages.products.formLabel}>
          {product.containers.map((code) => (
            <li
              key={code}
              className="border-line on-numeric text-muted rounded-[var(--radius-full)] border px-3 py-1 text-xs"
            >
              {containerName(code)}
            </li>
          ))}
        </ul>
      </header>

      {tool ? (
        <section className="mt-10">
          {/* 浏览器窗口容器：地址栏显示真实路径（设计规范 §7.2） */}
          <div className="border-line bg-surface overflow-hidden rounded-[var(--radius-lg)] border">
            <div className="border-line bg-subtle flex items-center gap-3 border-b px-4 py-2.5">
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="bg-line size-2.5 rounded-[var(--radius-full)]" />
                <span className="bg-line size-2.5 rounded-[var(--radius-full)]" />
                <span className="bg-line size-2.5 rounded-[var(--radius-full)]" />
              </span>
              <span className="border-line bg-surface on-numeric text-muted flex-1 truncate rounded-[var(--radius-full)] border px-3 py-1 text-[0.6875rem]">
                {host}
                {tool}
              </span>
            </div>

            <div className="flex flex-col items-start gap-4 p-8">
              <p className="text-muted text-sm">{messages.products.runInBrowser}</p>
              <Link
                href={tool}
                className="bg-impact text-impact-contrast on-impact-target inline-flex h-11 items-center rounded-[var(--radius-md)] px-6 text-[0.9375rem] font-semibold"
              >
                {messages.productCard.useNow}
              </Link>
            </div>
          </div>
        </section>
      ) : download ? (
        <section className="border-line bg-surface mt-10 flex flex-col items-start gap-4 rounded-[var(--radius-lg)] border p-8">
          <p className="text-muted text-sm">{messages.products.installLocally}</p>
          <Link
            href={download}
            className="bg-impact text-impact-contrast on-impact-target inline-flex h-11 items-center rounded-[var(--radius-md)] px-6 text-[0.9375rem] font-semibold"
          >
            {messages.productCard.download}
          </Link>
        </section>
      ) : external ? (
        <section className="border-line bg-surface mt-10 flex flex-col items-start gap-4 rounded-[var(--radius-lg)] border p-8">
          <p className="text-muted text-sm">
            {(external.ownSubsite ? messages.products.subsiteNotice : messages.products.externalNotice)
              .replace('{name}', external.name)
              .replace('{host}', new URL(external.href).host)}
          </p>
          <a
            href={external.href}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-impact text-impact-contrast on-impact-target inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-md)] px-6 text-[0.9375rem] font-semibold"
          >
            {external.ownSubsite
              ? messages.productCard.openSubsite
              : messages.productCard.goExternal.replace('{name}', external.name)}
            <span aria-hidden="true">↗</span>
          </a>
        </section>
      ) : (
        <p className="border-line text-muted mt-10 rounded-[var(--radius-lg)] border border-dashed p-8 text-sm">
          {messages.products.plannedNotice}
        </p>
      )}

      {/* 既能在线用又有安装包（如房贷计算器）：在线入口之外，再给下载入口 */}
      {tool && download && (
        <section className="border-line bg-surface mt-4 flex flex-col items-start gap-4 rounded-[var(--radius-lg)] border p-8">
          <p className="text-muted text-sm">{messages.products.alsoInstallable}</p>
          <ButtonLink href={download}>{messages.productCard.download}</ButtonLink>
        </section>
      )}

      <ProductIntroduction slug={product.slug} />
      {media && <ProductGallery media={media} />}
    </article>
  );
}
