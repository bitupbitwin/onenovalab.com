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
import {
  downloadHref,
  formatBytes,
  latestByPlatform,
  type Release,
} from '@/features/download/releases';
import { messages } from '@/messages/zh-CN';
import { IntegrationCredit } from '@/features/integrations/IntegrationCredit';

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
  // 要下载安装的产品：下载就在本页（ADR-0021），不再跳去下载详情页
  const releases = downloadHrefOf(product) ? latestByPlatform(product.slug) : [];
  const external = externalOf(product);
  const media = mediaFor(product.slug);

  return (
    <article className="site-page">
      <ButtonLink href="/products" variant="ghost" size="sm" className="detail-back">
        <span aria-hidden="true">←</span>
        {messages.products.backToProducts}
      </ButtonLink>

      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="on-heading-cjk text-2xl font-semibold sm:text-3xl">
            {product.displayName}
          </h1>
          {!live && <StatusPill live={false} />}
        </div>

        <p className="max-w-4xl text-base leading-relaxed">{product.problem}</p>

        <p className="text-muted max-w-4xl text-sm">{product.blurb}</p>

        {/* 所在场景（ADR-0017）：从详情页回到同一类的其他工具 */}
        <div className="flex flex-wrap items-center gap-2">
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
        </div>
      </header>

      {tool || releases.length > 0 || external ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {tool && (
            <Link
              href={tool}
              className="bg-impact text-impact-contrast on-impact-target inline-flex h-11 items-center rounded-[var(--radius-md)] px-6 text-[0.9375rem] font-semibold"
            >
              {messages.productCard.useNow}
            </Link>
          )}
          {/* 跳到本页下方的「下载与安装」：安装步骤和按钮放在一起，免得下完不会装 */}
          {releases.length > 0 &&
            (tool ? (
              <ButtonLink href="#download">{messages.products.install}</ButtonLink>
            ) : (
              <a
                href="#download"
                className="bg-impact text-impact-contrast on-impact-target inline-flex h-11 items-center rounded-[var(--radius-md)] px-6 text-[0.9375rem] font-semibold"
              >
                {messages.products.install}
              </a>
            ))}
          {!tool && releases.length === 0 && external && (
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
          )}
        </div>
      ) : (
        <p className="border-line text-muted mt-4 rounded-[var(--radius-lg)] border border-dashed p-4 text-sm">
          {messages.products.plannedNotice}
        </p>
      )}

      {/* 站外推荐与开源改编的子站：来源与协议必须写明，这一句保留 */}
      {!tool && releases.length === 0 && external && (
        <p className="text-muted mt-3 max-w-2xl text-sm">
          {(external.ownSubsite ? messages.products.subsiteNotice : messages.products.externalNotice)
            .replace('{name}', external.name)
            .replace('{host}', new URL(external.href).host)}
        </p>
      )}

      <ProductIntroduction slug={product.slug} />
      <IntegrationCredit slug={product.slug} showGuide />
      {media && <ProductGallery media={media} />}
      {releases.length > 0 && <DownloadSection slug={product.slug} releases={releases} />}
    </article>
  );
}

/**
 * 详情页里的下载：先看完介绍和截图，再在这里下载（ADR-0021）。
 * 只放每个平台的最新版；SHA-256 与历史版本留在下载详情页，这里给一个入口。
 */
function DownloadSection({ slug, releases }: { slug: string; releases: readonly Release[] }) {
  const text = messages.products;
  return (
    <section id="download" className="mt-6 scroll-mt-24" aria-labelledby="download-heading">
      <h2 id="download-heading" className="on-heading-cjk text-xl font-semibold">
        {text.downloadTitle}
      </h2>
      <div className="mt-5 flex flex-col gap-3">
        {releases.map((release) => (
          <div
            key={release.platform}
            className="border-line bg-surface flex flex-col gap-3 rounded-[var(--radius-lg)] border p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <p className="font-semibold">
                  {text.platformEdition.replace('{platform}', release.platform)}
                  <span className="on-numeric text-muted ml-2 text-sm font-normal">
                    {release.version}
                  </span>
                </p>
                <p className="on-numeric text-muted text-xs">
                  {[release.releasedAt, formatBytes(release.sizeBytes), release.requirements]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <a
                href={downloadHref(release)}
                className="bg-impact text-impact-contrast on-impact-target inline-flex h-11 items-center rounded-[var(--radius-md)] px-6 text-[0.9375rem] font-semibold"
              >
                {messages.downloads.downloadFor.replace('{platform}', release.platform)}
              </a>
            </div>
            {release.notes && <p className="text-muted text-sm leading-relaxed">{release.notes}</p>}
          </div>
        ))}
      </div>
      <Link
        href={`/downloads/${slug}`}
        className="text-brand mt-3 inline-block text-sm font-medium hover:underline"
      >
        {text.checksumAndHistory} →
      </Link>
    </section>
  );
}
