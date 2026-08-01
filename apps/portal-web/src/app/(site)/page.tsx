import { CategoryGrid } from '@/features/home/CategoryGrid';
import { HeroOrbit } from '@/features/home/HeroOrbit';
import { ProductCard } from '@/features/product/ProductCard';
import { allProducts, featuredProducts } from '@/features/product/catalog';
import { ButtonLink } from '@/features/shared/Button';
import { messages } from '@/messages/zh-CN';

/**
 * 首页。
 *
 * 首屏文字**零入场动画** —— SSR 出来的内容立刻可读。
 * 让人等淡入结束才能读标题，是拐弯抹角（设计规范 §5.3）。
 * 动效只留给环境轨道与用户主动触发的反馈。
 *
 * 首屏刻意**不显示产品计数**：catalog 表尚未建立，写死数字等于在首屏
 * 放一个已知不准确的数据。等 API 有真数据再由数据驱动（ADR-0012）。
 */
export default function HomePage() {
  return (
    <>
      <section className="on-grid border-line border-b">
        <div className="mx-auto grid max-w-[var(--on-layout-wide)] grid-cols-1 items-center gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_520px] lg:gap-12">
          <div>
            <p className="on-eyebrow">{messages.home.heroEyebrow}</p>

            <h1 className="on-heading-cjk mt-5 text-[clamp(2.25rem,1.5rem+3.2vw,3.75rem)] leading-[1.08] font-bold">
              {messages.home.heroTitle}
            </h1>

            <p className="on-numeric text-brand mt-4 text-sm">{messages.home.heroTitleEn}</p>

            <p className="text-muted mt-4 max-w-[46ch] text-lg leading-[1.65]">
              {messages.home.heroSubtitle}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {/* 一屏唯一的橙色实心元素 */}
              <ButtonLink href="/products" variant="primary">
                {messages.home.exploreProducts}
              </ButtonLink>
              <ButtonLink href="/labs" variant="secondary">
                {messages.home.enterLabs}
              </ButtonLink>
            </div>

            {/* 真实统计，由目录算出 */}
            <dl className="border-line on-numeric text-muted mt-10 flex flex-wrap gap-x-8 gap-y-2 border-t pt-5 text-xs">
              <div className="flex items-baseline gap-1.5">
                <dt className="text-fg font-semibold">{allProducts().length}</dt>
                <dd>{messages.home.statProducts}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="text-fg font-semibold">
                  {allProducts().filter((p) => p.status === 'live').length}
                </dt>
                <dd>{messages.home.statLiveTools}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="text-fg font-semibold">{messages.learnModules.length}</dt>
                <dd>{messages.home.statLearnModules}</dd>
              </div>
            </dl>
          </div>

          <HeroOrbit />
        </div>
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
