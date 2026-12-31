import Link from 'next/link';
import { messages } from '@/messages/zh-CN';
import { PlaygroundIcon as Icon } from '@/features/home/PlaygroundArt';
import { allProducts, findScene } from '@/features/product/catalog';
import { sceneStyle } from '@/features/product/SceneMark';
import { highlights, shortcuts, topics } from './stories';
import { topicHref, topicById } from '@/features/space/catalog';
import { StoryBoard } from './StoryBoard';

const { playground: text, nav } = messages;

export function JournalHero() {
  return (
    <section className="on-home-inner journal-intro" aria-labelledby="home-title">
      <div className="journal-sky">
        <h1 id="home-title">
          {text.heroTitleLead.split('，').filter(Boolean).map((part) => <span key={part}>{part}，</span>)}
          <span>{text.heroTitleHighlight}</span>
        </h1>
        <form action="/community" method="get" role="search" className="on-home-search">
          <label htmlFor="home-query" className="sr-only">{text.searchLabel}</label>
          <Icon name="search" />
          <input id="home-query" name="q" maxLength={100} type="search" placeholder={text.searchPlaceholder} />
          <button type="submit">{text.searchSubmit}</button>
        </form>
      </div>
      <nav className="space-trail" aria-label="生活主题">
        {(['family', 'home', 'car', 'sport'] as const).map(code =>
          <Link key={code} href={topicHref(code)}>{topicById(code)?.name}</Link>)}
        <Link href="/topics">全部主题 →</Link>
      </nav>
    </section>
  );
}

export function LifeHighlights() {
  return (
    <section aria-labelledby="life-highlights" className="journal-highlights">
      <div className="journal-head">
        <h2 id="life-highlights">站长的生活</h2>
        <Link href="/life">人生时间线 →</Link>
      </div>
      <div className="journal-postcards">
        {highlights.map((item) => (
          <Link key={item.href} href={item.href} className={'postcard ' + item.image}>
            <div className="postcard-image"><span>{item.label}</span></div>
            <div className="postcard-copy">
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function Updates() {
  return (
    <aside className="on-home-updates" aria-labelledby="home-updates">
      <div className="on-home-updates-head">
        <h2 id="home-updates">{text.updatesTitle}</h2>
        <Link href="/life">{text.updatesMore} →</Link>
      </div>
      <ol>
        {messages.updates.slice(0, 5).map((update) => {
          const scene = 'scene' in update ? findScene(update.scene) : undefined;
          return (
            <li key={update.date + update.title}>
              <time dateTime={update.date}>{update.date.slice(5)}</time>
              <Link href={update.href}>{update.title}</Link>
              <span style={sceneStyle(scene)} className={scene ? '' : 'on-home-update-site'}>
                {scene ? scene.name : text.updateSiteTag}
              </span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

export function ToolShelf() {
  return (
    <section className="journal-panel journal-shelf" aria-label={nav.products}>
      <div className="journal-head">
        <h2>常用工具</h2>
        <Link href="/products">全部 {allProducts().length} 个 →</Link>
      </div>
      <ul>
        {shortcuts.map(([icon, title, href]) => (
          <li key={href}><Link href={href}><Icon name={icon} />{title}</Link></li>
        ))}
      </ul>
      <nav className="on-home-chips" aria-label={text.chipsLabel}>
        {messages.scenes.map((scene) => (
          <Link key={scene.code} href={topicHref(scene.code)} style={sceneStyle(scene)}>
            <Icon name={scene.icon} />{scene.name}
          </Link>
        ))}
      </nav>
    </section>
  );
}

export function CommunityPage({ questions = false, params }: { questions?: boolean; params: Record<string, unknown> }) {
  const query = typeof params.q === 'string' ? params.q.slice(0, 100).trim() : '';
  const topic = topics.find(id => id === params.topic) ?? '';
  const story = typeof params.story === 'string' ? params.story.slice(0, 70) : '';
  return (
    <div className="site-page journal-hub">
      <header>
        <h1>{questions ? nav.questions : nav.community}</h1>
        <p>{questions ? '看看别人试过什么办法，后来怎样了。' : '按城市和生活阶段找经历，也看看不同的选择。'}</p>
      </header>
      <div className="journal-layout">
        <StoryBoard key={JSON.stringify([query, topic, story])} questions={questions} query={query} topic={topic} story={story} />
        <aside className="journal-stack">
          <section className="journal-panel journal-notice">
            <h2>社区预览</h2>
            <p>标有「示例」的内容、昵称和地区均为虚构。公开投稿与留言还未开放，收藏仅保存在当前浏览器。</p>
            <Link href="/life">看站长的人生记录 →</Link>
          </section>
          <ToolShelf />
          <Updates />
          <section className="journal-panel journal-future">
            <h2>更多生活场景</h2>
            <p>筹备中</p>
            <ul>{['恋爱婚姻', '工作成长', '学习教育', '父母养老'].map((name) => <li key={name}>{name}</li>)}</ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
