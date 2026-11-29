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
 * 左栏按分类筛选（?cat=），沿用产品中心的侧栏样式，手机上收成横向滑动的按钮。
 * 「全部」时按分类分组；卡片做成紧凑小卡，宽屏一行四张。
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
    <div className="on-home-inner on-catalog">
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

      <div className="on-catalog-main">
        <div className="on-catalog-top">
          <div>
            <h1 className="on-heading-cjk">{text.title}</h1>
            <p>{text.subtitle}</p>
          </div>
        </div>

        {shown.map((group) => (
          <section key={group.code} className="on-learn-group" aria-labelledby={'cat-' + group.code}>
            <h2 id={'cat-' + group.code}>
              {group.name}
              <small>
                {group.modules.length} {text.countSuffix}
              </small>
            </h2>
            <ul className="on-learn-grid">
              {group.modules.map((module) => (
                <li key={module.slug}>
                  <ModuleCard module={module} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function ModuleCard({ module }: { module: LearnModule }) {
  return (
    <Link href={'/learn/' + module.slug} prefetch={'files' in module ? false : undefined} className="on-learn-card">
      <span className="on-learn-meta on-numeric">{module.meta}</span>
      <strong>{module.title}</strong>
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
