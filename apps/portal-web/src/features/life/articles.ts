/**
 * 人生记录的文章（ADR-0018）。
 *
 * 正文是 Markdown，渲染见 render.ts（原始 HTML 一律转义）。
 * 文章写的是站长本人的经历和观点，**只有站长确认过的才把 published 改成 true**：
 *   - published: false 的草稿只在本地开发环境可见（列表里带「草稿」标记，可直接打开预览）；
 *   - 生产构建里草稿既不出现在列表，也不生成页面（/life/<slug> 返回 404）。
 *
 * stage 对应 messages.lifeNodes 的 id；mentions 引用产品或学习模块的 slug。
 */
export type LifeArticle = {
  slug: string;
  title: string;
  date: string;
  stage: string;
  summary: string;
  mentions: readonly string[];
  published: boolean;
  body: string;
};

export const lifeArticles: readonly LifeArticle[] = [
  {
    slug: 'why-life-scenes',
    title: '为什么把网站改成按人生场景分类',
    date: '2026-10-24',
    stage: 'site',
    summary:
      '工具越做越多，以前按「手机、网页、电脑、浏览器」分，连我自己找起来都费劲。这次换了个角度：先问你遇到了什么事。',
    mentions: ['dopa-drill', 'daily-pulse'],
    // 2026-10-24 站长确认内容后发布
    published: true,
    body: `## 以前的分法，回答的是「怎么拿到它」

原来的产品中心有四个筛选：移动应用 4 个、在线工具 9 个、桌面软件 6 个、浏览器扩展 1 个。可是来的人想的不是「我要找一个桌面软件」，而是「房贷怎么算」「孕期该注意什么」。形态只有在决定「现在能不能直接用」的时候才重要。

## 现在的分法，回答的是「遇到了什么事」

这个网站其实是我自己一路遇到的问题：工作里调串口、学控制原理；喜欢追 AI 的新东西；一直想做视频；刚成家，宝宝也快要来了。所以分成了七个场景，名字都是四个字、都是一件想做的事：学做爸妈、跟上 AI、做个视频、搞定工作、管好钱包、过好日子、边玩边学。

> 名字负责有温度，副标题负责说清楚。

## 为什么没用「工作、生活、娱乐、爱好」

这四个词是按我自己的时间怎么分来划的，来的人不会这样找东西。而且同一个工具，对我是工作，对别人可能是爱好，放哪都觉得重叠。

## 别人的作品，单独标出来

有几样不是我做的：每日脉搏来自 AIHOT，多帕速算是别人的开源游戏的中文版，我只是收录。它们会带「收录」或「开源改编」的标记，不混成我自己的东西。

想直接找工具，可以去[产品中心](/products)按场景挑。`,
  },
];

/** 生产环境只给已发布的文章；开发与测试环境连草稿一起给，方便预览 */
export function visibleArticles(): readonly LifeArticle[] {
  const showDrafts = process.env.NODE_ENV !== 'production';
  return [...lifeArticles]
    .filter((article) => article.published || showDrafts)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function findArticle(slug: string): LifeArticle | undefined {
  return visibleArticles().find((article) => article.slug === slug);
}

export function articlesInStage(stage: string): readonly LifeArticle[] {
  return visibleArticles().filter((article) => article.stage === stage);
}

/** 中文按每分钟约 400 字估算，最少 1 分钟 */
export function readingMinutes(article: LifeArticle): number {
  return Math.max(1, Math.round(article.body.replace(/\s+/g, '').length / 400));
}
