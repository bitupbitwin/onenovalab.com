import Image from 'next/image';
import Link from 'next/link';
import { CommunitySearch } from '@/features/community/CommunitySearch';
import { RecentStories } from '@/features/community/RecentStories';
import { RecentQuestions } from '@/features/community/RecentQuestions';
import { officialStories } from '@/features/community/official';
import { DemoSwitch } from '@/features/demo/DemoSwitch';
import { isCommunityDemoEnabled } from '@/features/demo/config';
import { visibleArticles } from '@/features/life/articles';
import { HomeDiscovery, HomeSave } from './HomeDiscovery';

const entries = [
  ['迎接宝宝', 'baby', '/topics/family'],
  ['买房装修', 'house', '/topics/home'],
  ['徐州半马', 'run', '/topics/sport'],
  ['电动车', 'car', '/topics/car'],
  ['家电清单', 'washer', '/life/new-home'],
  ['AI 工具', 'laptop', '/topics/ai'],
  ['工具广场', 'tools', '/products'],
  ['下载中心', 'downloads', '/downloads'],
] as const;

const actions = [
  ['互助问答', '遇到难题，看看大家怎么做。', '浏览问答', 'chat', '/questions'],
  ['我的空间', '只选你现在用得上的模块。', '进入我的空间', 'diary', '/my'],
] as const;

export function PlaygroundHome() {
  const articles = visibleArticles().filter(article => article.published);
  const featured = officialStories.find(story => story.id === 'official-model-y');
  return <div className="on-home-inner community-home lake-home">
    <DemoSwitch />
    <section className="lake-hero" aria-labelledby="home-title">
      <h1 id="home-title">记录自己的生活，<br />借鉴别人的<span>人生。</span></h1>
      <CommunitySearch />
    </section>
    <div className="lake-topics">
      <nav aria-label="首页生活场景">
        {entries.map(([title, art, href]) => <Link key={href} href={href}>
          <Image src={`/images/home/${art}.webp`} alt="" width={232} height={171} unoptimized />
          {title}
        </Link>)}
      </nav>
    </div>
    {featured?.sourceHref && <section className="lake-feature" aria-labelledby="feature-title">
      <div className="lake-kicker"><span aria-hidden="true">✦</span> 站长精选　/　{featured.stage}</div>
      <Link className="lake-cover" href={featured.sourceHref} aria-label={featured.title}>
        <Image src="/images/home/model-y.webp" alt="" width={1040} height={578} unoptimized priority />
      </Link>
      <div className="lake-copy">
        <h2 id="feature-title"><Link href={featured.sourceHref}>我的 Model Y，<wbr />开过三万公里</Link></h2>
        <p>把新车时记下的续航，和三万公里后的仪表读数放在一起。</p>
        <div><Link href={featured.sourceHref}>阅读全文 ↗</Link><HomeSave id={featured.id} title={featured.title} /></div>
      </div>
    </section>}
    <HomeDiscovery articles={articles.filter(a => '/life/' + a.slug !== featured?.sourceHref)
      .map(({slug, title}) => ({slug, title}))} />
    {isCommunityDemoEnabled && <section className="on-home-section"><h2>最近的生活分享</h2><RecentStories /></section>}
    <RecentQuestions />
    <section className="lake-actions" aria-label="问答与个人空间">
      {actions.map(([title, copy, link, art, href]) => <Link key={href} href={href}>
        <h2>{title}</h2><p>{copy}</p>
        <Image src={`/images/home/${art}.webp`} alt="" width={360} height={265} unoptimized />
        <span>{link} →</span>
      </Link>)}
    </section>
  </div>;
}
