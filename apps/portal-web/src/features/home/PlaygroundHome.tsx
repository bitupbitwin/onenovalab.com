import Link from 'next/link';
import { findProduct, toolHrefOf } from '@/features/product/catalog';
import { messages } from '@/messages/zh-CN';
import { MortgagePreview, PlaygroundIcon as Icon, PlaygroundImage as Art } from './PlaygroundArt';

const text = messages.playground;
/* 插图跟着模块走，不按位置对应：某个模块下线后，其余卡片的插图不会错位 */
const HIGHLIGHTS = [
  { slug: 'pid', art: 'pid' },
  { slug: 'baihuapu', art: 'flower' },
  { slug: 'geo-trainer', art: 'geography' },
] as const;

function Heading({
  id,
  eyebrow,
  title,
  description,
  learn = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  learn?: boolean;
}) {
  return (
    <div className="on-home-heading">
      <div>
        <p className="on-home-eyebrow">{eyebrow}</p>
        <h2 id={id}>{title}</h2>
        <p>{description}</p>
      </div>
      <Link href={learn ? '/learn' : '/products'} className="on-home-link">
        {learn ? text.learnAction : text.allProducts}
        <Icon name="corner" />
      </Link>
    </div>
  );
}

function Action({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link className="on-home-link" href={href}>
      {children}
      <Icon name="arrow" />
    </Link>
  );
}

