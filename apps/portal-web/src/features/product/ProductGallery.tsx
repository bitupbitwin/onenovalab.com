'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { imageSrc, type ProductMedia } from './media';

/**
 * 产品截图与演示视频。
 *
 * 缩略图懒加载 800 宽 WebP，点击后在 <dialog> 里看 1600 宽大图，
 * 支持左右键切换、Esc 关闭（<dialog> 原生行为）。
 * 视频 preload="none"：不点播放就不下载，服务器 3 Mbps 带宽留给页面本身。
 */
export function ProductGallery({ media }: { media: ProductMedia }) {
  const t = messages.productMedia;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const images = media.images;
  const steps = media.layout === 'steps';

  const show = useCallback((index: number) => {
    setOpen(index);
    dialogRef.current?.showModal();
  }, []);

  const move = useCallback(
    (delta: number) => setOpen((i) => (i === null ? i : (i + delta + images.length) % images.length)),
    [images.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
    };
    const onClose = () => setOpen(null);
    dialog.addEventListener('keydown', onKey);
    dialog.addEventListener('close', onClose);
    return () => {
      dialog.removeEventListener('keydown', onKey);
      dialog.removeEventListener('close', onClose);
    };
  }, [move]);

  const current = open === null ? null : images[open];

  return (
    <section className="mt-12" aria-labelledby="product-media-heading">
      <h2 id="product-media-heading" className="on-heading-cjk text-xl font-semibold">
        {steps ? t.stepsTitle : t.galleryTitle}
      </h2>
      <p className="text-muted mt-1 text-sm">{t.hint}</p>

      <ol className={`mt-6 grid gap-5 ${steps ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
        {images.map((image, index) => (
          <li key={image.base}>
            <figure className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => show(index)}
                className="border-line bg-surface hover:border-brand-figure block overflow-hidden rounded-[var(--radius-md)] border transition-colors"
                aria-label={`${t.enlarge}：${image.alt}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 已预先压缩为两档 WebP，无需运行时优化 */}
                <img
                  src={imageSrc(image, 'thumb')}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full"
                />
              </button>
              <figcaption className="text-sm leading-relaxed">
                {steps && (
                  <span className="on-numeric text-brand mr-2 text-xs">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                )}
                {image.caption}
              </figcaption>
            </figure>
          </li>
        ))}
      </ol>

      {media.video && (
        <figure className="mt-10 flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t.videoTitle}</h3>
          <video
            controls
            preload="none"
            playsInline
            poster={`/${media.video.poster}`}
            width={media.video.width}
            height={media.video.height}
            className={`border-line h-auto w-full rounded-[var(--radius-md)] border bg-black ${
              media.video.height > media.video.width ? 'max-w-xs sm:max-w-sm' : 'max-w-3xl'
            }`}
          >
            <source src={`/${media.video.src}`} type="video/mp4" />
          </video>
          <figcaption className="text-muted text-sm">{media.video.caption}</figcaption>
        </figure>
      )}

      <dialog
        ref={dialogRef}
        aria-label={current?.alt}
        className="m-auto max-h-[94vh] w-[min(96vw,1400px)] rounded-[var(--radius-lg)] bg-[oklch(0.16_0.008_254)] p-3 backdrop:bg-black/80"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialogRef.current?.close();
        }}
      >
        {current && (
          <div className="flex flex-col gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- 同上 */}
            <img
              src={imageSrc(current, 'full')}
              alt={current.alt}
              width={current.width}
              height={current.height}
              className="mx-auto h-auto max-h-[80vh] w-auto max-w-full rounded-[var(--radius-md)]"
            />
            <div className="flex items-center justify-between gap-3 text-sm text-white">
              <button type="button" onClick={() => move(-1)} className="min-h-11 px-3" aria-label={t.prev}>
                ←
              </button>
              <p className="flex-1 text-center">
                <span className="on-numeric mr-2 text-xs opacity-70">
                  {(open ?? 0) + 1} / {images.length}
                </span>
                {current.caption}
              </p>
              <button type="button" onClick={() => move(1)} className="min-h-11 px-3" aria-label={t.next}>
                →
              </button>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="min-h-11 px-3"
                aria-label={t.close}
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
