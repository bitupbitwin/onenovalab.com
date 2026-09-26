/**
 * 股票分析（StockPilot）的样例报告登记表。
 *
 * 形态定案（2026-09-26，产品负责人）：**介绍页 + 历史样例报告**，不提供在线实时分析。
 *   - 报告在开发机上用本地工具生成，原文件放在 public/reports/stock-pilot/ 下，
 *     网页直接渲染 Markdown，同时提供原文件下载；
 *   - 每一页都带免责声明：仅供学习研究，不构成投资建议；
 *   - 上游开源项目逐一注明来源与协议。
 *
 * 新增报告：把文件放进 public/reports/stock-pilot/<method>/，在下面登记一条即可。
 * 文件名只用 ASCII（URL 与下载都更稳），中文标题写在 title 里。
 */

export type ReportFile = {
  /** 下载按钮文字，如 Markdown / JSON */
  label: string;
  /** public/ 下的相对路径 */
  path: string;
  /** 另存为时的建议文件名，可含中文 */
  saveAs: string;
};

export type StockReport = {
  slug: string;
  title: string;
  /** 标的，如「深南电路 002916.SZ」 */
  subject: string;
  /** 数据截止日 */
  dataDate: string;
  /** 页面渲染所用的 Markdown，public/ 下的相对路径 */
  markdown: string;
  files: readonly ReportFile[];
};

export type StockMethod = {
  slug: string;
  name: string;
  displayName: string;
  /** 这一方法回答的问题 */
  question: string;
  summary: string;
  /** 是否需要大模型：影响「能否在本地零成本复现」 */
  usesLlm: boolean;
  upstream?: { name: string; url: string; license: string };
  reports: readonly StockReport[];
  /** 暂无样例时的说明 */
  pendingNote?: string;
};

const BASE = 'reports/stock-pilot';

export const STOCK_METHODS: readonly StockMethod[] = [
  {
    slug: 'structure-scanner',
    name: 'StructureScanner',
    displayName: '方向与形态节点分析',
    question: '方向还吵吗？什么时候才算清楚？清楚后向哪？',
    summary:
      '把「等结构」量化成方向清晰度与状态机：无结构、搭台、临界突破、放量突破、回踩确认、假突破等。' +
      '纯规则、不调用大模型；给不出日期时直接说「不知道」，只给出变清楚的条件。',
    usesLlm: false,
    reports: [
      {
        slug: '002916-sz-2026-09-11',
        title: '深南电路 方向与形态报告',
        subject: '深南电路 002916.SZ',
        dataDate: '2026-09-11',
        markdown: `${BASE}/structure-scanner/002916-sz-2026-09-11.md`,
        files: [
          {
            label: 'Markdown',
            path: `${BASE}/structure-scanner/002916-sz-2026-09-11.md`,
            saveAs: '深南电路-002916-方向与形态-2026-09-11.md',
          },
          {
            label: 'JSON 数据',
            path: `${BASE}/structure-scanner/002916-sz-2026-09-11.json`,
            saveAs: '深南电路-002916-方向与形态-2026-09-11.json',
          },
        ],
      },
      {
        slug: '688766-sh-2026-09-11',
        title: '普冉股份 方向与形态报告',
        subject: '普冉股份 688766.SH',
        dataDate: '2026-09-11',
        markdown: `${BASE}/structure-scanner/688766-sh-2026-09-11.md`,
        files: [
          {
            label: 'Markdown',
            path: `${BASE}/structure-scanner/688766-sh-2026-09-11.md`,
            saveAs: '普冉股份-688766-方向与形态-2026-09-11.md',
          },
          {
            label: 'JSON 数据',
            path: `${BASE}/structure-scanner/688766-sh-2026-09-11.json`,
            saveAs: '普冉股份-688766-方向与形态-2026-09-11.json',
          },
        ],
      },
    ],
  },
  {
    slug: 'trading-agents',
    name: 'TradingAgents-Astock',
    displayName: '过往涨跌原因分析',
    question: '为什么涨、为什么跌？多空各有什么理由？',
    summary:
      '七位分析师（市场、舆情、新闻、基本面、政策、游资、解禁）各自出报告，再进行多空辩论。' +
      '技术面把「方向与形态」的结构状态作为硬约束，防止模型编造突破。报告可导出 Markdown 与 PDF。',
    usesLlm: true,
    upstream: {
      name: 'simonlin1212/TradingAgents-astock',
      url: 'https://github.com/simonlin1212/TradingAgents-astock',
      license: 'Apache-2.0',
    },
    reports: [],
    pendingNote: '样例报告整理中。该方法每次运行都需要调用大模型，样例生成后会在这里发布。',
  },
  {
    slug: 'stock-analysis',
    name: 'stock-analysis',
    displayName: '核心归因分析',
    question: '这次异动的证据是什么？哪些是事实、哪些只是解释？',
    summary:
      '公开行情、披露与新闻证据 → 日期与来源边界校验 → 可复算指标 → 时间线、已确认事件、' +
      '相关解释与证伪信号。不调用大模型，强调区分事实、推断与故事。',
    usesLlm: false,
    upstream: {
      name: 'AdvancingTitans/stock-analysis',
      url: 'https://github.com/AdvancingTitans/stock-analysis',
      license: 'MIT',
    },
    reports: [
      {
        slug: '2026-07-09-600519-buffett',
        title: '贵州茅台 个股分析 · 巴菲特视角',
        subject: '贵州茅台 600519',
        dataDate: '2026-07-09',
        markdown: `${BASE}/stock-analysis/2026-07-09-600519-buffett.md`,
        files: [
          {
            label: 'Markdown',
            path: `${BASE}/stock-analysis/2026-07-09-600519-buffett.md`,
            saveAs: '贵州茅台-600519-巴菲特视角-2026-07-09.md',
          },
        ],
      },
      {
        slug: '2026-07-09-market-review-committee',
        title: '市场复盘 · 投委会模式',
        subject: 'A 股市场整体',
        dataDate: '2026-07-09',
        markdown: `${BASE}/stock-analysis/2026-07-09-market-review-committee.md`,
        files: [
          {
            label: 'Markdown',
            path: `${BASE}/stock-analysis/2026-07-09-market-review-committee.md`,
            saveAs: '市场复盘-投委会-2026-07-09.md',
          },
        ],
      },
    ],
  },
];

export function findReport(methodSlug: string, reportSlug: string) {
  const method = STOCK_METHODS.find((m) => m.slug === methodSlug);
  const report = method?.reports.find((r) => r.slug === reportSlug);
  return method && report ? { method, report } : undefined;
}
