import { createHash, randomUUID } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadWatchlist, compileIdPattern } from "./watchlist.mjs";

const USER_AGENT = "OneNovaLab-ModelHubWatch/1.0 (+https://github.com/bitupbitwin/onenovalab.com)";
export const ACCEPT_LANGUAGE = "en-US,en;q=0.9";
/** 连续不稳定达到此次数时，即使没有「有变化」也要发报告请人工核对 */
export const UNSTABLE_REPORT_THRESHOLD = 2;
/** 每个来源最多记住几个曾确认的历史版本（A/B 测试） */
export const MAX_VARIANTS = 8;
const STATE_LABEL = "model-hub-watch-state";
const REPORT_LABEL = "model-hub-watch";
const STATE_MARKER = "<!-- model-hub-watch-state:v1 -->";
const BODY_LIMIT = 60_000; // 留出余量，避免触及 Issue 正文上限。
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const DEFAULT_STATE_FILE = join(tmpdir(), `onenovalab-model-watch-${hashText(ROOT).slice(0, 12)}.json`);

export function hashText(text) {
  return createHash("sha256").update(text).digest("hex");
}

function decodeEntities(text) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    if (!entity.startsWith("#")) return named[entity.toLowerCase()];
    const number = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
  });
}

export function normalizeHtml(html) {
  return (
    decodeEntities(
      html
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<(script|style|nav|footer|noscript|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
        .replace(/<[^>]*>/g, " "),
    )
      // 仅清除含时分秒的机器时间、明确命名的动态标识；保留发布日期、价格、型号与普通数字。
      .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\b/g, " ")
      .replace(
        /\b(?:csrf(?:[_-]?token)?|nonce|request[_-]?id|session[_-]?id|timestamp)\s*[:=]\s*["']?[\w./+:-]+["']?/gi,
        " ",
      )
      .replace(/\b[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\b/gi, " ")
      // 纯数字是价格/数量，不作为随机串；保留带明确型号标记的可读模型名。
      .replace(/(?<![\w+/-])[\da-f]{24,}(?![\w+/-])/gi, (token) => (/[a-f]/i.test(token) ? " " : token))
      .replace(/(?<![\w+/-])[\w+/-]{32,}={0,2}(?![\w+/-])/g, (token) => {
        const modelName =
          /^(?:qwen|deepseek|glm|kimi|gemma|llama|nemotron|cosmos|minimax|mimo|gpt|claude|model)(?:\d|[-_])/i.test(
            token,
          ) || /(?:^|[-_])(?:\d+[bmk]|instruct|chat|thinking|coder|preview|experimental)(?:[-_]|$)/i.test(token);
        return /[A-Za-z]/.test(token) && /\d/.test(token) && !modelName ? " " : token;
      })
      .replace(/[\u200b-\u200d\ufeff]/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

function field(value, name, required = false) {
  if (value == null && !required) return "";
  if (typeof value !== "string" || (required && !value.trim())) throw new Error(`结构化来源缺少有效的 ${name} 字段。`);
  return value.trim().slice(0, 1_000);
}

function rssItems(text) {
  if (!/<(?:rss|feed)\b/i.test(text)) throw new Error("来源没有返回有效的 RSS 或 Atom 订阅。");
  function tag(block, name) {
    const raw = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}\\s*>`, "i").exec(block)?.[1] ?? "";
    return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  }
  return [...text.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].slice(0, 10).map((match) => {
    const block = match[2];
    const link = tag(block, "link") || /<link\b[^>]*\bhref=["']([^"']+)["']/i.exec(block)?.[1] || "";
    const id = decodeEntities(tag(block, "guid") || tag(block, "id") || link || tag(block, "title"));
    return {
      id: field(id, "订阅条目标识", true),
      title: normalizeHtml(tag(block, "title")).slice(0, 240),
      createdAt: field(tag(block, "pubDate") || tag(block, "published") || tag(block, "updated"), "发布时间"),
      text: normalizeHtml(tag(block, "description") || tag(block, "summary") || tag(block, "content")).slice(0, 1_000),
    };
  });
}

export function snapshotSource(source, body) {
  // 规则版本/过滤配置变化时先重建基线，避免把配置修订报告成模型变化。
  const policy = hashText(
    stableJson({ version: 2, kind: source.kind, idPattern: source.idPattern ?? null, flags: source.flags ?? "" }),
  );
  if (source.kind === "html") {
    const text = normalizeHtml(body);
    if (text.length < 40) throw new Error("页面正文过短或仅包含脚本，无法建立可靠基线。");
    if (
      /^(?:.{0,200})(?:just a moment|checking your browser|verify (?:you are|that you are) human|access denied)/i.test(
        text,
      )
    ) {
      throw new Error("页面返回人机验证或访问拦截，不能作为模型变化。");
    }
    return { kind: "html", policy, hash: hashText(text), text: text.slice(0, 300) };
  }
  let items;
  if (source.kind === "rss") items = rssItems(body);
  else {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new Error("来源没有返回有效的 JSON。");
    }
    if (source.kind === "hf-model") {
      if (!data || Array.isArray(data) || typeof data !== "object") throw new Error("单模型 API 必须返回对象。");
      items = [
        {
          id: field(data.id, "模型 id", true),
          sha: field(data.sha, "模型提交 SHA", true),
          lastModified: field(data.lastModified, "最后修改时间", true),
        },
      ];
    } else {
      if (!Array.isArray(data)) throw new Error("结构化来源必须返回列表，错误对象不能建立基线。");
      if (source.kind === "hf-models") {
        const pattern = compileIdPattern(source);
        data = data.slice(0, source.idPattern ? 30 : 5);
        for (const item of data) field(item?.id, "模型 id", true);
        data = data.filter((item) => !pattern || pattern.test(item.id)).slice(0, 5);
      }
      items = data.slice(0, 10).map((item) => {
        if (!item || typeof item !== "object") throw new Error("结构化来源条目格式无效。");
        if (source.kind === "hf-models")
          return { id: field(item.id, "模型 id", true), createdAt: field(item.createdAt, "创建时间", true) };
        if (source.kind === "github-releases")
          return {
            id: field(item.tag_name, "发布标签", true),
            createdAt: field(item.published_at ?? item.created_at, "发布时间"),
            title: field(item.name, "发布标题"),
            text: normalizeHtml(item.body ?? "").slice(0, 1_000),
          };
        if (source.kind === "github-tags")
          return { id: field(item.name, "版本标签", true), sha: field(item.commit?.sha, "提交哈希", true) };
        if (source.kind === "json") {
          const selected = {};
          for (const key of source.fields) {
            const value = key.split(".").reduce((part, name) => part?.[name], item);
            if (!["string", "number", "boolean"].includes(typeof value))
              throw new Error(`JSON 关键字段 ${key} 缺失或格式不支持。`);
            selected[key] = typeof value === "string" ? value.slice(0, 1_000) : value;
          }
          return selected;
        }
        throw new Error("不支持此结构化来源类型。");
      });
    }
  }
  items.sort((a, b) => stableJson(a).localeCompare(stableJson(b)));
  return { kind: source.kind, policy, hash: hashText(stableJson(items)), items };
}

function errorDescription(error) {
  if (error.name === "TimeoutError" || error.name === "AbortError") return "超时（20 秒上限）";
  if (error.cause?.code || error.code) return `网络连接失败（${error.cause?.code ?? error.code}）`;
  if (error instanceof TypeError) return "网络连接失败";
  return String(error.message ?? "未知抓取错误")
    .replace(/[\r\n]/g, " ")
    .slice(0, 200);
}

async function timedRequest(fetchImpl, url, options, timeoutMs, parse) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new DOMException("请求超时", "TimeoutError"));
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      (async () => {
        const response = await fetchImpl(url, { ...options, signal: controller.signal });
        return parse(response);
      })(),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSource(
  source,
  { fetchImpl = globalThis.fetch, timeoutMs = 20_000, retries = 1, githubToken } = {},
) {
  // 仓库令牌只用于 GitHub 官方仓库 API，绝不发给网页或 Hugging Face。
  const url = new URL(source.url);
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: source.kind === "html" ? "text/html,text/plain;q=0.9" : "application/json,application/xml,text/xml;q=0.9",
  };
  // 不声明语言时 ai.google.dev 等会随机返回德语、葡萄牙语等版本（实测 6 次抓到 5 个版本），
  // 被误判为内容变化；固定英文后 6 次完全一致。
  if (url.origin !== "https://api.github.com") headers["Accept-Language"] = ACCEPT_LANGUAGE;
  if (githubToken && url.origin === "https://api.github.com" && url.pathname.startsWith("/repos/"))
    headers.Authorization = `Bearer ${githubToken}`;
  let lastError;
  for (let attempt = 0; attempt <= Math.min(1, Math.max(0, retries)); attempt++) {
    try {
      return await timedRequest(fetchImpl, source.url, { headers }, timeoutMs, async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body = await response.text();
        if (Buffer.byteLength(body) > 5 * 1024 * 1024) throw new Error("响应超过 5 MiB，需换用较小的官方信号。");
        return snapshotSource(source, body);
      });
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(errorDescription(lastError));
}

export function summarizeDifference(previous, current) {
  if (current.items) {
    const beforeIds = new Set((previous.items ?? []).map((item) => item.id).filter(Boolean));
    const added = current.items.map((item) => item.id).filter((id) => id && !beforeIds.has(id));
    const afterIds = new Set(current.items.map((item) => item.id).filter(Boolean));
    const removed = [...beforeIds].filter((id) => !afterIds.has(id));
    const parts = [];
    if (added.length) parts.push(`新出现的条目：${added.join("、")}`);
    if (removed.length) parts.push(`移出最新列表的条目（不代表模型被删除）：${removed.join("、")}`);
    if (!parts.length) parts.push("已有条目的关键字段或发布内容有变化，请核对官方来源。");
    return parts.join("；").slice(0, 300);
  }
  const before = previous.text ?? "";
  const after = current.text ?? "";
  let prefix = 0;
  while (prefix < Math.min(before.length, after.length) && before[prefix] === after[prefix]) prefix++;
  if (prefix < Math.min(before.length, after.length))
    return `正文前部新增或替换文本：${after.slice(prefix, prefix + 300)}`;
  return `正文哈希有变化，完整差异需人工核对；当前正文节选：${after.slice(0, 300)}`;
}

export function validateState(state) {
  if (
    !state ||
    state.version !== 1 ||
    !state.sources ||
    Array.isArray(state.sources) ||
    typeof state.sources !== "object"
  ) {
    throw new Error("状态格式无效，请人工检查，禁止静默重建基线。");
  }
  for (const snapshot of Object.values(state.sources)) {
    if (
      !snapshot ||
      !/^[0-9a-f]{64}$/.test(snapshot.hash) ||
      typeof snapshot.kind !== "string" ||
      (snapshot.text !== undefined && typeof snapshot.text !== "string") ||
      (snapshot.variants !== undefined &&
        (!Array.isArray(snapshot.variants) ||
          snapshot.variants.length > MAX_VARIANTS ||
          snapshot.variants.some((hash) => !/^[0-9a-f]{64}$/.test(hash)))) ||
      // 旧状态没有此字段，视为 0，向后兼容
      (snapshot.unstableCount !== undefined &&
        (!Number.isInteger(snapshot.unstableCount) || snapshot.unstableCount < 0)) ||
      (snapshot.items !== undefined &&
        (!Array.isArray(snapshot.items) || snapshot.items.some((item) => !item || typeof item !== "object")))
    ) {
      throw new Error("状态中的来源哈希或关键字段无效。");
    }
  }
  return state;
}

export async function scanSources(sources, previous = null, options = {}) {
  if (!sources.length) throw new Error("没有检测来源。");
  if (previous) validateState(previous);
  const now = (options.now ?? new Date()).toISOString();
  const state = { version: 1, updatedAt: now, sources: {} };
  const results = new Array(sources.length);
  // 全部站点超时的最坏耗时超过工作流的 15 分钟，留出 3 分钟保存报告和状态。
  const clock = options.clock ?? Date.now;
  const sleep = options.sleepImpl ?? ((milliseconds) => new Promise((done) => setTimeout(done, milliseconds)));
  const confirmDelayMs = options.confirmDelayMs ?? 30_000;
  const deadline = clock() + (options.budgetMs ?? 12 * 60 * 1_000);
  async function fetchWithinBudget(source) {
    const remaining = deadline - clock();
    if (remaining <= 0) throw new Error("本次抓取时间预算耗尽，来源尚未抓取，请下次重试。");
    const snapshot = await fetchSource(source, {
      ...options,
      timeoutMs: Math.min(options.timeoutMs ?? 20_000, Math.max(1, Math.floor(remaining / 2))),
    });
    if (clock() > deadline) throw new Error("本次抓取时间预算耗尽，响应未能在预算内完成，已保留原基线。");
    return snapshot;
  }
  let cursor = 0;
  async function worker() {
    while (cursor < sources.length) {
      const index = cursor++;
      const source = sources[index];
      const old = previous?.sources[source.url];
      try {
        const snapshot = await fetchWithinBudget(source);
        // 新增来源、首次成功和解析类型调整均先建立基线，不能制造模型变化。
        const baseline = !old || old.kind !== snapshot.kind || old.policy !== snapshot.policy;
        // A/B 测试页面会在几个版本间切换（实测 claude.com/pricing 2 分钟内 3 个版本），
        // 曾确认过的版本都算无变化；基线回到其中任一版本时，沿用原基线与版本记忆。
        const knownVariants = baseline ? [] : (old.variants ?? []);
        if (!baseline && old.hash !== snapshot.hash && knownVariants.includes(snapshot.hash)) {
          const kept = { ...old };
          delete kept.unstableCount;
          state.sources[source.url] = kept;
          results[index] = { ...source, status: "unchanged", baseline: false, summary: "", knownVariant: true };
          continue;
        }
        if (!baseline && old.hash !== snapshot.hash) {
          if (deadline - clock() <= confirmDelayMs)
            throw new Error("时间预算不足，变化无法完成二次确认，已保留原基线。");
          await sleep(confirmDelayMs);
          const confirmed = await fetchWithinBudget(source);
          if (snapshot.hash !== confirmed.hash) {
            // 保留原基线，但累计连续不稳定次数：持续不稳定的页面也可能藏着真实变化，不能永远沉默
            const unstableCount = (old.unstableCount ?? 0) + 1;
            state.sources[source.url] = { ...old, unstableCount };
            results[index] = {
              ...source,
              status: "unstable",
              unstableCount,
              error: `间隔 30 秒的两次内容不一致，已保留原基线（连续 ${unstableCount} 次）。`,
            };
            continue;
          }
        }
        // 新快照不带 unstableCount：内容稳定（无变化或确认有变化）即清零。
        // 确认有变化时把旧基线记入版本记忆，A/B 页面每个版本最多误报一次；
        // 不稳定阶段见到的版本不记忆，避免灰度上线中途见过的新版本在完全上线后被漏报。
        const variants = baseline
          ? []
          : old.hash === snapshot.hash
            ? knownVariants
            : [...new Set([...knownVariants, old.hash])].filter((hash) => hash !== snapshot.hash).slice(-MAX_VARIANTS);
        state.sources[source.url] = variants.length ? { ...snapshot, variants } : snapshot;
        results[index] = {
          ...source,
          status: baseline || old.hash === snapshot.hash ? "unchanged" : "changed",
          baseline,
          summary:
            baseline || old.hash === snapshot.hash
              ? ""
              : `${knownVariants.length ? "该页面曾出现多个版本，可能是 A/B 测试；" : ""}${summarizeDifference(old, snapshot)}`,
        };
      } catch (error) {
        if (old) state.sources[source.url] = old;
        results[index] = { ...source, status: "failed", error: error.message };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, sources.length) }, worker));
  const changed = results.filter((result) => result.status === "changed");
  const failed = results.filter((result) => result.status === "failed");
  const unstable = results.filter((result) => result.status === "unstable");
  const persistentUnstable = unstable.filter((result) => result.unstableCount >= UNSTABLE_REPORT_THRESHOLD);
  return {
    state,
    results,
    changed,
    failed,
    unstable,
    persistentUnstable,
    total: sources.length,
    unchanged: results.filter((result) => result.status === "unchanged").length,
    baselines: results.filter((result) => result.baseline).length,
    exitCode: failed.length > sources.length / 2 ? 1 : 0,
  };
}

export function shanghaiDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function safeJson(value) {
  return JSON.stringify(value).replace(/[<>&@]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
}
function markdown(value) {
  return String(value)
    .replace(/\s+/g, " ")
    .replace(/@/g, "＠")
    .replace(/[\\`*_{}[\]<>#!|]/g, "\\$&");
}
function link(url) {
  return `[官方来源](<${url.replace(/[<>\s]/g, (char) => encodeURIComponent(char))}>)`;
}

export function encodeStateBody(state) {
  validateState(state);
  const copy = structuredClone(state);
  const render = () =>
    `${STATE_MARKER}\nAI 模型中心检测状态，由脚本维护。请勿修改 JSON；关闭此 Issue 后脚本会重新打开。\n\n\`\`\`json\n${safeJson(copy)}\n\`\`\`\n`;
  for (const length of [300, 160, 80, 0]) {
    for (const snapshot of Object.values(copy.sources)) {
      if (snapshot.text !== undefined) snapshot.text = snapshot.text.slice(0, length);
      if (snapshot.items)
        snapshot.items = snapshot.items.map((item) => ({
          ...item,
          ...(item.text !== undefined ? { text: item.text.slice(0, length) } : {}),
        }));
    }
    const body = render();
    if (body.length <= BODY_LIMIT) return body;
  }
  throw new Error("状态超过 Issue 正文容量；请缩减清单或改用分片状态，原状态未更新。");
}

export function decodeStateBody(body) {
  if (!body?.includes(STATE_MARKER)) throw new Error("状态 Issue 标记缺失，禁止覆盖。");
  const json = /```json\s*\n([\s\S]*?)\n```/.exec(body)?.[1];
  if (!json) throw new Error("状态 Issue 的 JSON 代码块缺失。");
  return validateState(JSON.parse(json));
}

export function generateReport(scan, date, previousBody = "") {
  const marker = `<!-- model-hub-watch:${date} -->`;
  let previousChanges = [];
  if (previousBody.includes(marker)) {
    const json = /<!-- model-hub-watch-data:([\s\S]*?) -->/.exec(previousBody)?.[1];
    if (!json) throw new Error("同日报告的累计记录缺失，禁止覆盖。");
    const saved = JSON.parse(json);
    if (!Array.isArray(saved)) throw new Error("同日报告的累计记录格式无效。");
    previousChanges = saved;
  }
  const byUrl = new Map(previousChanges.map((item) => [item.url, item]));
  for (const source of scan.changed) {
    const previous = byUrl.get(source.url);
    byUrl.set(source.url, {
      url: source.url,
      providers: source.providers,
      kind: source.kind,
      summary: previous?.summary?.includes(source.summary)
        ? previous.summary
        : [source.summary, previous?.summary].filter(Boolean).join("；").slice(0, 600),
    });
  }
  const changes = [...byUrl.values()].sort(
    (a, b) => Number(a.kind === "html") - Number(b.kind === "html") || a.url.localeCompare(b.url),
  );
  const providers = [...new Set(changes.flatMap((source) => source.providers))].sort();
  const persistent = scan.persistentUnstable ?? [];
  const title = providers.length
    ? `AI 模型中心：${providers.length} 家厂商官方页面有变化${persistent.length ? `，另有 ${persistent.length} 个来源需人工核对` : ""}（${date}）`
    : `AI 模型中心：${persistent.length} 个官方来源持续不稳定，需人工核对（${date}）`;
  function render() {
    const lines = [
      marker,
      providers.length
        ? "检测发现官方来源内容变化，尚未确认模型或价格更新。请按官方页面核实后再改数据。"
        : "没有确认的变化，但有来源连续多次内容不稳定，可能藏着真实更新，请人工打开核对。",
      "",
      `北京时间：${date}；本次检测 ${scan.total} 个来源，有变化 ${scan.changed.length} 个、抓取失败 ${scan.failed.length} 个、页面不稳定 ${(scan.unstable ?? []).length} 个、无变化 ${scan.unchanged} 个（含新基线 ${scan.baselines} 个）。`,
      "",
      "以下按厂商累计当天变化；同一天重复运行更新此 Issue，结构化信号优先。",
      "",
    ];
    for (const provider of providers) {
      lines.push(`## ${markdown(provider)}`, "");
      for (const source of changes.filter((item) => item.providers.includes(provider))) {
        lines.push(
          `- ${source.kind === "html" ? "网页正文" : "结构化信号"}：${link(source.url)}`,
          `  - ${markdown(source.summary || "内容哈希有变化，请核对官方来源。")}`,
        );
      }
      lines.push("");
    }
    if (persistent.length) {
      lines.push("## 持续不稳定，需人工核对", "");
      for (const source of persistent)
        lines.push(
          `- ${markdown(source.providers.join("、"))}：${link(source.url)}；连续 ${source.unstableCount} 次两次抓取不一致，原基线未前移`,
        );
      lines.push("");
    }
    lines.push("## 本次抓取失败", "");
    if (!scan.failed.length) lines.push("无。");
    for (const source of scan.failed)
      lines.push(`- ${markdown(source.providers.join("、"))}：${link(source.url)}；${markdown(source.error)}`);
    lines.push("", "## 本次页面不稳定", "");
    if (!(scan.unstable ?? []).length) lines.push("无。");
    for (const source of scan.unstable ?? [])
      lines.push(`- ${markdown(source.providers.join("、"))}：${link(source.url)}；${markdown(source.error)}`);
    lines.push(
      "",
      "失败及页面不稳定的来源不计为变化，并保留最近一次成功状态；移出最新模型列表不代表模型已删除。",
      "",
      `<!-- model-hub-watch-data:${safeJson(changes)} -->`,
    );
    return lines.join("\n");
  }
  for (const length of [600, 300, 120, 0]) {
    for (const item of changes) item.summary = item.summary.slice(0, length);
    const body = render();
    if (body.length <= BODY_LIMIT) return { title, body };
  }
  throw new Error("变化报告超过 Issue 正文容量；请人工拆分，状态不会前移。");
}

export function createGithubStore({
  repository,
  token,
  fetchImpl = globalThis.fetch,
  apiUrl = "https://api.github.com",
}) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository ?? "") || !token)
    throw new Error("正式运行需要 GITHUB_REPOSITORY 和 GITHUB_TOKEN；本地请使用 --dry-run。");
  const base = `${apiUrl.replace(/\/$/, "")}/repos/${repository}`;
  async function request(path, method = "GET", payload, allow404 = false) {
    return timedRequest(
      fetchImpl,
      `${base}${path}`,
      {
        method,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      },
      20_000,
      async (response) => {
        if (allow404 && response.status === 404) return null;
        if (!response.ok)
          throw new Error(`GitHub 状态或报告请求失败（HTTP ${response.status}），请检查 Issues 权限与容量。`);
        return response.json();
      },
    );
  }
  async function issues(label) {
    const found = [];
    for (let page = 1; ; page++) {
      const batch = await request(
        `/issues?state=all&labels=${encodeURIComponent(label)}&per_page=100&sort=created&direction=asc&page=${page}`,
      );
      if (!Array.isArray(batch)) throw new Error("GitHub Issue 列表格式无效。");
      found.push(...batch.filter((issue) => !issue.pull_request));
      if (batch.length < 100) return found;
    }
  }
  async function ensureLabel(name, description, color) {
    if (await request(`/labels/${name}`, "GET", undefined, true)) return;
    try {
      await request("/labels", "POST", { name, description, color });
    } catch (error) {
      if (!(await request(`/labels/${name}`, "GET", undefined, true))) throw error;
    }
  }
  let stateIssue;
  return {
    async readState() {
      const found = await issues(STATE_LABEL);
      if (found.length > 1) throw new Error("检测到多个状态 Issue，请人工保留一个，禁止任意选择。");
      stateIssue = found[0];
      return stateIssue ? decodeStateBody(stateIssue.body) : null;
    },
    async publishReport(scan, date) {
      const found = (await issues(REPORT_LABEL)).filter((issue) =>
        issue.body?.includes(`<!-- model-hub-watch:${date} -->`),
      );
      if (found.length > 1) throw new Error("检测到多个同日报告，请人工处理，禁止重复创建。");
      const previous = found[0];
      const report = generateReport(scan, date, previous?.body);
      await ensureLabel(REPORT_LABEL, "AI 模型中心官方来源变化报告", "1d76db");
      return previous
        ? request(`/issues/${previous.number}`, "PATCH", { ...report, state: "open" })
        : request("/issues", "POST", { ...report, labels: [REPORT_LABEL] });
    },
    async writeState(state) {
      const body = encodeStateBody(state);
      await ensureLabel(STATE_LABEL, "AI 模型中心检测基线，请勿手工编辑", "ededed");
      const payload = { title: "AI 模型中心：官方来源检测状态（脚本维护）", body };
      stateIssue = stateIssue
        ? await request(`/issues/${stateIssue.number}`, "PATCH", { ...payload, state: "open" })
        : await request("/issues", "POST", { ...payload, labels: [STATE_LABEL] });
    },
  };
}

export async function persistScan(store, scan, date) {
  // 先校验容量、发布报告，再前移基线；报告失败时下次仍能发现相同变化。
  encodeStateBody(scan.state);
  if (scan.changed.length || (scan.persistentUnstable ?? []).length) await store.publishReport(scan, date);
  await store.writeState(scan.state);
}

export async function main(argv = process.argv.slice(2), dependencies = {}) {
  let dryRun = false;
  let stateFile = DEFAULT_STATE_FILE;
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === "--dry-run") dryRun = true;
    else if (argv[index] === "--state-file" && argv[index + 1]) stateFile = resolve(argv[++index]);
    else throw new Error("参数无效；支持 --dry-run 和 --state-file <仓库外的临时文件>。");
  }
  if (!dryRun && argv.includes("--state-file")) throw new Error("--state-file 仅能与 --dry-run 一起使用。");
  const log = dependencies.log ?? console.log;
  const sources = dependencies.sources ?? (await loadWatchlist());
  const now = dependencies.now ?? new Date();
  let store;
  if (dryRun) {
    // 状态仅放临时目录；也防止误把 --state-file 指向仓库内。
    const inside = relative(ROOT, stateFile);
    const insideTemp = relative(tmpdir(), stateFile);
    if (
      (!inside.startsWith(`..${sep}`) && !isAbsolute(inside)) ||
      insideTemp.startsWith(`..${sep}`) ||
      isAbsolute(insideTemp)
    )
      throw new Error("dry-run 状态必须位于系统临时目录，不能写入仓库。");
    log(`本地演练：不读写 GitHub Issue；状态文件：${stateFile}`);
    store = {
      async readState() {
        try {
          return validateState(JSON.parse(await readFile(stateFile, "utf8")));
        } catch (error) {
          if (error.code === "ENOENT") return null;
          throw error;
        }
      },
      async publishReport(scan, date) {
        const report = generateReport(scan, date);
        log(`${report.title}\n\n${report.body}`);
      },
      async writeState(state) {
        const compact = decodeStateBody(encodeStateBody(state));
        const temporary = `${stateFile}.${randomUUID()}.tmp`;
        await writeFile(temporary, JSON.stringify(compact), { flag: "wx" });
        await rename(temporary, stateFile);
      },
    };
  } else
    store =
      dependencies.store ??
      createGithubStore({
        repository: process.env.GITHUB_REPOSITORY,
        token: process.env.GITHUB_TOKEN,
        fetchImpl: dependencies.fetchImpl,
      });
  const previous = await store.readState();
  const scan = await scanSources(sources, previous, {
    fetchImpl: dependencies.fetchImpl,
    now,
    githubToken: dryRun ? undefined : process.env.GITHUB_TOKEN,
    confirmDelayMs: dependencies.confirmDelayMs,
    sleepImpl: dependencies.sleepImpl,
    clock: dependencies.clock,
  });
  for (const result of scan.results) {
    const prefix = result.providers.join("、");
    log(
      `${result.status === "changed" ? "有变化" : result.status === "failed" ? "抓取失败" : result.status === "unstable" ? "页面不稳定" : "无变化"}：${prefix} ${result.url}${result.error ? `；${result.error}` : result.baseline ? "；已建立基线" : ""}`,
    );
  }
  log(
    `检测摘要：${scan.total} 个来源；有变化 ${scan.changed.length}；抓取失败 ${scan.failed.length}；页面不稳定 ${scan.unstable.length}；无变化 ${scan.unchanged}；新基线 ${scan.baselines}。`,
  );
  if (!scan.changed.length && !scan.persistentUnstable.length) log("本次没有可报告的变化，不创建报告 Issue。");
  else if (!scan.changed.length)
    log(`没有确认的变化，但 ${scan.persistentUnstable.length} 个来源连续不稳定，将创建报告请人工核对。`);
  await persistScan(store, scan, shanghaiDate(now));
  if (scan.exitCode) log("超过一半的来源抓取失败，本次以非零退出码结束，请检查网络与来源可用性。");
  return scan.exitCode;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(`官方来源检测未完成：${error.message}`);
      process.exitCode = 1;
    });
}
