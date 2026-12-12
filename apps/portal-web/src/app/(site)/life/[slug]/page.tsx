import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findArticle, readingMinutes, visibleArticles } from '@/features/life/articles';
import { resolveEntries } from '@/features/life/LifeTools';
import { AppliancePlanner, CarRecord } from '@/features/life/Milestones';
import { renderArticle } from '@/features/life/render';
import {
  entryDetailHref,
  entryScenes,
  entryTitle,
  findScene,
} from '@/features/product/catalog';
import { sceneStyle } from '@/features/product/SceneMark';
import { messages } from '@/messages/zh-CN';

type Params = { slug: string };

const text = messages.life;

// 只渲染 generateStaticParams 列出的文章，其余一律 404（与产品详情页同理，防扫描器写缓存）。
// 生产构建里草稿不在列表中，因此草稿地址在线上也是 404。
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return visibleArticles().map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) return { title: messages.common.notFoundTitle };
  return { title: article.title, description: article.summary };
}

/** 人生记录 · 文章页（ADR-0018）。正文 Markdown 在构建期渲染，原始 HTML 一律转义。 */
export default async function LifeArticlePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) notFound();

  const node = messages.lifeNodes.find((item) => item.id === article.stage);
  const scene = node && 'scene' in node ? findScene(node.scene) : undefined;
  const list = visibleArticles();
  const index = list.findIndex((item) => item.slug === article.slug);
  // 列表按日期从新到旧：上一篇是更早的，下一篇是更新的
  const prev = list[index + 1];
  const next = index > 0 ? list[index - 1] : undefined;
  const mentions = resolveEntries(article.mentions);

  return (
    <div className="on-home-inner on-article-page">
      <nav className="on-article-crumbs" aria-label={text.breadcrumb}>
        <Link href="/life">{text.breadcrumb}</Link>
        {node && <span> / {node.stage}</span>}
      </nav>

      <div className="on-article-body">
        <article className="on-article">
          {!article.published && <p className="on-article-draft">{text.draftNotice}</p>}
          <div className="on-article-meta">
            {node && (
              <span className="on-article-stage" style={sceneStyle(scene)}>
                {node.stage}
              </span>
            )}
            <time dateTime={article.date}>{article.date}</time>
            <span>{text.readingTime.replace('{n}', String(readingMinutes(article)))}</span>
            {!article.published && <em>{text.draftBadge}</em>}
          </div>
          <h1 className="on-heading-cjk">{article.title}</h1>
          <p className="on-article-lead">{article.summary}</p>
          {slug === 'new-home' && <AppliancePlanner />}
          {slug === 'model-y' && <CarRecord />}
          <div
            className="on-article-prose"
            // 正文由 render.ts 转义原始 HTML、过滤链接协议后生成
            dangerouslySetInnerHTML={{ __html: renderArticle(article.body) }}
          />
          {(prev || next) && (
            <nav className="on-article-pager" aria-label={text.title}>
              {prev && (
                <Link href={'/life/' + prev.slug}>
                  <small>{text.prev}</small>
                  {prev.title}
                </Link>
              )}
              {next && (
                <Link href={'/life/' + next.slug} className="on-article-next">
                  <small>{text.next}</small>
                  {next.title}
                </Link>
              )}
            </nav>
          )}
        </article>

        <aside className="on-life-side">
          {mentions.length > 0 && (
            <section aria-labelledby="article-mentions">
              <h2 id="article-mentions">{text.mentions}</h2>
              <ul className="on-article-mentions">
                {mentions.map((entry) => {
                  const own = findScene(entryScenes(entry)[0]);
                  return (
                    <li key={entry.kind + ':' + entry.item.slug} style={sceneStyle(own)}>
                      <Link href={entryDetailHref(entry)}>
                        <strong>{entryTitle(entry)}</strong>
                        <span>{own?.name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {node && (
            <section aria-labelledby="article-stage">
              <h2 id="article-stage">{text.onTimeline}</h2>
              <p>
                {node.when} · {node.stage}
              </p>
              <Link href={'/life#stage-' + node.id}>{text.backToLife} →</Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
