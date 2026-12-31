import { topicHref } from '@/features/space/catalog';
import Link from 'next/link';
import {
  allProducts,
  entriesInScene,
  entryDetailHref,
  entryKey,
  entryTitle,
  findProduct,
  findScene,
  toolHrefOf,
} from '@/features/product/catalog';
import { SceneSymbol, sceneStyle } from '@/features/product/SceneMark';
import { messages } from '@/messages/zh-CN';
import { JournalHero, LifeHighlights, Updates, ToolShelf } from '@/features/community/Journal';
import { StoryBoard } from '@/features/community/StoryBoard';
import { ProductMarquee } from './ProductMarquee';

const text = messages.playground;
/** 场景卡里直接列出的条目数，再多折成「还有 n 项」 */
const SCENE_PREVIEW = 4;

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
}

export function PlaygroundHome() {
  const entriesTotal = allProducts().length + messages.learnModules.length;
  const picks = text.picks.flatMap((pick) => {
    const product = findProduct(pick.slug);
    return product ? [{ ...pick, product, scene: findScene(product.scenes[0]) }] : [];
  });

  return (
    <div className="on-home">
      <JournalHero />
      <div className="on-home-inner journal-layout journal-landing">
        <LifeHighlights />
        <Updates />
        <StoryBoard compact />
        <ToolShelf />
      </div>
      <section className="on-home-inner on-home-section" aria-labelledby="home-picks">
        <h2 id="home-picks" className="on-home-subtitle">
          {text.picksTitle}
        </h2>
        <div className="on-home-picks">
          {picks.map((pick) => (
            <article key={pick.slug} style={sceneStyle(pick.scene)}>
              <span>{pick.kicker}</span>
              <h3>{pick.product.displayName}</h3>
              <p>{pick.body}</p>
              <Link
                href={toolHrefOf(pick.product) ?? '/products/' + pick.slug}
                className="on-impact-target"
              >
                {pick.action}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* 人生场景（ADR-0017）：场景增减不用改这里 */}
      <section className="on-home-inner on-home-section" aria-labelledby="home-scenes">
        <div className="on-home-heading">
          <h2 id="home-scenes">{text.scenesTitle}</h2>
          <Link href="/products">{fill(text.scenesAll, { n: entriesTotal })} →</Link>
        </div>
        <ul className="on-home-scenes">
          {messages.scenes.map((scene) => {
            const entries = entriesInScene(scene.code);
            const rest = entries.length - SCENE_PREVIEW;
            return (
              <li key={scene.code} className="on-home-scene" style={sceneStyle(scene)}>
                <Link href={topicHref(scene.code)} className="on-home-scene-head">
                  <SceneSymbol scene={scene} />
                  <h3>{scene.name}</h3>
                  <small className="on-numeric">
                    {fill(text.sceneCount, { n: entries.length })}
                  </small>
                </Link>
                <p>{scene.note}</p>
                <ul className="on-home-scene-items">
                  {entries.slice(0, SCENE_PREVIEW).map((entry) => (
                    <li key={entryKey(entry)}>
                      <Link href={entryDetailHref(entry)}>{entryTitle(entry)}</Link>
                    </li>
                  ))}
                  {rest > 0 && (
                    <li>
                      <Link href={topicHref(scene.code)} className="on-home-scene-rest">
                        {fill(text.sceneMore, { n: rest })}
                      </Link>
                    </li>
                  )}
                </ul>
              </li>
            );
          })}
          <li className="on-home-scene on-home-scene-next">
            <h3>{text.nextTitle}</h3>
            <p>{text.nextBody}</p>
            <Link href="/life">{text.nextAction} →</Link>
          </li>
        </ul>
      </section>

      {/* 产品滚动带：标题收在内容宽度里，卡片铺满整屏宽 */}
      <section className="on-home-section on-home-marquee" aria-labelledby="home-marquee">
        <div className="on-home-inner on-home-heading">
          <div>
            <h2 id="home-marquee">{text.marqueeTitle}</h2>
            <p className="on-home-marquee-sub">{text.marqueeSubtitle}</p>
          </div>
        </div>
        <ProductMarquee />
      </section>

      <section className="on-home-inner on-home-section on-home-learn" aria-labelledby="home-learn">
        <div className="on-home-heading">
          <h2 id="home-learn" className="on-home-subtitle">
            {fill(text.learnTitle, { n: messages.learnModules.length })}
          </h2>
          <Link href="/learn">{text.learnAction} →</Link>
        </div>
        <ul>
          {messages.learnModules.map((lesson) => (
            <li key={lesson.slug}>
              <Link href={'/learn/' + lesson.slug}>
                <span>{lesson.title}</span>
                <small>{lesson.meta}</small>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
