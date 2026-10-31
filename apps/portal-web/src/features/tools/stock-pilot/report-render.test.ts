import { describe, expect, it } from 'vitest';
import { renderReport } from './report-render';

describe('renderReport', () => {
  it('escapes raw HTML from scraped text', () => {
    const html = renderReport('## 新闻\n\n<script>alert(1)</script>\n\n- 标题：<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('only allows http(s) and site-relative links and blocks protocol-relative URLs or external images', () => {
    const html = renderReport(
      '## 来源\n\n[a](javascript:alert(1)) [b](https://example.com) [c](//evil.example/phish) [d](/products) ![tracker](https://evil.example/p.png)',
    );
    expect(html).toContain('href="#"');
    expect(html).not.toContain('//evil.example');
    expect(html).toContain('href="/products"');
    expect(html).toContain('href="https://example.com" target="_blank" rel="noreferrer"');
    expect(html).not.toContain('<img');
    expect(html).toContain('tracker');
  });

  it('splits the report into a header, cards and a footer', () => {
    const html = renderReport('# 标题\n\n> 说明\n\n## 一\n\n正文\n\n## 二\n\n正文\n\n---\n免责声明');
    expect(html.match(/<header class="on-report-head">/g)).toHaveLength(1);
    expect(html.match(/<section class="on-report-card">/g)).toHaveLength(2);
    expect(html).toContain('<footer class="on-report-foot"><p>免责声明</p>');
  });

  it('renders label-value lists as tiles and question lists as Q&A cards', () => {
    const html = renderReport(
      '## 仪表盘\n\n- 方向：**方向还吵**（清晰度 21/100）\n- 最新收盘：**396.68**\n\n' +
        '## 答案\n\n- **(a) 当前方向是否还吵？** 是。\n- **(b) 什么时候能清楚？** 看条件。',
    );
    expect(html).toContain('<dl class="on-report-tiles"><div><dt>方向</dt><dd><strong>方向还吵</strong>（清晰度 21/100）</dd></div>');
    expect(html).toContain('<p class="on-report-q">(a) 当前方向是否还吵？</p><p>是。</p>');
  });

  it('keeps ordinary sentences as a normal list', () => {
    const html = renderReport('## 口径\n\n- 所有信号均为逐日回放，只使用信号日及以前数据。\n- 价格默认后复权。');
    expect(html).toContain('<ul>');
    expect(html).not.toContain('on-report-tiles');
  });

  it('wraps tables in a scroll container', () => {
    const html = renderReport('## 表\n\n| a | b |\n| --- | ---: |\n| 1 | 2 |');
    expect(html).toContain('<div class="on-report-table"><table>');
    expect(html).toContain('align="right"');
  });
});
