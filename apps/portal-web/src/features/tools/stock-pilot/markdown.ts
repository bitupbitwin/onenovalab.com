import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Marked } from 'marked';

/**
 * 报告 Markdown → HTML，只在构建期的服务端执行（页面全部静态预渲染），不进浏览器包体。
 *
 * 报告正文里混有抓取来的新闻标题等外部文本，因此**原始 HTML 一律转义**：
 * 不允许报告里的 <script>、<iframe> 或内联事件处理器被当作标记输出。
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
      // 只放行 http(s) 与站内相对链接；外链新窗口打开且不带 Referer
      const safe = /^(https?:\/\/|\/)/i.test(href) ? href : '#';
      const external = /^https?:\/\//i.test(safe);
      // 链接文字交给解析器渲染，其中的原始 HTML 同样走上面的转义
      const inner = this.parser.parseInline(tokens);
      return `<a href="${escapeHtml(safe)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${inner}</a>`;
    },
  },
});

export function renderMarkdown(source: string): string {
  return marked.parse(source, { async: false });
}

/** 读取 public/ 下的报告文件。构建期 cwd 为 apps/portal-web */
export function readPublicFile(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), 'public', relativePath), 'utf8');
}
