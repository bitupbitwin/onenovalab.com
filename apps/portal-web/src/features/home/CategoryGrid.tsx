import Link from 'next/link';
import { messages } from '@/messages/zh-CN';

/**
 * 产品分类入口 —— 六类展示容器。
 *
 * 展示容器由**交付形态**决定，不等于产品线：产品注册表 §7 有 7 条产品线（业务分类），
 * 这里是 6 类容器（视觉分类）。`ai` 线按交付形态落到 Desktop 或 Web（ADR-0012）。
 *
 * 每类的视觉容器不同，因为它们的用法本来就不一样 ——
 * 手机装了才能用，网页打开就能用，桌面要下载，扩展要授权。
 */

/** 每类一个线框设备轮廓，用 CSS 画，不引图标库 */
function CategoryGlyph({ code }: { code: string }) {
  const frame = 'border-node absolute border';

  switch (code) {
    case 'mobile':
      return (
        <span className={`${frame} inset-y-0 left-1/2 w-7 -translate-x-1/2 rounded-md`}>
          <span className="bg-node absolute top-1.5 left-1/2 h-px w-3 -translate-x-1/2" />
        </span>
      );
    case 'online':
      return (
        <span className={`${frame} inset-x-2 inset-y-1.5 rounded-sm`}>
          <span className="border-node absolute inset-x-0 top-0 h-2.5 border-b" />
        </span>
      );
    case 'desktop':
      return (
        <span className={`${frame} inset-x-1 inset-y-2 rounded-sm`}>
          <span className="border-node absolute inset-x-0 top-0 h-2 border-b" />
          <span className="border-node absolute top-0.75 right-1 h-1 w-3 border-t border-r border-l" />
        </span>
      );
    case 'extension':
      return (
        <span className={`${frame} inset-x-2 inset-y-1.5 rounded-sm`}>
          <span className="bg-impact absolute top-1 right-1 size-1.5 rounded-[var(--radius-xs)]" />
        </span>
      );
    case 'learn':
      return (
        <span className={`${frame} inset-x-2 inset-y-1.5 rounded-sm`}>
          <span className="border-node absolute inset-y-0 left-2.5 border-r" />
          <span className="bg-node absolute top-1/2 right-1 left-4 h-px opacity-60" />
        </span>
      );
    case 'labs':
      return <span className={`${frame} inset-x-2 inset-y-1.5 rounded-sm border-dashed`} />;
    default:
      return null;
  }
}

export function CategoryGrid() {
  return (
    <section className="mx-auto w-full max-w-[var(--on-layout-content)] px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">{messages.home.categoriesEyebrow}</p>
        <h2 className="on-heading-cjk text-2xl font-semibold sm:text-3xl">
          {messages.home.categoriesTitle}
        </h2>
        <p className="text-muted max-w-xl text-[0.9375rem]">{messages.home.categoriesSubtitle}</p>
      </div>

      <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {messages.categories.map((category) => (
          <li key={category.code}>
            <Link
              href={category.href}
              className="border-line bg-surface on-lift on-corner flex h-full flex-col gap-3 rounded-[var(--radius-lg)] border p-6"
            >
              <span className="relative block h-14 w-full" aria-hidden="true">
                <CategoryGlyph code={category.code} />
              </span>
              <span className="flex items-baseline gap-2">
                <span className="text-[1.0625rem] font-semibold">{category.name}</span>
                <span className="text-muted on-numeric text-xs">{category.nameZh}</span>
              </span>
              <span className="text-muted text-sm">{category.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
