// PDF routines adapted from OmniTools v0.7.0 merge-pdf/service.ts and split-pdf/service.ts.
// Copyright (c) 2024 Ibrahima Gaye Coulibaly. MIT; see /open-source/omni-tools/LICENSE.txt.
import { PDFDocument } from "pdf-lib";

export function parsePageRanges(value: string, total: number): number[] {
  if (!Number.isInteger(total) || total < 1) throw new Error("PDF 没有可读取的页面。");
  if (!value.trim()) return Array.from({ length: total }, (_, i) => i);
  const result: number[] = [],
    seen = new Set<number>();
  for (const part of value.split(/[，,]/)) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error("页码请使用 1,3-5 的格式。");
    const start = Number(match[1]),
      end = Number(match[2] || match[1]);
    if (start < 1 || end < start || end > total)
      throw new Error("页码必须在 1 到 " + total + " 之间，且范围从小到大。");
    for (let p = start; p <= end; p++)
      if (!seen.has(p)) {
        seen.add(p);
        result.push(p - 1);
      }
  }
  return result;
}
export async function mergePdf(files: File[]) {
  if (files.length < 2) throw new Error("请至少选择两份 PDF。");
  const result = await PDFDocument.create();
  for (const file of files) {
    const source = await PDFDocument.load(await file.arrayBuffer());
    const pages = await result.copyPages(source, source.getPageIndices());
    pages.forEach((p) => result.addPage(p));
  }
  return new Uint8Array(await result.save());
}
export async function extractPdf(file: File, range: string) {
  const source = await PDFDocument.load(await file.arrayBuffer()),
    result = await PDFDocument.create();
  const pages = await result.copyPages(source, parsePageRanges(range, source.getPageCount()));
  pages.forEach((p) => result.addPage(p));
  return new Uint8Array(await result.save());
}
export async function imagesToPdf(files: File[]) {
  const result = await PDFDocument.create();
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    const image = file.type === "image/png" ? await result.embedPng(bytes) : await result.embedJpg(bytes);
    const scale = Math.min(1, 595 / image.width, 842 / image.height),
      width = image.width * scale,
      height = image.height * scale;
    const page = result.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
  }
  return new Uint8Array(await result.save());
}
// OmniTools CSV parsing adapted to preserve quoted newlines and reject unclosed quotes.
export function csvToRows(text: string): string[][] {
  const rows: string[][] = [],
    row: string[] = [];
  let value = "",
    quoted = false;
  const content = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (c === '"') {
      if (quoted && content[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && content[i + 1] === "\n") i++;
      row.push(value);
      if (row.some((v) => v !== "")) rows.push([...row]);
      row.length = 0;
      value = "";
    } else value += c;
  }
  if (quoted) throw new Error("CSV 有未闭合的引号。");
  row.push(value);
  if (row.some((v) => v !== "")) rows.push([...row]);
  return rows;
}
export function csvToJson(text: string) {
  const [headers, ...rows] = csvToRows(text);
  if (!headers?.length || headers.some((h) => !h.trim()) || new Set(headers).size !== headers.length)
    throw new Error("CSV 表头不能为空或重复。");
  if (rows.some((r) => r.length !== headers.length)) throw new Error("CSV 每行的列数应与表头一致。");
  return JSON.stringify(
    rows.map((row) => Object.fromEntries(headers.map((key, i) => [key, row[i]]))),
    null,
    2,
  );
}
export function jsonToCsv(text: string) {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data) || !data.length || data.some((v) => v === null || typeof v !== "object" || Array.isArray(v)))
    throw new Error("请输入非空的 JSON 对象数组。");
  const headers = [...new Set(data.flatMap((row) => Object.keys(row)))];
  const quote = (value: unknown) => {
    let raw =
      value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
    if (/^\s*[=+@-]|^[\t\r]/.test(raw)) raw = "'" + raw;
    return '"' + raw.replaceAll('"', '""') + '"';
  };
  return (
    "\uFEFF" +
    [
      headers.map(quote).join(","),
      ...data.map((row) => headers.map((h) => quote(Object.hasOwn(row, h) ? row[h] : undefined)).join(",")),
    ].join("\r\n")
  );
}
