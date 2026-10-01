import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export const PROVIDERS_FILE = new URL(
  "../../apps/portal-web/src/features/tools/ai-model-hub/providers.ts",
  import.meta.url,
);
export const EXTRA_SOURCES_FILE = new URL("./extra-sources.json", import.meta.url);
const KINDS = new Set(["html", "hf-model", "hf-models", "github-releases", "github-tags", "rss", "json"]);
const HF_RESERVED_PATHS = new Set([
  "api",
  "collections",
  "datasets",
  "spaces",
  "docs",
  "models",
  "organizations",
  "settings",
  "login",
  "join",
]);

// 只解析字符串、数组和对象字面量，不执行 TypeScript，也不加载网站代码。
export function parseProviders(text) {
  const declaration = /export\s+const\s+MODEL_ENTRIES\b[^=]*=\s*/.exec(text);
  if (!declaration) throw new Error("未找到 MODEL_ENTRIES，停止检测以免生成空清单。");
  let position = declaration.index + declaration[0].length;
  function skip() {
    while (position < text.length) {
      const rest = text.slice(position);
      const ignored = /^(?:\s+|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)/.exec(rest);
      if (!ignored) break;
      position += ignored[0].length;
    }
  }
  function expect(character) {
    skip();
    if (text[position++] !== character) throw new Error(`模型数据字面量格式不支持（位置 ${position}）。`);
  }
  function string() {
    skip();
    const quote = text[position++];
    if (quote !== "'" && quote !== '"') throw new Error("模型数据必须使用普通字符串字面量。");
    let result = "";
    while (position < text.length) {
      const character = text[position++];
      if (character === quote) return result;
      if (character !== "\\") {
        result += character;
        continue;
      }
      const escaped = text[position++];
      if (escaped === "u" || escaped === "x") {
        const length = escaped === "u" ? 4 : 2;
        const digits = text.slice(position, position + length);
        if (!new RegExp(`^[0-9a-fA-F]{${length}}$`).test(digits)) throw new Error("字符串转义格式不支持。");
        result += String.fromCharCode(parseInt(digits, 16));
        position += length;
      } else {
        result += { n: "\n", r: "\r", t: "\t" }[escaped] ?? escaped;
      }
    }
    throw new Error("模型数据字符串没有结束。");
  }
  function value() {
    skip();
    if (text[position] === "'" || text[position] === '"') return string();
    const opening = text[position];
    if (opening !== "[" && opening !== "{") throw new Error("模型数据仅支持字符串、数组和对象，禁止执行表达式。");
    position++;
    const closing = opening === "[" ? "]" : "}";
    const result = opening === "[" ? [] : Object.create(null);
    skip();
    while (text[position] !== closing) {
      if (opening === "[") result.push(value());
      else {
        skip();
        const identifier = /^[A-Za-z_$][\w$]*/.exec(text.slice(position));
        const key = identifier ? ((position += identifier[0].length), identifier[0]) : string();
        expect(":");
        result[key] = value();
      }
      skip();
      if (text[position] === closing) break;
      expect(",");
      skip();
    }
    expect(closing);
    return result;
  }
  const entries = value();
  if (!Array.isArray(entries) || !entries.length) throw new Error("模型厂商清单为空。");
  const names = new Set();
  for (const entry of entries) {
    if (
      typeof entry.provider !== "string" ||
      !entry.provider ||
      names.has(entry.provider) ||
      typeof entry.officialUrl !== "string" ||
      !Array.isArray(entry.sources) ||
      !Array.isArray(entry.pricingSources)
    ) {
      throw new Error("模型厂商字段缺失或厂商名重复，请检查解析器与数据格式。");
    }
    names.add(entry.provider);
  }
  return entries;
}

export function canonicalUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("检测来源必须是无凭据的 HTTPS 地址。");
  url.hash = "";
  return url.href;
}

export function compileIdPattern(source) {
  if (source.idPattern === undefined && source.flags === undefined) return null;
  if (
    source.kind !== "hf-models" ||
    typeof source.idPattern !== "string" ||
    !source.idPattern ||
    (source.flags !== undefined && typeof source.flags !== "string")
  ) {
    throw new Error("idPattern 和 flags 只能用于 hf-models，且必须是有效的正则字符串。");
  }
  try {
    const pattern = new RegExp(source.idPattern, source.flags ?? "");
    if (pattern.global || pattern.sticky) throw new Error("不支持有状态的正则");
    return pattern;
  } catch {
    throw new Error("idPattern 或 flags 无效；忽略大小写请写 flags: i，不支持 (?i)、g 或 y。");
  }
}

