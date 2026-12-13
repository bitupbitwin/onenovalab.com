import Link from 'next/link';
import type { Metadata } from 'next';
import { ownerLearnCategory, ownerLearnModules } from '@/features/learn/private-modules';
import { hasOwnerSession } from '@/features/owner/server-session';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.learn.title,
  description: messages.learn.subtitle,
};

const text = messages.learn;
type LearnModule = (typeof messages.learnModules)[number] | (typeof ownerLearnModules)[number];

/** 有模块的分类才出现（某个分类的模块全部下线时，侧栏和分组都不显示它） */
function categories(modules: readonly LearnModule[], owner: boolean) {
  const visibleCategories = owner
    ? [ownerLearnCategory, ...messages.learnCategories]
    : messages.learnCategories;
  return visibleCategories
    .map((category) => ({
      ...category,
      modules: modules.filter((m) => m.category === category.code),
    }))
    .filter((category) => category.modules.length > 0);
}

/**
 * 互动学习：模块列表（ADR-0020）。
 *
 * 顶部按分类筛选，卡片按分类连续排列，单项分类也能和其他卡片共享一行。
 * 公开模块与已验证会话可见的模块使用相同的分类与卡片布局。
 */
export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string }>;
}) {
  const { cat } = await searchParams;
  const owner = await hasOwnerSession();
  const modules = owner ? [...messages.learnModules, ...ownerLearnModules] : messages.learnModules;
  const groups = categories(modules, owner);
  const active = groups.find((group) => group.code === cat);
  const shown = active ? [active] : groups;

  return (
    <div className="site-page on-catalog">
      <div className="on-catalog-top">
        <div>
          <h1 className="on-heading-cjk">{text.title}</h1>
          <p>{text.subtitle}</p>
        </div>
      </div>
      <aside className="on-catalog-side" aria-label={text.categoryLabel}>
        <nav aria-labelledby="learn-categories">
          <h2 id="learn-categories">{text.categoryLabel}</h2>
          <ul className="on-catalog-scenes">
            <li>
              <Link
                href="/learn"
                aria-current={!active ? 'page' : undefined}
                className="on-catalog-option on-catalog-option-all"
              >
                {text.allLabel}
                <small>{modules.length}</small>
              </Link>
            </li>
            {groups.map((group) => (
              <li key={group.code}>
                <Link
                  href={'/learn?cat=' + group.code}
                  aria-current={active?.code === group.code ? 'page' : undefined}
                  className="on-catalog-option on-catalog-option-plain"
                >
                  {group.name}
                  <small>{group.modules.length}</small>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <ul className="on-learn-grid">
        {shown.flatMap(group => group.modules.map(module => (
          <li key={module.slug}>
            <ModuleCard module={module} category={group.name} />
          </li>
        )))}
      </ul>
    </div>
  );
}

function ModuleCard({ module, category }: { module: LearnModule; category: string }) {
  return (
    <Link href={'/learn/' + module.slug} prefetch={'files' in module ? false : undefined} className="on-learn-card">
      <span className="catalog-card-title"><strong>{module.title}</strong><small>{category}</small></span>
      <span className="on-learn-meta on-numeric">{module.meta}</span>
      <span className="on-learn-blurb">{module.blurb}</span>
      {/* 第三方作品写明原作与「非官方」（ADR-0017） */}
      {'credit' in module && (
        <span className="on-learn-credit" title={module.credit}>
          <em>{messages.productCard.originCurated}</em>
          {module.credit}
        </span>
      )}
      <span className="on-learn-open">
        {text.openModule}
        <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
