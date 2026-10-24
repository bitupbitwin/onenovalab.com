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
 * 节点从将来排到过去：将来的用虚线框，「现在」加粗描边。每个节点列出为它做的工具
 * 与写下的记录；没有内容的那一行不显示，不放占位。底部「贯穿始终」是不属于某一年的几件事。
 */
export default function LifePage() {
  const articles = visibleArticles();

  return (
    <div className="on-home-inner on-life">
      <header className="on-life-head">
        <p className="on-home-eyebrow">{text.eyebrow}</p>
        <h1 className="on-heading-cjk">{text.title}</h1>
        <p>{text.subtitle}</p>
      </header>

      <div className="on-life-body">
        <div className="on-life-main">
          <ol className="on-life-line">
            {messages.lifeNodes.map((node) => {
              const scene = 'scene' in node ? findScene(node.scene) : undefined;
              const records = articlesInStage(node.id);
              const hasTools = resolveEntries(node.tools).length > 0;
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
                        <LifeTools slugs={node.tools} />
                      </div>
                    )}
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
                  <Link href={'/products?scene=' + scene.code}>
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
