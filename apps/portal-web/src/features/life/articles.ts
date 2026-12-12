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
    slug: 'new-home',
    title: '新房安家，先算一遍全屋家电',
    date: '2026-12-12',
    stage: 'new-home',
    summary: '把一张家电清单当作新家的采购方案。先看钱花在哪几个空间，再按装修进度，想清楚哪些要先定尺寸、哪些可以晚点买。',
    mentions: ['mortgage-planner'],
    published: true,
    body: `## 下单之前，先走一遍新家

**定柜前，拿到尺寸图。** 先让商家确认完整型号，尤其是清单里只写了系列名的灶具。把冰箱、洗碗机、蒸烤箱的安装图交给设计师，核对柜体开口、门板和检修空间。洗碗机门完全打开时，旁边的抽屉还能拉开吗？

**水电定位前，确认谁来装。** 把扫地机基站、洗衣机和两处马桶的位置一起标在平面图上。请对应的安装人员现场确认条件，把额外材料和上门费用单独记下。两款马桶分别核对坑距，别用同一张测量单。

**约送货前，量一遍搬运路线。** 100 寸电视和冰箱要看带包装的尺寸。从单元门、电梯门到走廊转角都量一遍，提前问清搬运费和无法入户时的退换约定。还没决定挂墙还是放电视柜，可以先留预算，晚点收货。

**入住时，逐件验收。** 核对型号、外观和配件，请安装人员演示日常使用，确认能正常开关、排水或运行后再签收。发票、序列号、保修起算日和售后联系方式留在自己的档案里。

> 上面的合计只覆盖清单里的商品。运费、安装、辅材和改柜费另列，算每月固定开销时也可以用[房贷计算器](/tools/mortgage-planner)。`,
  },
  {
    slug: 'model-y',
    title: '我的 Model Y，开过三万公里',
    date: '2026-12-12',
    stage: 'model-y',
    summary: '2024 年 11 月 16 日买下这辆特斯拉 Model Y，2024 款标准版后驱。把刚买车时记下的续航和这一次的仪表读数放到一起。',
    mentions: [],
    published: true,
    body: `## 少了 1 公里，能说明什么？

这两次表显只差 1 公里。记录里没有两次的电量百分比、气温和测量条件，单凭这两个数字，无法判断电池容量衰减了多少。

[特斯拉的续航说明](https://www.tesla.cn/support/range)提到，表显里程按剩余电量和额定能耗估算。出发前想知道这趟路能跑多远，还得结合路线、天气和实际能耗看。

## 下次怎么记

再到一个里程节点时，一起记下日期、总里程、电量百分比和表显续航。尽量选相近的电量和环境条件，便于回看。行程实测单独记起止电量和行驶距离，别把两类读数混在一起。`,
  },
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

这个网站其实是我自己一路遇到的问题：工作里经常要调串口；喜欢追 AI 的新东西；一直想做视频；刚成家，宝宝也快要来了。所以分成了七个场景，名字都是四个字、都是一件想做的事：学做爸妈、跟上 AI、做个视频、搞定工作、管好钱包、过好日子、边玩边学。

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
