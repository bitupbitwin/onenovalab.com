import { CategoryGrid } from '@/features/home/CategoryGrid';
import { HeroConsole } from '@/features/home/HeroConsole';
import { ProductTicker } from '@/features/home/ProductTicker';
import { ProductCard } from '@/features/product/ProductCard';
import { allProducts, featuredProducts } from '@/features/product/catalog';
import { ButtonLink } from '@/features/shared/Button';
import { messages } from '@/messages/zh-CN';

/** 标题在第一个逗号后断行：「真实想法，」/「做成真正可用的产品。」 */
function splitTitle(title: string): [string, string] {
  const i = title.indexOf('，');
  return i < 0 ? [title, ''] : [title.slice(0, i + 1), title.slice(i + 1)];
}

/**
 * 首页。
 *
 * 首屏是一块固定深色的「控制台舞台」（2026-09 改版，方案 A）：
 * 不论全站主题，这一块都取深色令牌（tokens.css 的 .on-stage-dark）。
 *
 * 首屏文字**零入场动画** —— SSR 出来的内容立刻可读（设计规范 §5.3）。
 * 动效只留给右侧控制台与底部产品滚动条，全部是 CSS，运行时 JS 为 0。
 * 统计数字全部由目录实时算出，不写死。
 */
export default function HomePage() {
  const [titleLead, titleRest] = splitTitle(messages.home.heroTitle);
  const stats = [
    { label: messages.home.statProducts, value: allProducts().length },
    {
      label: messages.home.statLiveTools,
      value: allProducts().filter((p) => p.status === 'live').length,
    },
    { label: messages.home.statLearnModules, value: messages.learnModules.length },
  ];

  return (
    <>
      <section className="on-stage-dark border-line relative overflow-hidden border-b">
        {/* 网格单独一层：它带径向遮罩，不能让遮罩吃掉前景内容 */}
        <div aria-hidden="true" className="on-grid pointer-events-none absolute inset-0" />

        <div className="relative mx-auto grid max-w-[var(--on-layout-wide)] grid-cols-1 items-center gap-14 px-4 py-20 sm:px-6 sm:py-24 xl:grid-cols-[1fr_600px] xl:gap-12 xl:py-20">
          <div>
            <p className="on-eyebrow flex flex-wrap items-center gap-x-2.5 gap-y-1 tracking-[0.16em]">
              <span aria-hidden="true" className="on-console-live" />
              <span>{messages.home.consoleStatus}</span>
              <span aria-hidden="true" className="text-line-strong">
                /
              </span>
              <span>{messages.home.heroEyebrow}</span>
            </p>

            <h1 className="on-heading-cjk mt-7 text-[clamp(2.25rem,1.4rem+3vw,3.5rem)] leading-[1.12] font-bold">
              {titleLead}
              <br className="hidden sm:block" />
              {titleRest}
            </h1>

            <p className="on-numeric text-brand mt-4 text-[0.9375rem]">
              {messages.home.heroTitleEn}
            </p>

            <p className="text-muted mt-5 max-w-[46ch] text-lg leading-[1.7]">
              {messages.home.heroSubtitle}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {/* 一屏唯一的橙色实心元素 */}
              <ButtonLink href="/products" variant="primary">
                {messages.home.exploreProducts}
              </ButtonLink>
              <ButtonLink href="/labs" variant="secondary">
                {messages.home.enterLabs}
              </ButtonLink>
            </div>

            {/* 真实统计，由目录算出 */}
            <dl className="border-line mt-12 flex flex-wrap gap-y-5 border-t pt-7">
              {stats.map((stat, i) => (
                <div
                  key={stat.label}
                  className={[
                    'flex flex-col-reverse gap-1.5 pr-7',
                    i > 0 ? 'border-line border-l pl-7' : '',
                  ].join(' ')}
                >
                  <dt className="text-muted text-[0.8125rem]">{stat.label}</dt>
                  <dd className="on-numeric text-[2.125rem] leading-none font-semibold tracking-tight">
                    {String(stat.value).padStart(2, '0')}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <HeroConsole />
        </div>

        <ProductTicker />
      </section>

      <CategoryGrid />

      <section className="border-line bg-subtle border-t">
        <div className="mx-auto max-w-[var(--on-layout-content)] px-4 py-16 sm:px-6 sm:py-24">
          <div className="flex flex-col gap-3">
            <p className="on-eyebrow on-eyebrow-cjk">{messages.home.featuredEyebrow}</p>
            <h2 className="on-heading-cjk text-2xl font-semibold sm:text-3xl">
              {messages.home.featuredTitle}
            </h2>
            <p className="text-muted max-w-xl text-[0.9375rem]">
              {messages.home.featuredSubtitle}
            </p>
          </div>

          <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {featuredProducts().map((product) => (
              <li key={product.slug}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <ButtonLink href="/products" variant="secondary">
              {messages.home.exploreProducts}
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
