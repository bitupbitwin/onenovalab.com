import { Marked } from 'marked';

/**
 * 人生记录文章 Markdown → HTML（构建期服务端执行）。
 *
 * 正文由站长手写，但仍按不可信文本处理，与股票报告同一套底线：
 *   - 原始 HTML 一律转义，<script>、<iframe>、内联事件处理器都不会被当作标记输出；
 *   - 链接只放行 http(s) 与站内相对路径，外链新窗口打开且不带 Referer。
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const marked = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, tokens }) {
      const safe = /^(https?:\/\/|\/(?!\/))/i.test(href) ? href : '#';
      const external = /^https?:\/\//i.test(safe);
      const inner = this.parser.parseInline(tokens);
      return `<a href="${escapeHtml(safe)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${inner}</a>`;
    },
    image({ text }) {
      // 文章暂不放图片（隐私原则：不放孩子照片）；有需要时另行设计，先按替代文字输出
      return escapeHtml(text);
    },
  },
});

export function renderArticle(markdown: string): string {
  return marked.parse(markdown, { async: false });
}