/** ADR-0016：淡彩首页。内容服务端渲染；搜索使用原生 GET 表单，无额外客户端包。 */
export function PlaygroundHome() {
  // 已下线的模块不在注册表里，精选卡片跟着少，不留空位也不出死链接
  const featured = HIGHLIGHTS.filter(({ slug }) => messages.learnModules.some((m) => m.slug === slug));
  const mortgage = findProduct('mortgage-planner');
  const question = findProduct('deep-question');
  const parents = findProduct('fresh-parents');
  const utilitySlugs = [
    'stock-pilot',
    'daily-pulse',
    'subtitle-studio',
    'image-harvester',
  ] as const;
  return (
    <div className="on-home">
      <section className="on-home-hero" aria-labelledby="home-title">
        <div className="on-home-inner on-home-hero-stage">
          <div className="on-home-hero-copy">
            <p className="on-home-badge">
              <Icon name="sparkle" />
              {text.heroEyebrow}
            </p>
            <h1 id="home-title">
              {text.heroLead}
              <br />
              {text.heroRest}
              <span>{text.heroHighlight}</span>
            </h1>
            <p className="on-home-hero-description">
              {text.heroSubtitle}
              <br />
              {text.heroDescription}
            </p>
            <form action="/products" method="get" role="search" className="on-home-search">
              <label htmlFor="home-query" className="sr-only">
                {text.searchLabel}
              </label>
              <Icon name="search" />
              <input
                id="home-query"
                name="q"
                type="search"
                maxLength={100}
                placeholder={text.searchPlaceholder}
              />
              <button type="submit">
                {text.searchSubmit}
                <Icon name="arrow" />
              </button>
            </form>
            <div className="on-home-chips">
              {text.chips.map((chip) => (
                <Link key={chip.href} href={chip.href}>
                  {chip.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="on-home-float on-home-float-calc" aria-hidden="true">
            <Icon name="chart" />
            <span>{text.floatCalc}</span>
          </div>
          <div className="on-home-float on-home-float-flower" aria-hidden="true">
            <Art name="flower" />
          </div>
          <div className="on-home-float on-home-float-ai" aria-hidden="true">
            <Icon name="sparkle" />
            <span>{text.floatAI}</span>
          </div>
          <div className="on-home-float on-home-float-parents" aria-hidden="true">
            <Art name="parents" />
          </div>
          <span className="on-home-hero-star" aria-hidden="true">
            <Icon name="sparkle" />
          </span>
          <svg
            className="on-home-squiggle"
            viewBox="0 0 70 55"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            aria-hidden="true"
          >
            <path d="M7 40C-3 11 35 7 24 38S50 60 54 26m-7 7 7-12 10 7" />
          </svg>
          <p className="on-home-hero-caption">{text.heroCaption}</p>
        </div>
      </section>

      <section className="on-home-section on-home-featured" aria-labelledby="home-featured">
        <div className="on-home-inner">
          <Heading
            id="home-featured"
            eyebrow={text.featuredEyebrow}
            title={text.featuredTitle}
            description={text.featuredSubtitle}
          />
          <div className="on-home-product-grid">
            {mortgage && (
              <article className="on-home-mortgage">
                <p className="on-home-kicker">
                  <Icon name="chart" />
                  {text.mortgage.kicker}
                </p>
                <h3>
                  {mortgage.displayName}
                  <br />
                  {text.mortgage.title}
                </h3>
                <p className="on-home-product-description">{text.mortgage.body}</p>
                <Action href={toolHrefOf(mortgage) ?? '/products/mortgage-planner'}>
                  {text.mortgage.action}
                </Action>
                <MortgagePreview />
                <p className="on-home-product-footnote">{text.mortgage.features}</p>
              </article>
            )}
            {question && (
              <article className="on-home-question">
                <div>
                  <p className="on-home-kicker">
                    <Icon name="learn" />
                    {text.question.kicker}
                  </p>
                  <h3>{question.displayName}</h3>
                  <p className="on-home-product-description">{text.question.body}</p>
                  <Action href={toolHrefOf(question) ?? '/products/deep-question'}>
                    {text.question.action}
                  </Action>
                </div>
                <div className="on-home-question-paper" aria-hidden="true">
                  <small>
                    {question.displayName} · {text.preview.label}
                  </small>
                  <span>{text.question.principle}</span>
                  <p>{text.question.example}</p>
                  <i />
                  <i />
                </div>
              </article>
            )}
            {parents && (
              <article className="on-home-parents">
                <div>
                  <p className="on-home-kicker">
                    <Icon name="heart" />
                    {text.parents.kicker}
                  </p>
                  <h3>{parents.displayName}</h3>
                  <p className="on-home-product-description">{text.parents.body}</p>
                  <Action href={toolHrefOf(parents) ?? '/products/fresh-parents'}>
                    {text.parents.action}
                  </Action>
                </div>
                <Art name="parents" />
                <Icon name="sparkle" className="on-home-parents-star" />
              </article>
            )}
          </div>
          <div className="on-home-portals">
            {(['ai-model-hub', 'ai-model-world'] as const).map((slug, i) => {
              const product = findProduct(slug);
              return (
                product && (
                  <Link key={slug} className="on-home-portal" href={'/products/' + slug}>
                    <span className="on-home-portal-symbol">
                      <Icon name={i ? 'globe' : 'sparkle'} />
                    </span>
                    <div>
                      <h3>{product.displayName}</h3>
                      <p>{i ? text.aiWorld : text.aiHub}</p>
                    </div>
                    <Icon name="corner" />
                  </Link>
                )
              );
            })}
          </div>
        </div>
      </section>

      <section className="on-home-section" aria-labelledby="home-categories">
        <div className="on-home-inner">
          <Heading
            id="home-categories"
            eyebrow={text.categoriesEyebrow}
            title={text.categoriesTitle}
            description={text.categoriesSubtitle}
          />
          <ul className="on-home-categories">
            {messages.categories.map((category) => (
              <li key={category.code}>
                <Link
                  href={category.href}
                  className={'on-home-category on-home-category-' + category.code}
                >
                  <span className="on-home-category-symbol">
                    <Icon name={category.code} />
                  </span>
                  <div>
                    <h3>{category.nameZh}</h3>
                    <p>{text.categoryBlurbs[category.code]}</p>
                  </div>
                  <Icon name="corner" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="on-home-section on-home-more" aria-labelledby="home-more">
        <div className="on-home-inner">
          <Heading
            id="home-more"
            eyebrow={text.moreEyebrow}
            title={text.moreTitle}
            description={text.moreSubtitle}
          />
          <ul className="on-home-utilities">
            {utilitySlugs.map((slug, i) => {
              const product = findProduct(slug);
              return (
                product && (
                  <li key={slug}>
                    <Link href={'/products/' + slug} className="on-home-utility">
                      <span className="on-home-utility-number">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <Icon name={['chart', 'learn', 'desktop', 'extension'][i] ?? 'chart'} />
                      <h3>{product.displayName}</h3>
                      <p>{text.moreDescriptions[slug]}</p>
                      <span className="on-home-link">
                        {text.openProduct}
                        <Icon name="corner" />
                      </span>
                    </Link>
                  </li>
                )
              );
            })}
          </ul>
        </div>
      </section>

      <section className="on-home-section on-home-learning" aria-labelledby="home-learning">
        <div className="on-home-inner">
          <Heading
            id="home-learning"
            eyebrow={text.learnEyebrow}
            title={text.learnTitle}
            description={text.learnSubtitle}
            learn
          />
          <ul
            className="on-home-learn-grid"
            style={
              featured.length < HIGHLIGHTS.length
                ? ({ '--learn-cols': `repeat(${featured.length}, 1fr)` } as React.CSSProperties)
                : undefined
            }
          >
            {featured.map(({ slug, art }) => {
              const lesson = messages.learnModules.find((m) => m.slug === slug);
              const copy = text.learnHighlights[slug];
              return (
                lesson && (
                  <li key={slug}>
                    <Link href={'/learn/' + slug} className="on-home-learn-card">
                      <div className="on-home-learn-art">
                        <Art name={art} />
                      </div>
                      <div className="on-home-learn-copy">
                        <small>{copy.kind}</small>
                        <h3>{lesson.title}</h3>
                        <p>{copy.body}</p>
                        <Icon name="corner" />
                      </div>
                    </Link>
                  </li>
                )
              );
            })}
          </ul>
          <div className="on-home-learn-more">
            {messages.learnModules
              .filter((lesson) => !featured.some(({ slug }) => slug === lesson.slug))
              .map((lesson) => (
                <Link key={lesson.slug} href={'/learn/' + lesson.slug}>
                  {lesson.title}
                  <Icon name="corner" />
                </Link>
              ))}
          </div>
        </div>
      </section>

      <section
        className="on-home-section"
        aria-label={messages.nav.downloads + '、' + messages.nav.labs}
      >
        <div className="on-home-inner on-home-bands">
          <article className="on-home-band on-home-download">
            <p className="on-home-eyebrow">{messages.footer.downloads}</p>
            <h2>
              {text.downloadTitle}
              <br />
              {text.downloadRest}
            </h2>
            <p>{text.downloadBody}</p>
            <Action href="/downloads">{text.downloadAction}</Action>
            <Icon name="download" className="on-home-band-symbol" />
          </article>
          <article className="on-home-band on-home-labs">
            <p className="on-home-eyebrow">{text.labsEyebrow}</p>
            <h2>
              {text.labsTitle}
              <br />
              {text.labsRest}
            </h2>
            <p>{text.labsBody}</p>
            <Action href="/labs">{text.labsAction}</Action>
            <Icon name="labs" className="on-home-band-symbol" />
          </article>
        </div>
      </section>
    </div>
  );
}
