import Link from "next/link";
import { messages } from "@/messages/zh-CN";

/**
 * 产品分类入口 —— 六类展示容器。
 *
 * 展示容器由**交付形态**决定，不等于产品线：产品注册表 §7 有 7 条产品线（业务分类），
 * 这里是 6 类容器（视觉分类）。`ai` 线按交付形态落到 Desktop 或 Web（ADR-0012）。
 *
 * 每类的视觉容器不同，因为它们的用法本来就不一样 ——
 * 手机装了才能用，网页打开就能用，桌面要下载，扩展要授权。
 */

/** 用常见物件表达使用场景；固定比例，避免图标被拉伸成相似的横框。 */
function CategoryGlyph({ code }: { code: string }) {
  const glyphs: Record<string, React.ReactNode> = {
    mobile: (
      <>
        <rect x="9" y="3" width="22" height="34" rx="4" />
        <path d="M17 7h6M17 33h6" />
        <rect x="14" y="13" width="4" height="4" rx="1" fill="currentColor" stroke="none" />
        <rect x="22" y="13" width="4" height="4" rx="1" fill="currentColor" stroke="none" />
        <rect x="14" y="21" width="4" height="4" rx="1" fill="currentColor" stroke="none" />
        <rect x="22" y="21" width="4" height="4" rx="1" fill="currentColor" stroke="none" opacity="0.4" />
      </>
    ),
    online: (
      <>
        <rect x="3" y="6" width="34" height="28" rx="3" />
        <path d="M3 13h34M8 9.5h.01M12 9.5h.01" />
        <circle cx="20" cy="23" r="7" />
        <path d="M13 23h14M20 16c-4 4-4 10 0 14M20 16c4 4 4 10 0 14" />
      </>
    ),
    desktop: (
      <>
        <rect x="3" y="5" width="34" height="24" rx="3" />
        <path d="M3 24h34M16 29l-1 6m9-6 1 6M12 35h16" />
        <path d="m14 15 4 4 8-8" />
      </>
    ),
    extension: (
      <path d="M7 7h9V6a4 4 0 0 1 8 0v1h9v9h1a4 4 0 0 1 0 8h-1v9h-9v-1a4 4 0 0 0-8 0v1H7v-9h1a4 4 0 0 0 0-8H7Z" />
    ),
    learn: (
      <>
        <path d="M20 10c-5-4-10-4-16-2v24c6-2 11-2 16 2 5-4 10-4 16-2V8c-6-2-11-2-16 2Zm0 0v24" />
        <path d="M9 14c2-.5 4 0 6 1M9 20c2-.5 4 0 6 1M25 15c2-1 4-1.5 6-1M25 21c2-1 4-1.5 6-1" />
      </>
    ),
    labs: (
      <>
        <path d="M14 4h12M16 4v11L6 31a3 3 0 0 0 2.5 5h23a3 3 0 0 0 2.5-5L24 15V4" />
        <path d="M11 24h18" />
        <circle cx="17" cy="29" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="25" cy="31" r="1.5" fill="currentColor" stroke="none" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 40 40"
      className="size-10"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {glyphs[code]}
    </svg>
  );
}

export function CategoryGrid() {
  return (
    <section
      aria-labelledby="home-categories-heading"
      className="mx-auto w-full max-w-[var(--on-layout-content)] px-4 py-16 sm:px-6 sm:py-24"
    >
      <div className="flex flex-col gap-3">
        <p className="on-eyebrow on-eyebrow-cjk">{messages.home.categoriesEyebrow}</p>
        <h2 id="home-categories-heading" className="on-heading-cjk text-2xl font-semibold sm:text-3xl">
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
              <span
                className="bg-brand/8 text-brand mb-1 flex size-16 items-center justify-center rounded-2xl"
                aria-hidden="true"
              >
                <CategoryGlyph code={category.code} />
              </span>
              <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="on-heading-cjk text-lg font-semibold">{category.nameZh}</span>
                <span className="text-muted text-xs" lang="en">
                  {category.name}
                </span>
              </h3>
              <span className="text-muted text-sm">{category.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
