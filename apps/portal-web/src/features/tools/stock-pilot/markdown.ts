import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * 只在构建期的服务端执行（样例报告页全部静态预渲染）。
 * Markdown 到 HTML 的转换见 report-render.ts，浏览器端的私有报告也用它。
 */

/** 读取 public/ 下的报告文件。构建期 cwd 为 apps/portal-web */
export function readPublicFile(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), 'public', relativePath), 'utf8');
}
