import { Marked, Renderer, type Token, type Tokens } from 'marked';

/**
 * 报告 Markdown → 排版好的 HTML，浏览器与构建期共用（不依赖 node:fs）。
 *
 * 报告正文里混有抓取来的新闻标题等外部文本，因此**原始 HTML 一律转义**：
 * 不允许报告里的 <script>、<iframe> 或内联事件处理器被当作标记输出。
 *
 * 排版规则（配合 globals.css 的 .on-report）：
 *   - 二级标题与 --- 分隔出的每一段渲染成一张卡片；一级标题与其后的说明是报告头；
 *   - 每一项都是「短标签：值」的列表渲染成数据方块（如「当前仪表盘」）；
 *   - 每一项都以「**问题？**」开头的列表渲染成问答卡片（如「最直白的答案」）；
 *   - 表格包一层可横向滚动的容器，手机上不撑破页面。
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 标签不超过 16 个字，且不含标记与句读，才算「标签：值」
const KV = /^([^<>：:，。；\n]{1,16})[：:]\s*([\s\S]+)$/;
// 以加粗的问题开头，问题以问号结尾
const QA = /^<strong>([\s\S]+?[？?])<\/strong>\s*([\s\S]*)$/;

const marked = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, tokens }) {
      // 只放行 http(s) 与站内相对链接（排除 // 协议相对链接）；外链新窗口打开且不带 Referer
      const safe = /^(https?:\/\/|\/(?!\/))/i.test(href) ? href : '#';
      const external = /^https?:\/\//i.test(safe);
      // 链接文字交给解析器渲染，其中的原始 HTML 同样走上面的转义
      const inner = this.parser.parseInline(tokens);
      return `<a href="${escapeHtml(safe)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${inner}</a>`;
    },
    image({ text }) {
      return escapeHtml(text);
    },
    list(token) {
      // 只处理紧凑的无序列表：每一项是一段行内文字
      if (token.ordered || token.items.length === 0) return false;
      const items: string[] = [];
      for (const item of token.items) {
        const only = item.tokens.length === 1 ? item.tokens[0] : undefined;
        if (only?.type !== 'text' || !('tokens' in only) || !only.tokens) return false;
        items.push(this.parser.parseInline(only.tokens).trim());
      }
      const matched = (m: RegExpExecArray | null): m is RegExpExecArray => m !== null;
      const qa = items.map((html) => QA.exec(html));
      if (qa.every(matched)) {
        return (
          '<div class="on-report-qa">' +
          qa.map((m) => `<div><p class="on-report-q">${m[1]}</p><p>${m[2]}</p></div>`).join('') +
          '</div>'
        );
      }
      const kv = items.map((html) => KV.exec(html));
      if (kv.every(matched)) {
        return (
          '<dl class="on-report-tiles">' +
          kv.map((m) => `<div><dt>${(m[1] ?? '').trim()}</dt><dd>${m[2]}</dd></div>`).join('') +
          '</dl>'
        );
      }
      return false;
    },
    table(token: Tokens.Table) {
      // 交还默认渲染，再在外面包一层滚动容器
      const html = Renderer.prototype.table.call(this, token);
      return `<div class="on-report-table">${html}</div>`;
    },
  },
});

/** 把报告切成报告头、卡片和页脚后渲染。 */
export function renderReport(source: string): string {
  const tokens = marked.lexer(source);
  const groups: Token[][] = [[]];
  for (const token of tokens) {
    if (token.type === 'hr') {
      groups.push([]);
      continue;
    }
    if (token.type === 'heading' && token.depth <= 2 && groups.at(-1)!.some((t) => t.type !== 'space')) {
      groups.push([]);
    }
    groups.at(-1)!.push(token);
  }
  const filled = groups.filter((g) => g.some((t) => t.type !== 'space'));
  return filled
    .map((group, index) => {
      const html = marked.parser(Object.assign(group, { links: tokens.links }));
      const first = group.find((t) => t.type !== 'space');
      if (first?.type === 'heading' && first.depth === 1) return `<header class="on-report-head">${html}</header>`;
      if (first?.type === 'heading') return `<section class="on-report-card">${html}</section>`;
      // 没有标题的最后一段通常是免责声明
      if (index === filled.length - 1) return `<footer class="on-report-foot">${html}</footer>`;
      return `<section class="on-report-card">${html}</section>`;
    })
    .join('');
}
