import { FamilyEntry } from '@/features/tools/fresh-parents/FamilyEntry';
import Link from 'next/link';
import type { Metadata } from 'next';
import { articlesInStage, visibleArticles } from '@/features/life/articles';
import { LifeTools, resolveEntries } from '@/features/life/LifeTools';
import { entriesInScene, findScene } from '@/features/product/catalog';
import { sceneStyle } from '@/features/product/SceneMark';
import { messages } from '@/messages/zh-CN';

export const metadata: Metadata = {
  title: messages.life.title,
  description: messages.life.subtitle,
};

const text = messages.life;

/**
 * 人生记录 · 时间线（ADR-0018）。
 *
 * 「现在」排在最前、加粗描边，往下是经历过的；将来的计划收在后面一块更小的「接下来」里，
 * 访客先认识当下。每个节点列出为它做的工具与写下的记录；没有内容的那一行不显示，不放占位。
 * 底部「贯穿始终」是不属于某一年的几件事。
 */
export default function LifePage() {
  const articles = visibleArticles();
  const isCurrent = (node: (typeof messages.lifeNodes)[number]) => 'current' in node && node.current === true;
  const isFuture = (node: (typeof messages.lifeNodes)[number]) => 'future' in node && node.future === true;
  const timeline = [
    ...messages.lifeNodes.filter(isCurrent),
    ...messages.lifeNodes.filter((node) => !isCurrent(node) && !isFuture(node)),
  ];
  const upcoming = messages.lifeNodes.filter(isFuture).reverse();

  return (
    <div className="site-page on-life">
      <header className="on-life-head">
        <h1 className="on-heading-cjk">{text.heading}</h1>
        <p>{text.subtitle}</p>
        <div className="journal-links">
          <Link href="/community">{messages.nav.community} →</Link>
          <Link href="/questions">{messages.nav.questions} →</Link>
        </div>
      </header>

      <div className="on-life-body">
        <div className="on-life-main">
          <ol className="on-life-line">
            {timeline.map((node) => {
              const scene = 'scene' in node ? findScene(node.scene) : undefined;
              const records = articlesInStage(node.id);
              const nodeTools = node.tools.filter(slug => slug !== 'fresh-parents' || node.id !== 'expecting');
              const hasTools = resolveEntries(nodeTools).length > 0;
              const state =
                'current' in node && node.current
                  ? ' is-current'
                  : 'future' in node && node.future
                    ? ' is-future'
                    : '';
              return (
                <li
                  key={node.id}
                  id={'stage-' + node.id}
                  className={'on-life-node' + state}
                  style={sceneStyle(scene)}
                >
                  <div className="on-life-when">
                    <strong>{node.when}</strong>
                    <span>{node.status}</span>
                  </div>
                  <span className="on-life-dot" aria-hidden="true" />
                  <article className="on-life-card">
                    <h2>{node.stage}</h2>
                    <p>{node.problem}</p>
                    {hasTools && (
                      <div className="on-life-row">
                        <span>{text.did}</span>
                        <LifeTools slugs={nodeTools} />
                      </div>
                    )}
                    {node.id === 'expecting' && <FamilyEntry />}
                    {records.length > 0 && (
                      <div className="on-life-row">
                        <span>{text.wrote}</span>
                        <ul className="on-life-records">
                          {records.map((article) => (
                            <li key={article.slug}>
                              <Link href={'/life/' + article.slug}>{article.title}</Link>
                              {!article.published && <em>{text.draftBadge}</em>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>

          {upcoming.length > 0 && (
            <section className="on-life-upcoming" aria-labelledby="life-upcoming">
              <h2 id="life-upcoming">{text.upcomingTitle}</h2>
              <ul>
                {upcoming.map((node) => (
                  <li
                    key={node.id}
                    id={'stage-' + node.id}
                    style={sceneStyle('scene' in node ? findScene(node.scene) : undefined)}
                  >
                    <span>
                      {node.when} · {node.status}
                    </span>
                    <strong>{node.stage}</strong>
                    <p>{node.problem}</p>
                    <LifeTools slugs={node.tools} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="on-life-always" aria-labelledby="life-always">
            <h2 id="life-always">{text.alwaysTitle}</h2>
            <p>{text.alwaysSubtitle}</p>
            <div>
              {messages.lifeLanes.map((lane) => (
                <article key={lane.name} style={sceneStyle(findScene(lane.scene))}>
                  <h3>{lane.name}</h3>
                  <p>{lane.why}</p>
                  <LifeTools slugs={lane.tools} />
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="on-life-side" aria-label={text.title}>
          <section aria-labelledby="life-records">
            <h2 id="life-records">{text.recordsTitle}</h2>
            {articles.length === 0 ? (
              <p className="on-life-empty">{text.recordsEmpty}</p>
            ) : (
              <ul className="on-life-article-list">
                {articles.map((article) => (
                  <li key={article.slug}>
                    <Link href={'/life/' + article.slug}>{article.title}</Link>
                    <span>
                      {article.date}
                      {!article.published && <em>{text.draftBadge}</em>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="life-scenes">
            <h2 id="life-scenes">{text.scenesTitle}</h2>
            <ul className="on-life-scenes">
              {messages.scenes.map((scene) => (
                <li key={scene.code} style={sceneStyle(scene)}>
                  <Link href={'/topics/' + scene.code}>
                    <span aria-hidden="true" />
                    {scene.name}
                    <small>{entriesInScene(scene.code).length}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="on-life-privacy">
            <h2>{text.privacyTitle}</h2>
            <p>{text.privacyBody}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
