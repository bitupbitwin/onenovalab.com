import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findProduct } from '@/features/product/catalog';
import { ChecksumRow } from '@/features/download/ChecksumRow';
import {
  downloadHref,
  downloadableProducts,
  formatBytes,
  releasesFor,
  type Release,
} from '@/features/download/releases';
import { messages } from '@/messages/zh-CN';

type Params = { slug: string };

// 只渲染 generateStaticParams 列出的路径，其余一律 404。
// 否则扫描器请求 /downloads/.env 之类的路径会被当场渲染并写进 ISR 缓存
// （2026-09 线上事故中实际观察到数十个此类缓存文件）。
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return downloadableProducts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const product = findProduct(slug);
  if (!product) return { title: messages.common.notFoundTitle };
  return {
    title: `下载 ${product.displayName}`,
    description: `${product.displayName}（${product.name}）安装包下载，含版本号、文件大小与 SHA-256 校验值。`,
  };
}

/**
 * 产品下载页。
 *
 * 下载按钮指向 API 的 /api/v1/downloads/assets/{slug}/{version}/{fileName}，由后端 302 到 OSS 短时效
 * 签名 URL —— 字节流不经过 ECS（ADR-0010）。前端不接触 OSS 地址。
 *
 * 没有登记安装包时如实说明，不显示占位版本号（产品注册表 §5）。
 */
export default async function ProductDownloadPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const product = findProduct(slug);

  if (!product) {
    notFound();
  }

  const releases = releasesFor(slug);
  const latest = releases[0];
  const history = releases.slice(1);

  return (
    <article className="mx-auto max-w-[var(--on-layout-content)] px-4 py-12 sm:px-6 sm:py-16">
      <Link
        href="/downloads"
        className="text-muted hover:text-fg on-numeric inline-flex items-center gap-1 text-xs transition-colors"
      >
        <span aria-hidden="true">←</span>
        {messages.downloads.backToDownloads}
      </Link>

      <header className="mt-4 flex flex-col gap-3">
        <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">
          {product.displayName}
        </h1>
        <p className="on-numeric text-muted text-sm">{product.name}</p>
        <p className="max-w-2xl text-lg leading-relaxed">{product.problem}</p>
        <Link
          href={`/products/${product.slug}`}
          className="text-brand w-fit text-sm font-medium hover:underline"
        >
          {messages.productCard.viewDetail} →
        </Link>
      </header>

      {latest ? (
        <>
          <ReleaseCard release={latest} primary />
          {history.length > 0 && (
            <section className="mt-10">
              <h2 className="text-base font-semibold">{messages.downloads.history}</h2>
              <div className="mt-4 flex flex-col gap-3">
                {history.map((release) => (
                  <ReleaseCard key={release.version} release={release} />
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="border-line mt-10 flex flex-col gap-2 rounded-[var(--radius-lg)] border border-dashed p-8">
          <p className="font-medium">{messages.downloads.noRelease}</p>
          <p className="text-muted text-sm">{messages.downloads.noReleaseDetail}</p>
        </div>
      )}
    </article>
  );
}

function ReleaseCard({ release, primary }: { release: Release; primary?: boolean }) {
  return (
    <section
      className={[
        'border-line bg-surface rounded-[var(--radius-lg)] border p-6',
        primary ? 'mt-10' : '',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          {primary && <p className="on-eyebrow on-eyebrow-cjk">{messages.downloads.latest}</p>}
          <p className="on-numeric text-2xl font-semibold">{release.version}</p>
          <p className="on-numeric text-muted text-xs">
            {release.platform} · {release.releasedAt} · {formatBytes(release.sizeBytes)}
          </p>
        </div>

        <a
          href={downloadHref(release)}
          className="bg-impact text-impact-contrast on-impact-target inline-flex h-11 items-center rounded-[var(--radius-md)] px-6 text-[0.9375rem] font-semibold"
        >
          {messages.downloads.downloadFor.replace('{platform}', release.platform)}
        </a>
      </div>

      <dl className="border-line mt-5 flex flex-col gap-2.5 border-t pt-5 text-xs">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <dt className="text-muted w-20 shrink-0">{messages.downloads.fileName}</dt>
          <dd className="on-numeric break-all">{release.fileName}</dd>
        </div>
        {release.requirements && (
          <div className="flex flex-wrap items-baseline gap-x-3">
            <dt className="text-muted w-20 shrink-0">{messages.downloads.requirements}</dt>
            <dd>{release.requirements}</dd>
          </div>
        )}
        <ChecksumRow sha256={release.sha256} fileName={release.fileName} />
        {release.notes && (
          <div className="flex flex-wrap items-baseline gap-x-3">
            <dt className="text-muted w-20 shrink-0">{messages.downloads.notes}</dt>
            <dd className="leading-relaxed">{release.notes}</dd>
          </div>
        )}
      </dl>

      <p className="text-muted mt-4 text-xs">{messages.downloads.verifyHint}</p>
    </section>
  );
}
