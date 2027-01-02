import { isHiddenLearnModule } from '@/features/learn/hidden-modules';

/**
 * 全站文案集中管理。
 *
 * MVP 仅简体中文（D-11），但所有文案必须走这里，不得硬编码在组件中。
 * 这样将来接入 next-intl 时是机械替换，而不是全仓库翻找中文字符串（F-01）。
 */
export const messages = {
  resume: {
    title: '个人简历', private: '站长', home: '返回网站', print: '打印 / 存为 PDF',
    pin: '六位访问码', enter: '查看简历', leave: '退出查看', waiting: '正在验证…',
    hint: '请输入对方提供的六位数字，查看简历与证书。', invalid: '访问码不正确，请重新输入。',
    locked: '尝试次数过多，请稍后再试。', retry: '重新加载', original: '查看原图', unavailable: '简历暂时无法读取，请稍后重试。',
    login: '站长登录', restricted: '仅供招聘沟通，请勿转发个人材料。', access: '受邀查看',
    contact: '发送邮件', copy: '复制邮箱', copied: '已复制', manual: '请手动复制邮箱',
    jobs: '工作经历', projects: '代表项目', education: '教育与研究', archive: '证书与荣誉',
    paper: '研究论文', all: '全部', search: '搜索证书、赛事或作品', reset: '清空筛选',
    empty: '没有符合条件的记录', more: '查看更多', count: '项', total: '张图',
    zoom: '放大查看', fit: '适应窗口', close: '关闭', previous: '上一张', next: '下一张',
    failed: '图片加载失败，请刷新页面或重新登录。',
    note: '按证书和荣誉归类，附页与合照可在大图中翻阅。打印版仅包含简历正文。',
  },
  brand: {
    name: 'OneNova Lab',
    tagline: '记录自己的生活，借鉴别人的人生，让每一个人少走一些弯路。',
    taglineEn: 'Turn ideas into useful tools.',
  },

  /** ICP 备案号。M1 后改由后台 site_settings 的 site.icp_number 驱动（ADR-0008）。 */
  filing: {
    icpNumber: '沪ICP备2026037572号-1',
    icpUrl: 'https://beian.miit.gov.cn/',
    // 公安联网备案，2026-08-13 杨浦区网安支队审核通过
    psbNumber: '沪公网安备31011002008105号',
    psbUrl: 'https://beian.mps.gov.cn/#/query/webSearch?code=31011002008105',
  },

  nav: {
    home: '首页',
    products: '找工具',
    life: '人生记录',
    community: '生活分享',
    questions: '互助问答',
    downloads: '下载',
    learn: '学习',
    labs: '实验室',
    about: '关于',
    contact: '联系',
    // 只有站长能登录，写明白，访客不会去找注册入口，也不会以为用工具要先登录
    login: '站长登录',
    skipToContent: '跳转到主要内容',
    openMenu: '打开导航菜单',
    closeMenu: '关闭导航菜单',
    primaryNav: '主导航',
  },

  theme: {
    label: '主题',
    system: '跟随系统',
    light: '浅色',
    dark: '深色',
  },

  home: {
    /* 眉标为拉丁文，走大写 + 大字距（设计规范 §3.2） */
    heroEyebrow: 'Precision in Motion',
    heroTitle: '真实想法，做成真正可用的产品。',
    heroTitleEn: 'Ideas become useful products.',
    heroSubtitle: '记录自己的生活，借鉴别人的人生，让每一个人少走一些弯路。',
    exploreProducts: '探索产品',
    enterLabs: '进入实验室',
    goToDownloads: '前往下载',
    /* 轨道图是装饰，真实入口是下方的分类卡片；这句话给屏幕阅读器 */
    orbitAlt:
      'OneNova Lab 产品形态总览：移动应用、在线工具、桌面软件、浏览器扩展、互动学习与实验产品。',

    /* 这三个数字全部由目录实时算出，不写死 —— 写死就会和实际不符 */
    statProducts: '个产品',
    statLiveTools: '个已能在线使用',
    statLearnModules: '个学习模块',

    categoriesEyebrow: '按你要用的形态选',
    categoriesTitle: '六类产品形态',
    categoriesSubtitle: '每一类的展示方式不同，因为它们的用法本来就不一样。',

    featuredEyebrow: '先看它能解决什么问题',
    featuredTitle: '正在推进的产品',
    featuredSubtitle: '版本、体积与校验值会在后台录入后显示 —— 没有校验值的安装包不会上架。',

    /* 首屏控制台（2026-09 改版）。计数全部由目录实时算出 */
    consoleStatus: 'System online',
    consoleHud: 'Orbit {orbits} · Nodes {nodes} · Live {live}',
    consoleCountProducts: '{n} 个产品',
    consoleCountOnline: '{n} 个 · {live} 在线',
    consoleCountModules: '{n} 个模块',
    consoleCountEmpty: '待开放',
    tickerLabel: 'Products',
    tickerNav: '全部产品',
    tickerLive: '在线',
    tickerPlanned: '筹备中',
  },

  /* ADR-0018：首页 A「紧凑首屏 + 场景速览」。计数全部由目录实时算出，不写死 */
  playground: {
    heroTitleLead: '记录自己的生活，借鉴别人的人生，',
    heroTitleHighlight: '让每一个人少走一些弯路。',
    searchLabel: '搜索生活经验、问题和工具',
    searchPlaceholder: '搜经验、问题或工具',
    searchSubmit: '搜索',
    /* 首屏快捷入口直接取自 scenes，与产品中心的场景名保持一字不差 */
    chipsLabel: '按场景找',
    stats: '{products} 个工具 · {modules} 个互动学习模块，分在 {scenes} 个人生场景里',
    updatesTitle: '最近更新',
    updatesMore: '人生记录',
    updateSiteTag: '网站',
    scenesTitle: '遇到什么事，就从哪里开始',
    scenesAll: '看全部 {n} 项',
    sceneCount: '{n} 项',
    sceneMore: '还有 {n} 项',
    /* 末尾的虚线卡：场景会继续增加，这张卡说明这一点，也通向人生记录 */
    nextTitle: '下一件事',
    nextBody: '日子还长，新遇到的问题，会变成新的工具。',
    nextAction: '看人生记录',
    picksTitle: '今天可以试试',
    /* 精选三张：kicker 写「场景 · 用法」，颜色跟随产品的主场景 */
    picks: [
      {
        slug: 'mortgage-planner',
        kicker: '管好钱包 · 在线 / 手机',
        body: '组合贷与提前还款怎么比较？看方案，也看逐期还款计划。',
        action: '打开计算器',
      },
      {
        slug: 'deep-question',
        kicker: '跟上 AI · 换个视角',
        body: '一个问题的背后，还有哪些值得追问的事？',
        action: '开始提问',
      },
      {
        slug: 'fresh-parents',
        kicker: '学做爸妈 · 在线练习',
        body: '育儿知识先练一练：看解析、做自测，心里更有底。',
        action: '开始练习',
      },
    ],
    marqueeTitle: '每个工具，都从一个真实的麻烦开始',
    marqueeSubtitle: '停在卡片上会暂停，点开看它怎么解决。',
    /*
     * 滚动带只放站长自己做的、已上线的产品；同类只留最成熟的一个。
     * 串口调试工具保留标准版 XComPlus（原生版与它的版本关系尚未定案，注册表 N-03）。
     * 站外推荐（origin: curated）不放。
     */
    marqueeSkip: ['xcom-plus-native'],
    learnTitle: '边玩边学 · {n} 个互动模块',
    learnAction: '打开学习',
  },

  /*
   * 首页「最近更新」（ADR-0018）。手工维护，新的写在最前面，首页只取前 5 条。
   * 只记录公开功能，站长专属内容不列入。scene 可省略（网站本身的变化），href 必须是访客能打开的地址。
   */
  updates: [
    { date: '2026-12-13', title: '一新生活可添加到手机桌面', href: '/my' },
    { date: '2026-12-13', title: '新增「大家的生活」社区预览', href: '/community' },
    { date: '2026-12-12', title: '待产包分袋清单与新生儿问答', scene: 'family', href: '/tools/fresh-parents#bag' },
    { date: '2026-12-12', title: '新房家电清单与预算试算', scene: 'life', href: '/life/new-home' },
    { date: '2026-12-12', title: 'Model Y 的里程与续航记录', scene: 'life', href: '/life/model-y' },
    { date: '2026-12-12', title: '一周菜单与购物清单上线', scene: 'life', href: '/tools/mealie' },
    { date: '2026-12-12', title: '自制记忆卡片，按时复习', scene: 'learning', href: '/tools/anki' },
    { date: '2026-12-12', title: '新增进制转换和文本编解码', scene: 'work', href: '/tools/it-tools' },
    { date: '2026-11-07', title: '房贷计算器更新默认利率', scene: 'money', href: '/tools/mortgage-planner' },
    { date: '2026-10-26', title: '「信任的进化」上线', scene: 'learning', href: '/learn/evolution-of-trust' },
    { date: '2026-10-24', title: '新增「人生记录」：时间线与文章', href: '/life' },
    {
      date: '2026-10-24',
      title: '多帕速算收录上线',
      scene: 'family',
      href: '/learn/dopa-drill',
    },
    {
      date: '2026-10-05',
      title: '新手父母增加待产包清单',
      scene: 'family',
      href: '/tools/fresh-parents',
    },
    {
      date: '2026-10-04',
      title: '全国车牌字母速记更新为 V3 故事版',
      scene: 'learning',
      href: '/learn/plate-trainer',
    },
    {
      date: '2026-10-02',
      title: '股票分析工作台改为先选模块',
      scene: 'money',
      href: '/products/stock-pilot',
    },
  ],

  /* 人生记录（ADR-0018）：时间线 /life 与文章 /life/<slug>。文章正文在 features/life/articles.ts */
  life: {
    title: '人生记录',
    heading: '我的人生记录',
    subtitle: '从买车、布置新家到迎接宝宝，记下当时的选择，也给以后的自己留个对照。',
    did: '做了什么',
    wrote: '写了什么',
    upcomingTitle: '接下来',
    alwaysTitle: '贯穿始终',
    alwaysSubtitle: '不属于某一年，一直在做的几件事。',
    scenesTitle: '按场景看',
    recordsTitle: '记录',
    recordsEmpty: '第一篇记录正在写，写好会放在这里。',
    privacyTitle: '写家里的事，守这几条',
    privacyBody:
      '只写经历和方法；不放孩子的照片、姓名、具体生日和医院；涉及家人的内容先问过本人。',
    backToLife: '回到人生记录',
    onTimeline: '在时间线上',
    mentions: '这篇提到的',
    prev: '上一篇',
    next: '下一篇',
    readingTime: '约 {n} 分钟',
    draftBadge: '草稿',
    draftNotice: '草稿只在本地开发环境可见，正式站点不会列出，也打不开。',
    breadcrumb: '人生记录',
  },

  /*
   * 时间线节点，从将来排到过去。tools 引用产品或学习模块的 slug（下线的模块自动跳过）。
   * ⚠ 这里写的是站长本人的经历：本人没确认过的内容（年份、具体经历）不要补写，宁可不放。
   *   「成家」节点等站长补充年份与当时遇到的问题后再加。
   */
  lifeNodes: [
    {
      id: 'school',
      when: '以后',
      status: '提前准备',
      stage: '孩子上学',
      problem: '小学算术怎么练得不枯燥？先收藏一个，等用得上的时候再说。',
      scene: 'learning',
      tools: ['dopa-drill'],
      future: true,
    },
    {
      id: 'baby',
      when: '接下来',
      status: '即将',
      stage: '宝宝到来',
      problem: '0–3 岁会遇到的问题，到时候一件件记下来，能做成工具的就做。',
      scene: 'family',
      tools: [],
      future: true,
    },
    {
      id: 'expecting',
      when: '现在',
      status: '正在经历',
      stage: '迎接宝宝',
      problem: '孕期每一阶段该注意什么、待产包准备什么、新手爸妈先学什么，信息又多又乱。',
      scene: 'family',
      tools: ['bump-guide', 'fresh-parents'],
      current: true,
    },
    {
      id: 'new-home',
      when: '入住前',
      status: '预算示例',
      stage: '新房安家',
      problem: '全屋家电要花多少钱？哪些尺寸得在定柜之前确认，哪些可以等入住再添？',
      scene: 'life',
      tools: ['mortgage-planner'],
    },
    {
      id: 'site',
      when: '2026',
      status: '这个网站',
      stage: '把工具放到一个地方',
      problem: '工具越做越多，按手机、网页、电脑分类说不清；改成按人生场景分类，也开始写记录。',
      tools: [],
    },
    {
      id: 'model-y',
      when: '2024.11',
      status: '用车记录',
      stage: '买车与日常出行',
      problem: '开了三万多公里，Model Y 的表显续航变了多少？留一份可以回头对照的记录。',
      scene: 'life',
      tools: [],
    },
  ],

  lifeLanes: [
    {
      name: '工作里的卡点',
      scene: 'work',
      why: '调串口、批量抓图，通用工具总缺最常用的那几个功能。',
      tools: ['xcom-plus', 'xcom-plus-native', 'image-harvester'],
    },
    {
      name: '跟上 AI',
      scene: 'ai',
      why: '模型天天更新，想看懂它们，也想用得更好。',
      tools: ['daily-pulse', 'ai-model-hub', 'ai-model-world', 'ai-usage', 'deep-question'],
    },
    {
      name: '想做视频',
      scene: 'video',
      why: '一直想做视频，先把最卡的几步变成工具。',
      tools: ['idea-2-video', 'subtitle-studio', 'batch-vision-studio'],
    },
    {
      name: '过日子',
      scene: 'life',
      why: '房贷、认路、吃饭，生活里的账和小事。',
      tools: ['mortgage-planner', 'stock-pilot', 'shanghai-map', 'hot-pot-timer'],
    },
  ],

  footer: {
    discover: '发现',
    laboratory: '实验室',
    legal: '条款',
    allProducts: '全部工具',
    life: '人生记录',
    downloads: '下载中心',
    learn: '互动学习',
    labs: '探索实验',
    about: '关于我们',
    privacy: '隐私政策',
    terms: '用户协议',
    backToTop: '回到顶部',
  },
  /* 六类展示容器。line 对应产品注册表 §7 的产品线 code。 */
  categories: [
    {
      code: 'mobile',
      name: 'Mobile',
      nameZh: '移动应用',
      blurb: '装在手机上用的工具，扫码即可安装。',
      href: '/products?line=mobile',
    },
    {
      code: 'online',
      name: 'Web',
      nameZh: '在线工具',
      blurb: '打开网页就能用，不需要安装。',
      href: '/products?line=online',
    },
    {
      code: 'desktop',
      name: 'Desktop',
      nameZh: '桌面软件',
      blurb: '需要本地处理能力的工具，下载后离线运行。',
      href: '/products?line=desktop',
    },
    {
      code: 'extension',
      name: 'Extensions',
      nameZh: '浏览器扩展',
      blurb: '装进浏览器，处理你正在看的网页。',
      href: '/products?line=extension',
    },
    {
      code: 'learn',
      name: 'Learn',
      nameZh: '互动学习',
      blurb: '调参数、看曲线，把工程知识弄明白。',
      href: '/learn',
    },
    {
      code: 'labs',
      name: 'Labs',
      nameZh: '实验产品',
      blurb: '还在验证的想法，明确标注实验状态。',
      href: '/labs',
    },
  ],

  /*
   * 人生场景（ADR-0017）：产品中心与首页的主分类。
   *
   * 场景回答「遇到了什么事」，上面的 categories 回答「怎么拿到它」——
   * 场景是主分类，交付形态降为卡片标签与次级筛选。
   *
   * 命名规则：name 统一为 4 字动宾短语（访客想做的事），subtitle 一行写清里面有什么。
   * 新增场景只需追加一条，页面不用改：
   *   tone  取 tokens.css 的 --on-color-home-<tone> 与 -<tone>-ink 色对
   *   icon  取 PlaygroundIcon 的字形名，缺字形时回退为星形
   * 数组顺序即展示顺序。
   */
  scenes: [
    {
      code: 'family',
      name: '学做爸妈',
      subtitle: '孕期、育儿、陪孩子学',
      note: '第一次当爸妈，边学边做的几样东西。',
      tone: 'rose',
      icon: 'heart',
    },
    {
      code: 'ai',
      name: '跟上 AI',
      subtitle: '资讯、模型、用量、提问',
      note: '每天都有新模型，想看懂它们，也想用得更好。',
      tone: 'lilac',
      icon: 'sparkle',
    },
    {
      code: 'video',
      name: '做个视频',
      subtitle: '脚本、配音、字幕、成片',
      note: '一直想做视频，先把最卡的几步变成工具。',
      tone: 'peach',
      icon: 'video',
    },
    {
      code: 'work',
      name: '搞定工作',
      subtitle: '串口调试、批量抓图',
      note: '工作里反复卡住的地方，干脆自己动手做个工具。',
      tone: 'aqua',
      icon: 'toolbox',
    },
    {
      code: 'money',
      name: '管好钱包',
      subtitle: '房贷、投资、长期规划',
      note: '买房、还贷、理财，把长期的账算明白。',
      tone: 'sage',
      icon: 'wallet',
    },
    {
      code: 'life',
      name: '过好日子',
      subtitle: '认路、吃饭、通勤、小乐趣',
      note: '生活里的小事，也值得一个顺手的工具。',
      tone: 'butter',
      icon: 'home',
    },
    {
      code: 'learning',
      name: '边玩边学',
      subtitle: '名著、花草、地名、算术',
      note: '知识也可以边玩边懂，陪自己，也陪孩子。',
      tone: 'sky',
      icon: 'learn',
    },
  ],

  tools: {
    stockPilot: {
      name: '股票分析',
      slug: 'stock-pilot',
      eyebrow: '三种方法，从严谨到解释',
      title: '股票分析',
      subtitle:
        '方向与形态、涨跌原因、核心归因三种方法。私有工作台可提交服务器分析任务，历史样例可公开阅读。',
      privacy:
        '私有任务需要登录；股票代码和截止日期在服务器处理，大模型方法会调用配置的外部 API。私有任务报告仅本人可查看，保留 15 天。',
      /* 醒目位置，不可折叠 */
      disclaimer:
        '本页内容仅供学习研究与方法演示，不构成任何投资建议。报告为历史数据的样例输出，所涉个股仅作示例，不代表推荐买入或卖出。市场有风险，投资需谨慎。',
      methodQuestion: '回答的问题',
      usesLlm: '需要大模型',
      noLlm: '纯规则 · 不调用大模型',
      upstream: '基于开源项目',
      license: '协议',
      samples: '样例报告',
      dataDate: '数据截止',
      readReport: '阅读报告',
      download: '下载',
      backToOverview: '返回股票分析',
      historicalNote: '历史样例：以下为数据截止日当时的输出，不随行情更新。',
    },

    shanghaiMap: {
      name: '上海关键地点地图',
      slug: 'shanghai-map',
      eyebrow: '先搞清楚大致方位',
      title: '上海关键地点地图',
      subtitle:
        '常见镇、片区、交通枢纽与景点一图看全。设置「我的位置」后，可查看各地点相对你的方向与直线距离。',
      privacy: '定位只在你的浏览器里使用，不上传；底图来自天地图。',
      frameTitle: '上海关键地点互动地图',
    },

    petForge: {
      name: '桌面宠物工坊',
      slug: 'pet-forge-web',
      eyebrow: '上传一张照片，做只自己的宠物',
      title: '桌面宠物工坊',
      subtitle: '照片转定妆图，再转成能放在桌面上的卡通形象。',
      privacy: '照片在你的浏览器里压缩后才上传，生成结果不在服务器留存。',

      notConfigured: '这个功能还在筹备中。',
      notConfiguredDetail: '图像生成服务正在接入，接入后即可使用。',

      draftNote:
        '草稿只保存在这个标签页里，关掉就会丢。生成结果不在服务器留存，也不会被用于其他用途。',
      step1: '上传照片',
      step1Hint: '支持 PNG / JPEG / WebP。照片会在本机压缩到 1024px 以内再上传，省流量也更快。',
      step2: '生成定妆图',
      step3: '卡通化',
      step4: '命名',
      nameLabel: '给它起个名字',
      feedbackHint: '想调整什么？例如：颜色再亮一点',
      generate: '生成',
      regenerate: '重新生成',
      generating: '生成中…',
      triesLeft: '免费重试剩余 {n} 次',
      reset: '重新开始',
      errPhoto: '这张照片读不出来，换一张试试。',
      paidNote: '当前为免费预览。高清版本与动作帧导出需要付费，账号与支付体系上线后开放。',
    },

    freshParents: {
      name: '新手父母',
      slug: 'fresh-parents',
      eyebrow: '刷一遍，心里有底',
      title: '新手父母',
      subtitle:
        '按妈妈和宝宝分装产房、住院用品，查阅新生儿问答，也可以做知识自测、勾选回家前的准备清单。',
      privacy: '答题记录只留在这次会话里；清单勾选只存在你这台设备的浏览器里，不上传。',

      /* 育儿医疗内容，免责必须在最前面且不可折叠 */
      disclaimer:
        '本题库用于育儿知识自测，不构成医疗建议。宝宝出现异常或紧急情况请立即就医，不要依据本页内容自行处置。',

      modeLabel: '模式',
      modePractice: '练习',
      modeExam: '考试',
      categoryLabel: '分类',
      allCategories: '全部分类',
      /* 只公开已审核题（D-B1）。题量少是事实，如实说明比让人纳闷强 */
      bankMeta: '当前公开 {total} 道题。已发布不等于临床专家认证，内容仍在持续复核。',
      /* {pending} 由服务端按题库实时统计填入，不写死 —— 审核推进后数字会自己变 */
      bankPending:
        '另有 {pending} 道题尚未完成内容审核，暂不公开 —— 育儿医疗内容出错会伤到人，宁可少放也不放没审过的。审核完成后会陆续开放。',

      loading: '取题中…',
      multiHint: '多选题，可选多个选项。',
      check: '看答案',
      nextQuestion: '下一题',
      finish: '交卷',
      restart: '再来一轮',
      right: '正确',
      wrong: '错误',
      resultTitle: '本轮成绩',
      correctAnswer: '正确答案：',
      yourAnswer: '你选的：',
      sourceLabel: '来源：',
      empty: '这个范围下没有题目，试试放宽筛选。',
      loadFailed: '取题失败，可能是网络不稳。',
      retry: '重试',

      /* ── 待产包 / 前期准备清单 ── */
      tabsLabel: '新手父母功能',
      tabQuiz: '知识自测',
      tabBag: '待产包清单',
      tabFaq: '新生儿问答',
      tabPrep: '前期准备清单',
      checklistProgress: '已备 {done} / {total} 项',
      checklistProgressLabel: '准备进度',
      checklistOnlyTodo: '只看还没备的',
      checklistReset: '清空勾选',
      checklistResetConfirm: '确定清空「{title}」的全部勾选吗？',
      checklistNote:
        '清单由多份网友分享的待产包清单比对、去重整理而来，仅供参考。勾选只保存在这台设备的浏览器里，换设备或清理浏览器数据后会消失。',
      checklistGroupDone: '这一组都备好了。',
    },

    aiModelHub: {
      name: 'AI 模型中心',
      slug: 'ai-model-hub',
      eyebrow: '不用记，能查就行',
      title: 'AI 模型中心',
      subtitle:
        '39 家厂商的模型能力、开源状态与计价方式，可按国内/国外筛选，每条都附官方来源可一键核对。',
      privacy: '纯静态数据，不调用任何外部接口。',
      /* 与子站分工：这里管订阅价、命令行与插件，模型世界管评测、排行与时间线 */
      worldPrompt: '想看 600 多个模型的评测成绩、排行榜和发布时间线？',
      worldLink: '去 AI 模型世界',
      worldHref: 'https://models.onenovalab.com/',

      searchLabel: '搜索',
      searchHint: '厂商、模型名或能力关键词',
      regionLabel: '厂商归属',
      regionDomestic: '国内',
      regionOverseas: '国外',
      opennessLabel: '开源状态',
      multimodalLabel: '多模态',
      all: '全部',
      openSource: '开源',
      closedSource: '闭源',
      yes: '支持',
      no: '不支持',
      multimodalTag: '多模态',
      countSuffix: '条',
      asOf: '数据整理于',
      empty: '没有符合条件的模型，试试放宽筛选。',
      expand: '展开详情',
      collapse: '收起',
      expandAll: '展开全部',
      collapseAll: '收起全部',
      apiPrice: 'API 计价',
      subscriptionPrice: '订阅计价',
      cliAgent: 'CLI / Agent',
      plugin: '插件生态',
      verify: '核对来源',
      official: '官网',
      docs: '文档',
      pricing: '价格',
      disclaimer:
        '模型能力与价格变动频繁，本页只做索引与对照，任何决策前请点开来源链接核对官方最新信息。',
    },

    deepQuestion: {
      name: '深度提问',
      slug: 'deep-question',
      eyebrow: '换个问法，答案就不一样',
      title: '深度提问',
      subtitle: '十种出题原则，帮你把平庸的问题换成能问出东西的问题。',
      privacy: '收藏保存在你自己的浏览器里，不上传。',

      categoryLabel: '出题分类',
      nextBatch: '换一批',
      loading: '生成中…',
      sourceAi: 'AI 生成',
      sourceLocal: '来自本地题库',
      favorite: '收藏',
      favorited: '已收藏',
      copy: '复制',
      copied: '已复制',
      favorites: '收藏夹',
      clearFavorites: '清空',
      removeFavorite: '取消收藏',
      empty: '点「换一批」开始。',
      principleHint: '当前分类：{name}。',
      privacyNote: '未配置 AI 服务时会使用内置的 220 条题库，功能不受影响。',
    },

    mortgagePlanner: {
      name: '房贷计算器',
      slug: 'mortgage-planner',
      eyebrow: '打开就能算，不上传任何数据',
      title: '房贷计算器',
      subtitle: '组合贷、提前还款、月冲年冲，一次算清楚。',
      privacy: '全部计算在你的浏览器里完成，输入的金额不会离开这台设备。',
      reset: '重置',
      /* App 里金额一律以万元输入 */
      amountUnitWan: '万元',

      /* ── 1. 房屋信息 ── */
      houseSection: '房屋信息',
      housePrice: '房屋总价',
      housePriceHint: '如：420',
      agentFeeRate: '中介费率',
      agentFeeRateHint: '2.0',
      deedTaxRate: '契税率',
      deedTaxRateHint: '1.0',
      agentFee: '中介费',
      deedTax: '契税',
      totalCost: '购房总成本',

      /* ── 2. 首付与贷款 ── */
      fundingSection: '首付与贷款',
      downPayment: '首付金额',
      downPaymentHint: '如：200',
      effectiveDownPayment: '实际首付（含中介费+契税）',
      effectiveDownPaymentFormula: '= 首付 {down} + 税费 {extra}',
      downPaymentRate: '首付成数 {rate}',
      totalLoan: '贷款总额 {amount}',
      totalLoanFormula: '= 房价 − 首付（税费不计入贷款）',

      /* ── 3. 组合贷款配置 ── */
      combinedSection: '组合贷款配置',
      pfLoan: '公积金贷款',
      pfUnused: '未使用',
      pfLoanAmount: '贷款金额',
      pfLoanAmountHint: '0 表示不使用公积金',
      commercialLoan: '商业贷款',
      autoDerived: '自动推算',
      commercialAmountFormula: '（= 贷款总额 − 公积金）',
      annualRate: '年利率',
      pfRateHint: '2.6000',
      commercialRateHint: '3.0500',
      term: '期限',
      termHint: '360',
      termUnit: '月',

      /* ── 4. 还款方式 ── */
      repaymentSection: '还款方式',
      typeEqualPayment: '等额本息',
      typeEqualPrincipal: '等额本金',
      prepaymentModeLabel: '提前还款方式',
      modeReducePayment: '减少月供',
      modeShortenTerm: '缩短期限',

      /* ── 5. 提前还款计划 ── */
      prepaymentSection: '提前还款计划',
      addNode: '添加节点',
      prepaymentNoLoan: '请先设置贷款，才能添加提前还款',
      prepaymentEmpty: '暂无提前还款计划，点击上方添加（可分别针对公积金/商业贷）',
      prepaymentDialogAdd: '添加提前还款节点',
      yearLabel: '年份',
      monthLabel: '月份',
      yearUnit: '年',
      monthUnit: '月',
      prepayAmountHint: '提前还款金额（可只填一项）',
      prepayPeriodHint: '以本月（{date}）为第 1 期月供，所选月份是第 {n} 期；提前还款在当期月供之后发生。',
      prepayBeforeStart: '提前还款不能早于本月（第 1 期）',
      periodNo: '第 {n} 期',
      pfPrepay: '公积金提前还款',
      commercialPrepay: '商业贷提前还款',
      prepayNeedOne: '至少填写一项金额',
      prepayNegative: '提前还款金额不能为负数',
      confirm: '确定',
      cancel: '取消',
      remove: '删除',

      /* ── 6. 实时预览 ── */
      previewSection: '实时预览',
      firstMonthTotal: '合计首月月供',
      totalInterestSum: '合计总利息',
      pfMonthly: '公积金月供',
      commercialMonthly: '商业贷月供',

      /* ── 结果 ── */
      resultTitle: '购房计算结果',
      grandTotal: '购房全程总支出',
      grandTotalDown: '实际首付（首付 + 税费）',
      grandTotalPrincipal: '还款本金',
      grandTotalInterest: '支付利息',
      costTitle: '购房成本',
      costHousePrice: '房屋总价',
      costAgentFee: '中介费（{rate}）',
      costDeedTax: '契税（{rate}）',
      costExtra: '附加费（中介费 + 契税）',
      costDownPayment: '首付（首付成数 {rate}）',
      costTotalLoan: '贷款总额（房价 − 首付）',
      monthlyTitle: '月供',
      monthlySub: '首月合计',
      interestTitle: '利息',
      interestPf: '公积金利息',
      interestCommercial: '商业贷利息',
      interestTotal: '合计利息',
      interestGrand: '合计还款（本 + 息）',
      curveTitle: '剩余本金',
      pieTitle: '本金与利息占比',
      piePrincipal: '本金',
      pieInterest: '利息',
      scheduleTitle: '还款计划',
      schedulePf: '公积金还款计划',
      scheduleCommercial: '商业贷还款计划',
      colMonth: '期数',
      colPayment: '月供',
      colPrincipal: '本金',
      colInterest: '利息',
      colPrepayment: '提前还款',
      colBalance: '剩余本金',
      showAll: '显示全部 {n} 期',
      showLess: '收起',
      actualTerm: '实际还清',

      /* ── 月冲 / 年冲 ── */
      flushTitle: '月冲 vs 年冲',
      flushSubtitleCommercial: '以商业贷为例（公积金冲抵商业贷）',
      flushSubtitlePf: '以公积金贷款为例',
      flushMonthlyPf: '每月公积金入账',
      flushMonthly: '月冲',
      flushAnnual: '年冲',
      flushSaved: '年冲比月冲省',
      flushTerms: '月冲约 {monthly} 还清，年冲约 {annual} 还清。',
      flushNote:
        '月冲时公积金每月抵扣月供，本金按原计划减少，利息不变；年冲把一年的公积金一次性还本金，按缩短期限计算，期间月供需自行支付。',

      /* ── 校验 ── */
      errHousePrice: '请输入有效房价',
      errDownPayment: '请输入有效首付',
      errPfNegative: '公积金贷款金额不能为负数',
      errDownOverPrice: '首付不能超过房价',
      errRate: '利率需在 0 到 30 之间',
      errTerm: '期限需在 1 到 600 个月之间',
      errFeeRate: '费率需在 0 到 20 之间',
      errPfOverTotal: '不能超过贷款总额 {amount}',
      errFlushPf: '每月公积金入账不能为负数',
      noLoan: '当前为全款购房，没有贷款需要计算。',
      fixInput: '请先修正左侧输入，才能显示计算结果。',

      disclaimer:
        '计算结果按等额本息/等额本金标准公式得出，仅供参考。实际放款金额、利率调整与银行计息规则以贷款合同为准。',
    },
  },

  about: {
    eyebrow: '一个人做的，做给真的会用的人',
    title: '关于 OneNova Lab',
    lead: '这里的每个工具都来自一个真实需求 —— 大多数是我自己先遇到了问题，找不到顺手的东西，才动手做的。',

    /* 设计规范 §7 的个人化模块。中英并列，英文四行短句是刻意的节奏 */
    identityEn: ['Engineer.', 'Table tennis player.', 'AI explorer.', 'Always building.'],
    identityZh: ['工程师。', '乒乓球爱好者。', 'AI 探索者。', '持续学习，也持续创造。'],

    principlesTitle: '三条原则',
    principles: [
      {
        name: '直爽',
        body: '按钮写清楚点下去会发生什么，产品页第一行说明它解决什么问题。不写「赋能」「无限可能」这类话。',
      },
      {
        name: '精准',
        body: '版本号、文件大小、校验值该有就有，没有就写「还没有」，不放占位数字。房贷计算器的每个公式都配了对照教科书的测试。',
      },
      {
        name: '好奇',
        body: '在做什么、在试什么、最近改了什么，都摆在明面上。做砸的实验也留在 Labs 里，不删。',
      },
    ],

    buildTitle: '做事的方式',
    buildBody:
      '能在浏览器里算完的就不传服务器，需要本地处理能力的就做成桌面软件。不为了「都能在线用」而把用户的数据搬到别人机器上。',

    contactCta: '有问题或建议',
  },

  contact: {
    eyebrow: '直接说就行',
    title: '联系与反馈',
    lead: 'Bug、功能建议、合作咨询都欢迎。说清楚你遇到的具体情况，比说「不好用」有用得多。',

    channelsTitle: '联系方式',
    githubLabel: 'GitHub Issues',
    githubHint: '报 Bug 或提功能建议，这里最合适 —— 有记录、可追踪。',
    githubUrl: 'https://github.com/bitupbitwin/onenovalab.com/issues',

    formTitle: '站内反馈表单',
    formHint: '正在建设中。表单上线前，请走上面的 GitHub Issues。',

    bugTitle: '报 Bug 时最好带上',
    bugItems: [
      '你在哪个页面、点了什么',
      '你期望发生什么、实际发生了什么',
      '浏览器和系统版本',
      '如果是下载的软件，附上版本号',
    ],
  },

  productCard: {
    /* 素材缺失时的统一表述（产品注册表 §5）。不显示假版本号。 */
    noVersion: '版本信息待录入',
    noAsset: '演示素材即将补充',
    viewDetail: '查看详情',
    platformLabel: '平台',
    statusLive: '可用',
    statusPlanned: '准备中',
    useNow: '立即使用',
    /* 要下载安装的产品不在卡片上直接给下载，先进详情页了解（ADR-0021） */
    learnAndDownload: '了解并下载',
    /* 站外推荐：按钮写明去哪个网站，不冒充本站产品 */
    goExternal: '前往 {name}',
    openSubsite: '立即使用',
    solves: '解决什么问题',
    openModule: '开始学',
    /* 「我做的」与「我收藏的」要分清（ADR-0017）。标签必须带文字，hint 给悬停与读屏 */
    originCurated: '收录',
    originCuratedHint: '第三方作品，本站只做收录或推荐，不是 OneNova Lab 出品。',
    originAdapted: '开源改编',
    originAdaptedHint: '基于开源项目改造，详情页写明来源与协议。',
    scenesLabel: '所在场景',
  },

  productMedia: {
    galleryTitle: '软件界面',
    stepsTitle: '使用流程',
    videoTitle: '演示视频',
    hint: '截图来自真实软件，演示数据为示例内容。点击图片可放大查看。',
    enlarge: '放大查看',
    prev: '上一张',
    next: '下一张',
    close: '关闭',
  },

  /*
   * 产品目录（临时）。
   *
   * 数据源：docs/product-registry.md —— 正式名逐字符照抄，开发方无权修改。
   * M1 接入 catalog API 后整段删除，改由数据库驱动。
   *
   * containers：该产品出现在哪几类展示容器下。
   *   一个产品只有一条记录，跨形态靠这个数组表达，不建两条记录（注册表 §7）。
   *   例：SubtitleStudio 同时有 Web 版与 Windows 版 → ['online', 'desktop']
   *
   * keywords（可选）：访客常用的同义说法（如「提前还贷」），不显示，只参与搜索。
   *
   * scenes：所在的人生场景（ADR-0017），取 scenes 的 code。
   *   第一个是主场景，决定「全部」视图里卡片放在哪一组；其后最多再挂两个次场景。
   *
   * origin（可选）：不是本站原创的条目必须标注。
   *   'curated'  收录或站外推荐的第三方作品
   *   'adapted'  基于开源项目改造
   *
   * status：
   *   'live'    已经能用 —— 必须同时给出 toolHref（在线工具）或 downloadHref（下载页）
   *   'planned' 已确认要做，但还没上线。**不编版本号、不编体积、不编校验值**
   */
  catalog: [
    {
      slug: 'mortgage-planner',
      name: 'MortgagePlanner',
      displayName: '房贷计算器',
      containers: ['online', 'mobile'],
      scenes: ['money'],
      keywords: '提前还贷 房贷 贷款 月供 公积金 商贷 买房 首付 利息',
      problem: '组合贷每月还多少、提前还款到底省不省，算不清楚。',
      blurb: '房价、首付、公积金与商业贷分开算，提前还款按缩期或减额对比，逐期还款计划全列出来。',
      status: 'live',
      toolHref: '/tools/mortgage-planner',
      downloadHref: '/downloads/mortgage-planner',
    },
    {
      slug: 'deep-question',
      name: 'DeepQuestion',
      displayName: '深度提问',
      containers: ['online'],
      scenes: ['ai', 'learning'],
      keywords: '提问 提示词 prompt 追问 思考 AI',
      problem: '想不出好问题，问 AI 得到的答案永远停在表面。',
      blurb:
        '十种出题原则 —— 视角倒置、自指、隐藏陷阱、思想实验等 —— 把平庸的问题换成能问出东西的问题。内置 220 条题库。',
      status: 'live',
      toolHref: '/tools/deep-question',
    },
    {
      slug: 'pet-forge-web',
      name: 'PetForgeWeb',
      displayName: '桌面宠物工坊',
      containers: ['online'],
      scenes: ['life'],
      keywords: '桌宠 宠物 卡通 头像',
      problem: '想要一只自己的桌面宠物，但不会做。',
      blurb: '上传照片，转成定妆图再转成卡通形象。照片在本机压缩后上传，生成结果不在服务器留存。',
      // 2026-10-24：线上图像生成服务尚未接入（工具页显示「筹备中」），改为准备中；接入后改回 live 并加回 toolHref
      status: 'planned',
    },
    {
      slug: 'stock-pilot',
      name: 'StockPilot',
      displayName: '股票分析',
      containers: ['online'],
      scenes: ['money'],
      keywords: '炒股 A股 股市 行情 个股 涨跌',
      problem: '盯盘数据多，看不出重点。',
      blurb:
        '三种分析方法与历史样例报告，另设本人登录的服务器分析工作台。仅供学习研究，不构成投资建议。',
      status: 'live',
      toolHref: '/tools/stock-pilot',
    },
    {
      slug: 'daily-pulse',
      name: 'DailyPulse',
      displayName: '每日脉搏',
      containers: ['online'],
      scenes: ['ai'],
      keywords: 'AI新闻 资讯 日报 新闻',
      origin: 'curated',
      problem: '资讯太多，没时间逐条看。',
      blurb:
        'AI 行业每日精选与 AI 日报：先扫摘要，再点开感兴趣的内容。目前由第三方站点 AIHOT 提供，非本站出品。',
      status: 'live',
      // 站外推荐：只放链接、新标签页打开，不嵌入也不转载对方内容
      externalHref: 'https://aihot.news/',
      externalName: 'AIHOT',
    },
    {
      slug: 'ai-model-hub',
      name: 'AIModelHub',
      displayName: 'AI 模型中心',
      containers: ['online'],
      scenes: ['ai'],
      keywords: '大模型 LLM 模型对比 选型 价格 开源',
      problem: '模型太多、变化太快，选型时不知道该信哪份资料。',
      blurb: '39 家厂商的模型能力、开源状态与计价方式对照，每条都附官方来源，可一键核对。',
      status: 'live',
      toolHref: '/tools/ai-model-hub',
    },
    {
      slug: 'ai-model-world',
      name: 'AIModelWorld',
      displayName: 'AI 模型世界',
      containers: ['online'],
      scenes: ['ai'],
      keywords: '大模型 LLM 排行榜 评测 跑分 价格',
      origin: 'adapted',
      problem: '新模型天天发布，想知道谁最聪明、谁最会写代码、谁最划算。',
      blurb:
        '600 多个模型的第三方评测成绩、排行榜与发布时间线，每天自动同步。基于开源项目 ai-model-world 改造的独立子站。',
      status: 'live',
      externalHref: 'https://models.onenovalab.com/',
      externalName: 'AI 模型世界',
      ownSubsite: true,
    },
    {
      slug: 'shanghai-map',
      name: 'ShanghaiMap',
      displayName: '上海关键地点地图',
      containers: ['online'],
      scenes: ['life'],
      keywords: '地图 定位 方向 距离 上海',
      problem: '刚到上海，说起张江、川沙、虹桥，分不清在哪个方向、离自己多远。',
      blurb: '常见镇、片区、交通枢纽与景点一图看全，设置「我的位置」后显示各地点的方向与直线距离。',
      status: 'live',
      toolHref: '/tools/shanghai-map',
    },
    {
      slug: 'fresh-parents',
      name: 'FreshParents',
      displayName: '新手父母',
      containers: ['online'],
      scenes: ['family'],
      keywords: '育儿 宝宝 新生儿 喂奶 待产包 新手爸妈 产房 住院 分娩 问答',
      problem: '新手父母该学的东西零散，不知道自己到底掌握了没有。',
      blurb:
        '分袋整理产房和住院用品，查喂养、照护与产后复查问答，勾选回家前的准备清单。知识自测题经审核后才公开。',
      status: 'live',
      toolHref: '/tools/fresh-parents',
    },
    {
      slug: 'subtitle-studio',
      name: 'SubtitleStudio',
      displayName: '字幕工作室',
      containers: ['desktop'],
      scenes: ['video'],
      keywords: '字幕 翻译 语音识别 视频字幕 srt',
      problem: '字幕识别和翻译要在几个工具之间来回倒。',
      blurb:
        '字幕识别与翻译，Windows 桌面版。识别在本机完成，视频不上传。',
      status: 'live',
      downloadHref: '/downloads/subtitle-studio',
    },
    {
      slug: 'idea-2-video',
      name: 'Idea2Video',
      displayName: '想法成片',
      containers: ['desktop'],
      scenes: ['video'],
      keywords: '短视频 自媒体 脚本 配音 剪辑',
      problem: '有想法，但从脚本到成片的每一步都卡。',
      blurb:
        '从想法生成脚本、画面、配音与标题，接入你自己的 AI 服务。安装后程序名为「自媒体内容工作台」。',
      status: 'live',
      downloadHref: '/downloads/idea-2-video',
    },
    {
      slug: 'batch-vision-studio',
      name: 'BatchVisionStudio',
      displayName: '批量视频生成',
      containers: ['desktop'],
      scenes: ['video'],
      keywords: 'AI短剧 分镜 视频生成 短剧',
      origin: 'adapted',
      problem: '做一集 AI 短剧，剧本、角色、分镜、配音、合成要在好几个工具之间来回倒腾。',
      blurb:
        '本地 AI 短剧生成：剧本 → 角色与场景 → 分镜 → 视频合成，接入你自己的 AI 服务，素材不出本机。' +
        '基于开源项目 LocalMiniDrama（MIT 协议，作者 xuanyustudio）二次开发；安装后程序名为 LocalMiniDrama。',
      status: 'live',
      downloadHref: '/downloads/batch-vision-studio',
    },
    {
      slug: 'xcom-plus',
      name: 'XComPlus',
      displayName: '串口调试工具',
      containers: ['desktop'],
      scenes: ['work'],
      keywords: '串口 COM serial 单片机 调试助手',
      problem: '调串口时，通用工具缺的正好是最常用的那几个功能。',
      blurb: '开发者串口工具，定制升级版。',
      status: 'live',
      downloadHref: '/downloads/xcom-plus',
    },
    {
      slug: 'xcom-plus-native',
      name: 'XComPlusNative',
      displayName: '串口调试工具（原生版）',
      containers: ['desktop'],
      scenes: ['work'],
      keywords: '串口 COM serial 单片机 调试助手 轻量',
      problem: '调串口时想要一个打开就用、几乎不占资源的轻量工具。',
      blurb: '原生版串口工具，安装包不到 0.5 MB，启动更快、占用更低。',
      status: 'live',
      downloadHref: '/downloads/xcom-plus-native',
    },
    {
      slug: 'ai-usage',
      name: 'AIUsage',
      displayName: 'AI 用量监控',
      containers: ['desktop'],
      scenes: ['ai'],
      keywords: '额度 token 用量 账单 订阅',
      problem: '几个 AI 平台各用各的，月底才发现超额。',
      blurb: '多个 AI 平台的额度与用量集中在一个看板里，快到上限提前看见。',
      status: 'live',
      downloadHref: '/downloads/ai-usage',
    },
    {
      slug: 'image-harvester',
      name: 'ImageHarvester',
      displayName: '网页图片批量抓取',
      containers: ['extension'],
      scenes: ['work', 'video'],
      keywords: '下载图片 批量下载 爬图 保存图片 插件',
      problem: '一个网页上几十张图，右键另存要点几十次。',
      blurb:
        '抓取网页图片，按尺寸、格式和方向筛选，批量命名并逐张或打包保存。',
      status: 'live',
      downloadHref: '/downloads/image-harvester',
    },
    {
      slug: 'hot-pot-timer',
      name: 'HotPotTimer',
      displayName: '火锅计时器',
      containers: ['mobile'],
      scenes: ['life'],
      keywords: '火锅 涮菜 计时器 倒计时',
      problem: '涮火锅各种食材熟得快慢不一，全靠猜。',
      blurb:
        '多种食材独立倒计时，用光圈、声音和震动提示时间状态。Android 版可直接下载安装，安装后名为「火锅捞捞」。',
      status: 'live',
      downloadHref: '/downloads/hot-pot-timer',
    },
    {
      slug: 'road-listen',
      name: 'RoadListen',
      displayName: '路听',
      containers: ['mobile'],
      scenes: ['life'],
      keywords: '朗读 听书 通勤 开车',
      problem: '通勤路上手不能用，但想把资料过一遍。',
      blurb: '把文档念给开车或通勤中的你听。后台播放依赖系统能力，只做手机端。',
      status: 'planned',
    },
    {
      slug: 'bump-guide',
      name: 'BumpGuide',
      displayName: '孕期指导',
      containers: ['mobile'],
      scenes: ['family'],
      keywords: '怀孕 孕妇 孕周 产检 胎动 宫缩',
      problem: '孕期每一阶段该注意什么，信息又多又乱。',
      blurb:
        '按孕周查看时间线，切换孕妈与准爸爸视角，记录产检事项、胎动、宫缩与待产清单。Android 版可直接下载安装，安装后名为「孕育时光」。',
      status: 'live',
      downloadHref: '/downloads/bump-guide',
    },
    ...integratedCatalog,
  ],

  products: {
    searchLabel: '搜索产品',
    searchPlaceholder: '输入工具名称或想解决的问题',
    searchSubmit: '搜索',
    searchReset: '清除搜索',
    title: '产品中心',
    eyebrow: '按你遇到的事情找',
    subtitle: '从成家、育儿到工作和爱好，一路遇到的问题，在这里找对应的小工具。',
    empty: '这里暂时还没有内容，换个场景或形态看看。',
    placeholder: '产品数据将在后台录入后展示。',
    filterAll: '全部',
    countSuffix: '项',
    sceneFilterLabel: '人生场景',
    /* 交付形态降为次级筛选：只回答「现在能不能直接用」 */
    formFilterLabel: '形态',
    formAll: '不限',
    sceneViewAll: '只看这一类（{n}）',
    searchResultTitle: '搜索',
    filterLabel: '筛选',
    filterAllMark: '全',
    lifeTip: '这些工具是怎么来的？',
    lifeTipAction: '看人生记录',
    /* 一个产品可以同时属于多类交付形态，所以用「出现在」而不是「属于」 */
    alsoIn: '也提供',
    backToProducts: '返回产品中心',
    notFound: '没有这个产品。',
    formLabel: '交付形态',
    runInBrowser: '在浏览器里直接运行，不需要安装。',
    installLocally: '下载安装包，在你自己的电脑上运行。下载页提供版本号、体积与 SHA-256 校验值。',
    alsoInstallable: '也可以下载安装包离线使用。下载页提供版本号、体积与 SHA-256 校验值。',
    plannedNotice: '还在准备中，上线后可以在这里直接使用或下载。',
    /* 要下载的产品：下载放在详情页里，先看介绍再下载（ADR-0021） */
    install: '下载安装',
    downloadTitle: '下载与安装',
    platformEdition: '{platform} 版',
    checksumAndHistory: '校验值与历史版本',
    /* 工具页标题下：同一个产品还有安装包时提一句 */
    alsoApp: '这个工具也有 {platforms} 版，',
    externalNotice:
      '这是站外推荐，内容由第三方网站 {name}（{host}）提供，不是 OneNova Lab 出品。点击后在新标签页打开，本站不会向对方传递你的任何信息。',
    subsiteNotice:
      'OneNova Lab 的独立子站（{host}），基于程序员鱼皮的开源项目 ai-model-world（MIT 协议）改造。评测数据来自 Epoch AI、LiveBench、models.dev 等公开来源，每天自动同步两次。',
  },

  downloads: {
    title: '下载中心',
    subtitle: '电脑软件、手机应用和浏览器扩展，选好平台直接下载。',
    platformLabel: '平台',
    sceneLabel: '人生场景',
    /* 侧栏的平台分组，按交付形态归类；同时有在线版的产品照样归到它的安装形态下 */
    platforms: { desktop: '电脑软件', mobile: '手机应用', extension: '浏览器扩展' },
    placeholder: '安装包将在后台登记后展示。',

    filterAll: '全部',
    platformWindows: 'Windows',
    platformAndroid: 'Android',
    platformChrome: 'Chrome',

    latest: '最新版本',
    version: '版本',
    releasedAt: '发布日期',
    size: '文件大小',
    checksum: 'SHA-256',
    requirements: '系统要求',
    fileName: '文件名',
    history: '历史版本',
    notes: '说明',

    download: '下载',
    downloadFor: '下载 {platform} 版',
    copyChecksum: '复制校验值',
    checksumCopied: '已复制',
    verifyHint: '下载后建议核对校验值，确认文件完整且未被篡改。',
    verifyCommandLabel: '校验命令',

    noRelease: '这个产品还没有发布安装包。',
    noReleaseDetail: '安装包上传并登记校验值后会出现在这里。我们不会先放一个占位版本号。',
    empty: '这一类下暂时没有可下载的产品。',
    backToDownloads: '返回下载中心',
    notFound: '没有这个产品。',
    countSuffix: '个产品',
  },

  learn: {
    title: '互动学习',
    subtitle: '用测验、速记和即时反馈学东西：从名著、花卉到全国地名、车牌和名牌，而不是死记硬背。',
    openModule: '开始学',
    categoryLabel: '分类',
    allLabel: '全部',
    countSuffix: '个模块',
    backToLearn: '返回学习模块',
    /* 模块在 iframe 里独立运行，这句给屏幕阅读器 */
    frameLabel: '互动学习模块内容',
    moduleNotFound: '没有这个学习模块。',
  },

  /*
   * 公开 Learn 模块注册表。对应产品注册表 §2。
   *
   * 当前是移植三阶段的**第一阶段**：原样移植 HTML/JS/CSS，接入 OneNova Learn 导航壳。
   * 第二阶段统一样式与令牌，第三阶段组件化并接入学习进度。
   *
   * entry 指向 public/learn-modules/ 下的静态文件。
   * 路径特意不叫 /learn/*，避免与 App Router 的 /learn 路由冲突。
   *
   * scenes 与产品目录同义（ADR-0017）：模块也按人生场景出现在产品中心。
   * progressKeys：模块写进 localStorage 的进度键，站长登录后按这些键同步到服务器（ADR-0019）。
   *   只有 persistProgress 的模块才有；模块改了存储键必须同步改这里，否则进度不会同步。
   * 第三方作品额外给 origin 与 credit，页面上写明原作与「非官方」。
   */
  /* 学习页侧栏的分类（ADR-0020）。模块用 category 引用 code；数组顺序即展示顺序 */
  learnCategories: [
    { code: 'memory', name: '全国速记' },
    { code: 'literature', name: '名著故事' },
    { code: 'nature', name: '自然观察' },
    { code: 'math', name: '算术练习' },
  ],

  learnModules: [
    {
      slug: 'evolution-of-trust',
      name: '互动博弈',
      title: '信任的进化',
      blurb: '从一次选择到反复合作，亲手试试看信任如何建立。Nicky Case 原作的非官方简体中文收录，已替换非商用音效。',
      meta: '互动博弈 · 合作与信任',
      entry: '/learn-modules/evolution-of-trust/index.html',
      category: 'memory',
      scenes: ['learning'],
      origin: 'adapted',
      credit: '原作 Nicky Case，中文翻译吴桐、唐鳳（dccxi/trust-zh-CN），主作品与翻译 CC0；背景音乐 Komiku（CC0），音效改为本站合成。',
    },
    {
      slug: 'mingzhu-stories',
      name: '名著',
      title: '名著故事馆',
      blurb: '三国演义与水浒传的经典故事，配时间线、人物与出处回目，按主题标签浏览。',
      meta: '2 部名著 · 86 个故事',
      entry: '/learn-modules/mingzhu-stories/index.html',
      category: 'literature',
      scenes: ['learning'],
      persistProgress: true,
      progressKeys: ['mingzhu-v1'],
    },
    {
      slug: 'baihuapu',
      name: '花卉',
      title: '百花谱',
      blurb: '按季节与场景认识常见花卉：看花瓣、花心与形态特征，配一句好记的口诀。',
      meta: '100 种花 · 10 组',
      entry: '/learn-modules/baihuapu/index.html',
      category: 'nature',
      scenes: ['learning'],
      persistProgress: true,
      progressKeys: ['baihuapu-v1'],
      // 每种花可跳到百度图片看实拍，需要在新标签页打开链接
      allowPopups: true,
    },
    {
      slug: 'geo-trainer',
      name: '地名',
      title: '全国地名速记',
      blurb: '按省份认识地级市、县级市与出名的地方，学习、测验、速查三种模式。',
      meta: '31 个省级行政区',
      entry: '/learn-modules/geo-trainer/index.html',
      category: 'memory',
      scenes: ['learning'],
      persistProgress: true,
      progressKeys: ['geo-stats-v1'],
    },
    {
      slug: 'plate-trainer',
      name: '车牌',
      title: '全国车牌字母速记',
      blurb:
        '把全国车牌代码串成完整故事，点击关键词看城市与字母的关系；支持学习、测验、默写和速查。',
      meta: 'V3 · 28 组故事 · 347 条记忆',
      entry: '/learn-modules/plate-trainer/index.html',
      category: 'memory',
      scenes: ['learning'],
      persistProgress: true,
      progressKeys: ['plate-stats-v1'],
      allowPopups: true,
    },
    {
      slug: 'brand-trainer',
      name: '名产',
      title: '全国名牌速记',
      blurb: '各省知名品牌、特产与方言，编进一段段城市小故事里记忆。',
      meta: '28 组 · 学习 / 测验 / 速查',
      entry: '/learn-modules/brand-trainer/index.html',
      category: 'memory',
      scenes: ['learning'],
      persistProgress: true,
      progressKeys: ['brand-stats-v1'],
    },
    {
      slug: 'lianlian',
      name: '游戏',
      title: '省份名牌连连看',
      blurb: '把品牌和它的省份连起来：题库来自「全国名牌速记」，边玩边巩固。',
      meta: '3 档难度 · 4 类名牌',
      entry: '/learn-modules/lianlian/index.html',
      category: 'memory',
      scenes: ['learning'],
      persistProgress: true,
      progressKeys: ['lianlian-best-v1'],
    },
    {
      slug: 'dopa-drill',
      name: '算术',
      title: '多帕速算',
      blurb:
        '小学 1–6 年级 58 项算术技能闯关：竖式、小数、分数都有，每答对一题，舞台和音乐就热闹一档。',
      meta: '58 项技能 · 1–6 年级',
      entry: '/learn-modules/dopa-drill/index.html',
      category: 'math',
      scenes: ['family', 'learning'],
      // 奖杯、打卡与闯关进度存在 localStorage。第三方代码已逐文件审过：
      // 不发网络请求、不加载外部脚本、存储键都以 dopa-drill 开头（ADR-0017）
      persistProgress: true,
      progressKeys: ['dopa-drill:v1', 'dopa-drill-lang'],
      // 设置里的原作致谢链接在新标签页打开 GitHub
      allowPopups: true,
      origin: 'curated',
      credit:
        '非官方中文版，原样收录。原作 gear_machine（@grmchn4ai），中文化 yuanyang749；代码 MIT 协议，角色与名称仅限非商用。',
    },
    // 暂时下线的模块（见 features/learn/hidden-modules.ts）在这里统一过滤，
    // 列表、首页、计数和 /learn/[module] 都读这一份，不会漏掉某个入口；
    // 产品中心的场景视图也读这一份（ADR-0017），下线模块不会出现在任何场景里
  ].filter((module) => !isHiddenLearnModule(module.slug)),

  labs: {
    title: 'OneNova Labs',
    subtitle: '实验性项目的公开入口。',
    comingSoonTitle: '实验室筹备中',
    comingSoonBody: '当前没有对外开放的实验项目。项目需要满足准入标准后才会出现在这里。',
    criteriaTitle: '准入标准',
    criteria: [
      '有明确的问题定义和目标用户',
      '至少有可演示的原型或概念验证',
      '页面明确标注实验状态',
      '不影响主品牌稳定产品的体验',
    ],
    stagesTitle: '状态标签',
    stages: [
      { code: 'Concept', meaning: '只有概念、设计或演示', expectation: '不承诺可用性' },
      { code: 'Alpha', meaning: '核心功能可演示，变化较大', expectation: '允许错误与数据丢失' },
      { code: 'Beta', meaning: '主要功能可用，正在验证', expectation: '鼓励反馈，不保证完全稳定' },
      { code: 'Candidate', meaning: '接近正式发布', expectation: '进行最后验证和迁移' },
      { code: 'Graduated', meaning: '已从 Labs 毕业', expectation: '进入正式产品线' },
      { code: 'Archived', meaning: '暂停或终止', expectation: '保留说明，不再维护' },
    ],
  },

  /* ADR-0019：只有站长本人登录，用来同步学习进度；本站不开放注册（网安建议，不存他人信息） */
  account: {
    loginTitle: '站长登录',
    loginSubtitle: '仅站长本人使用。登录后，学习模块的进度会同步到站长自己的服务器，换设备也能接着学。',
    noRegister: '本站不开放注册，访客无需登录，进度照常保存在自己的浏览器里。',
    passwordLabel: '密码',
    submit: '登录',
    submitting: '登录中…',
    checking: '正在确认登录状态…',
    signedIn: '已登录。打开任意学习模块，进度会自动同步。',
    goLearn: '去学习',
    logout: '退出登录',
    logoutFailed: '退出失败，请重试。',
    /* 页头头像菜单：登录后取代「登录」按钮 */
    menu: {
      label: '站长菜单',
      avatar: '禹',
      name: '站长',
      badge: '已登录',
      note: '学习进度会自动同步到你的服务器',
      learn: '学习模块',
      life: '人生记录',
      family: '小家计划',
      familyHref: '/tools/fresh-parents/family',
      stock: '股票工作台',
    },
    errors: {
      invalid_password: '密码不对。',
      login_locked: '输错次数太多，登录已暂停一小时。',
      login_busy: '正在处理上一次登录，请稍候再试。',
      owner_unconfigured: '服务器还没有配置站长密码。',
      rate_limited: '尝试太频繁，请过一会儿再试。',
      network: '连不上服务器，请稍后再试。',
    },
  },

  /* 学习模块页顶栏的同步状态（ADR-0019） */
  progressSync: {
    local: '进度只存在本机',
    checking: '正在同步…',
    synced: '已同步',
    syncing: '同步中…',
    error: '同步失败，稍后自动重试',
    expired: '登录已过期，进度只存在本机',
    replaced: '已换成另一台设备上更新的进度',
    loginHint: '登录后可同步',
  },

  common: {
    comingSoon: '即将开放',
    notFoundTitle: '页面不存在',
    notFoundBody: '你访问的页面可能已被移动或删除。',
    errorTitle: '出了点问题',
    errorBody: '请求处理失败，请稍后重试。',
    backHome: '返回首页',
    devBanner: '开发环境 · 未对外发布',
  },
} as const;

export type Messages = typeof messages;

/** 当前唯一语言。接入 next-intl 后由 locale 决定返回哪份文案。 */
export function t(): Messages {
  return messages;
}
import { integratedCatalog } from '@/features/integrations/catalog';
