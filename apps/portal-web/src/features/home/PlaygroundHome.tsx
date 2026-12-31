import Link from 'next/link';
import { visibleArticles } from '@/features/life/articles';
import { CommunitySearch } from '@/features/community/CommunitySearch';
import { RecentStories } from '@/features/community/RecentStories';
import { RecentQuestions } from '@/features/community/RecentQuestions';
import { DemoSwitch } from '@/features/demo/DemoSwitch';
import { PlaygroundIcon as Icon } from './PlaygroundArt';

const entries = [
  { title: '迎接宝宝', detail: '准备、住院与回家', href: '/topics/family' },
  { title: '买房装修', detail: '预算、设计与入住', href: '/topics/home' },
  { title: '徐州半马', detail: '报名、训练与恢复', href: '/topics/sport' },
  { title: '电动车', detail: '选车、充电与长期用车', href: '/topics/car' },
  { title: '家电清单', detail: '尺寸、顺序与真实反馈', href: '/tools/appliances' },
  { title: 'AI 工具', detail: '工作流与订阅取舍', href: '/topics/ai' },
  { title: '工具广场', detail: '按生活问题找工具', href: '/products' },
  { title: '下载中心', detail: '可带走的实用文件', href: '/downloads' },
];

export function PlaygroundHome() {
  const articles = visibleArticles().filter(article => article.published);
  return <div className="on-home on-home-inner community-home">
    <DemoSwitch />
    <section className="community-home-hero" aria-labelledby="home-title">
      <div><span className="on-eyebrow on-eyebrow-cjk">OneNova Lab · 大众生活经验社区</span><h1 id="home-title">记录自己的生活，<br />借鉴别人的人生。</h1><p>从一次经历、一个问题出发，找到可借鉴的做法、清单与工具，让每一个人少走一些弯路。</p><div className="community-home-actions"><Link href="/community">看生活分享</Link><Link href="/questions">去互助问答</Link></div></div>
      <div className="community-home-discovery"><CommunitySearch /><nav aria-label="首页生活场景">{entries.map(entry => <Link key={entry.href + entry.title} href={entry.href}>{entry.title}<span>{entry.detail}</span></Link>)}<Link href="/topics">全部主题 →</Link></nav></div>
    </section>
    <section className="on-home-section community-home-shares"><div className="on-home-heading"><div><span className="on-eyebrow on-eyebrow-cjk">真实过程，不只结论</span><h2>最近的生活分享</h2></div><Link href="/community">查看全部分享 →</Link></div><RecentStories /></section>
    <RecentQuestions />
    <section className="on-home-section community-home-bottom"><div><div className="on-home-heading"><h2>站长最近更新</h2><Link href="/life">全部人生记录 →</Link></div><ol className="community-home-updates">{articles.map(article => <li key={article.slug}><time>{article.date}</time><Link href={`/life/${article.slug}`}>{article.title}</Link><p>{article.summary}</p></li>)}</ol></div><aside><span className="on-eyebrow on-eyebrow-cjk">从自己的空间开始</span><h2>只选你现在用得上的模块</h2><p>空间可以不添加任何模块，也可以只保留徐州半马。常用入口与本机手记独立保存。</p><Link href="/my"><Icon name="person" />进入我的空间</Link><Link href="/topics">浏览主题广场 →</Link></aside></section>
  </div>;
}