export function convertHuggingFaceSource(source) {
  const url = new URL(canonicalUrl(source.url));
  let converted = { ...source, url: url.href };
  if (source.kind === "html" && ["huggingface.co", "www.huggingface.co"].includes(url.hostname)) {
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length >= 1 && !HF_RESERVED_PATHS.has(parts[0]) && parts.every((part) => /^[\w.-]+$/.test(part))) {
      if (parts.length === 2)
        converted = { ...source, kind: "hf-model", url: `https://huggingface.co/api/models/${parts.join("/")}` };
      else if (parts.length === 1) {
        const query = new URLSearchParams({ author: parts[0], sort: "createdAt", direction: "-1", limit: "5" });
        converted = { ...source, kind: "hf-models", url: `https://huggingface.co/api/models?${query}` };
      }
    }
  }
  compileIdPattern(converted);
  if (converted.kind === "hf-models") {
    const api = new URL(converted.url);
    if (api.hostname === "huggingface.co" && api.pathname === "/api/models") {
      api.searchParams.set("limit", converted.idPattern ? "30" : "5");
      converted.url = api.href;
    }
  }
  return converted;
}

export function buildWatchlist(entries, extra = { version: 1, sources: [], excludeUrls: [] }) {
  if (extra.version !== 1 || !Array.isArray(extra.sources) || !Array.isArray(extra.excludeUrls)) {
    throw new Error("补充来源清单格式错误，应包含 version: 1、sources 和 excludeUrls。");
  }
  const excluded = new Set(extra.excludeUrls.map(canonicalUrl));
  const providers = new Set(entries.map((entry) => entry.provider));
  const byUrl = new Map();
  function add(source, override = false) {
    if (
      !providers.has(source.provider) ||
      !KINDS.has(source.kind) ||
      typeof source.label !== "string" ||
      !source.label
    ) {
      throw new Error("来源的厂商、类型或中文标签无效。");
    }
    if (
      source.kind === "json" &&
      (!Array.isArray(source.fields) ||
        !source.fields.length ||
        source.fields.some((field) => typeof field !== "string" || !/^[\w.]+$/.test(field)))
    ) {
      throw new Error("通用 JSON 来源必须配置 fields 字段路径。");
    }
    const originalUrl = canonicalUrl(source.url);
    source = convertHuggingFaceSource(source);
    const url = source.url;
    // 原网页与转换后的 API 地址均可排除；不会把集合、数据集或 Space 当成模型。
    if (excluded.has(originalUrl) || excluded.has(url)) return;
    const existing = byUrl.get(url);
    const { provider, ...rest } = source;
    byUrl.set(url, {
      ...(existing ?? rest),
      ...(override ? rest : {}),
      url,
      providers: [...new Set([...(existing?.providers ?? []), provider])].sort(),
    });
  }
  for (const entry of entries) {
    for (const [field, label] of [
      ["sources", "官方模型与发布来源"],
      ["pricingSources", "官方价格来源"],
    ]) {
      for (const source of entry[field]) add({ provider: entry.provider, url: source.url, label, kind: "html" });
    }
  }
  // 补充配置可覆盖同一 URL 的解析方式；结构化信号排在网页之前抓取和报告。
  for (const source of extra.sources) add(source, true);
  const sources = [...byUrl.values()].sort(
    (a, b) => Number(a.kind === "html") - Number(b.kind === "html") || a.url.localeCompare(b.url),
  );
  if (!sources.length) throw new Error("检测来源清单为空。");
  return sources;
}

export async function loadWatchlist() {
  const [text, extra] = await Promise.all([readFile(PROVIDERS_FILE, "utf8"), readFile(EXTRA_SOURCES_FILE, "utf8")]);
  return buildWatchlist(parseProviders(text), JSON.parse(extra));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  loadWatchlist()
    .then((sources) => console.log(JSON.stringify(sources, null, 2)))
    .catch((error) => {
      console.error(`生成检测清单失败：${error.message}`);
      process.exitCode = 1;
    });
}
