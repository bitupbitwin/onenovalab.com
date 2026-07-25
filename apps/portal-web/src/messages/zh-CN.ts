/**
 * 全站文案集中管理。
 *
 * MVP 仅简体中文（D-11），但所有文案必须走这里，不得硬编码在组件中。
 * 这样将来接入 next-intl 时是机械替换，而不是全仓库翻找中文字符串（F-01）。
 */
export const messages = {
  brand: {
    name: 'OneNova Lab',
    tagline: '把想法，做成真正有用的工具。',
    taglineEn: 'Turn ideas into useful tools.',
  },

  nav: {
    home: '首页',
    products: '产品',
    downloads: '下载',
    learn: '学习',
    labs: '实验室',
    about: '关于',
    contact: '联系',
    login: '登录',
    skipToContent: '跳转到主要内容',
  },

  home: {
    heroTitle: '把想法，做成真正有用的工具',
    heroSubtitle: '移动应用、桌面软件、在线工具与互动学习内容，统一在 OneNova Lab。',
    exploreProducts: '浏览产品',
    goToDownloads: '前往下载',
  },

  products: {
    title: '产品中心',
    subtitle: '按平台、类型与定价方式浏览全部产品。',
    empty: '暂无符合条件的产品，试试调整筛选条件。',
    placeholder: '产品数据将在后台录入后展示。',
  },

  downloads: {
    title: '下载中心',
    subtitle: '按平台获取安装包，每个文件均提供 SHA-256 校验值。',
    placeholder: '安装包将在后台登记后展示。',
  },

  learn: {
    title: 'OneNova Learn',
    subtitle: '用滑块、曲线、仿真和即时反馈理解工程知识，而不是背公式。',
    comingSoonTitle: '互动学习模块即将上线',
    comingSoonBody: 'PID 与 FRA 两个模块正在准备中，上线后可直接在浏览器里调参数、看响应曲线。',
  },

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

  account: {
    loginTitle: '登录',
    loginSubtitle: '当前仅开放管理员登录。',
    registerNotice: '公众注册即将开放',
    registerNoticeBody: '统一账号体系正在建设中，开放后可用于保存学习进度、订单与授权信息。',
    emailLabel: '邮箱',
    passwordLabel: '密码',
    submit: '登录',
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
