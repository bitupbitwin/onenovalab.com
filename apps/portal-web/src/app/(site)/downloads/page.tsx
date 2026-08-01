import Link from 'next/link';
import type { Metadata } from 'next';
import { containerName } from '@/features/product/catalog';
import { downloadableProducts, latestRelease } from '@/features/download/releases';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.downloads.title,
  description: messages.downloads.subtitle,
};

/**
 * 下载中心。
 *
 * 列出需要安装才能用的产品（桌面软件、移动应用、浏览器扩展）。
 * 已登记安装包的显示版本与发布日期，未登记的明确写「还没有发布安装包」——
 * 不放占位版本号（产品注册表 §5）。
 */
export default function DownloadsPage() {
  const products = downloadableProducts();

  return (
    <section className="mx-auto max-w-[var(--on-layout-content)] px-4 py-16 sm:px-6 sm:py-20">
      <div className="flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">{messages.downloads.eyebrow}</p>
        <h1 className="on-heading-cjk text-3xl font-semibold sm:text-4xl">
          {messages.downloads.title}
        </h1>
        <p className="text-muted max-w-2xl text-lg">{messages.downloads.subtitle}</p>
        <p className="text-muted on-numeric text-xs">{messages.downloads.cdnNote}</p>
      </div>

      <p className="text-muted on-numeric mt-8 text-xs">
        {products.length} {messages.downloads.countSuffix}
      </p>

      <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {products.map((product) => {
          const release = latestRelease(product.slug);
          return (
            <li key={product.slug}>
              <Link
                href={`/downloads/${product.slug}`}
                className="border-line bg-surface on-lift on-corner flex h-full flex-col gap-3 rounded-[var(--radius-lg)] border p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-lg font-semibold tracking-tight">
                      {product.displayName}
                    </span>
                    <span className="on-numeric text-muted text-[0.6875rem]">{product.name}</span>
                  </div>
                  <ul className="flex shrink-0 flex-wrap justify-end gap-1">
                    {product.containers
                      .filter((c) => c !== 'online')
                      .map((c) => (
                        <li
                          key={c}
                          className="border-line on-numeric text-muted rounded-[var(--radius-full)] border px-2 py-0.5 text-[0.625rem]"
                        >
                          {containerName(c)}
                        </li>
                      ))}
                  </ul>
                </div>

                <p className="text-muted flex-1 text-sm">{product.problem}</p>

                <div className="border-line on-numeric border-t pt-3 text-xs">
                  {release ? (
                    <span>
                      {messages.downloads.latest} {release.version}
                      <span className="text-muted"> · {release.releasedAt}</span>
                    </span>
                  ) : (
                    <span className="text-muted">{messages.downloads.noRelease}</span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
