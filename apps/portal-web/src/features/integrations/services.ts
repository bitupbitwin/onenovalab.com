import "server-only";
import { isIP } from "node:net";

export type ServiceTool = "markitdown" | "auto-editor" | "actual-budget" | "mealie";
const externalEnv = { "actual-budget": "INTEGRATION_ACTUAL_BUDGET_URL", mealie: "INTEGRATION_MEALIE_URL" } as const;
export function serviceUrl(slug: "actual-budget" | "mealie") {
  const raw = process.env[externalEnv[slug]];
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.hash) return undefined;
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
      return undefined;
    return url;
  } catch {
    return undefined;
  }
}
export function workerOrigin() {
  const raw = process.env.INTEGRATION_TOOL_WORKER_ORIGIN;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}
export async function integrationStatus(slug: ServiceTool) {
  try {
    if (slug === "actual-budget" || slug === "mealie") {
      const url = serviceUrl(slug);
      if (!url) return { ready: false, message: "独立服务尚未接通。" };
      const res = await fetch(url, {
        method: "HEAD",
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      const ready = (res.status >= 200 && res.status < 400) || res.status === 401 || res.status === 403;
      return { ready, message: ready ? "独立服务已连接，将在新页面打开。" : "独立服务暂时不可用。" };
    }
    const base = workerOrigin();
    if (!base) return { ready: false, message: "转换服务尚未接通，当前不会上传文件。" };
    const response = await fetch(base + "/health", { cache: "no-store", signal: AbortSignal.timeout(4000) });
    const data: unknown = await response.json();
    const ready =
      response.ok &&
      typeof data === "object" &&
      data !== null &&
      "capabilities" in data &&
      Array.isArray(data.capabilities) &&
      data.capabilities.includes(slug);
    return { ready, message: ready ? "服务已连接，可以开始处理。" : "所需转换程序尚未就绪。" };
  } catch {
    return { ready: false, message: "服务暂时无法连接，请稍后重试。" };
  }
}
const requests = new Map<string, { start: number; count: number }>();
let active = 0;
function permitted(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    if (new URL(origin).host !== request.headers.get("host")) return false;
  } catch {
    return false;
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const rawIp = request.headers.get("x-real-ip")?.trim();
  const ip = rawIp && isIP(rawIp) ? rawIp : "local";
  const now = Date.now();
  for (const [key, value] of requests) if (now - value.start > 300000) requests.delete(key);
  if (requests.size >= 2048 && !requests.has(ip)) {
    const oldest = requests.keys().next().value;
    if (oldest !== undefined) requests.delete(oldest);
  }
  const record = requests.get(ip) || { start: now, count: 0 };
  record.count++;
  requests.set(ip, record);
  return record.count <= 10;
}
async function boundedBody(body: ReadableStream<Uint8Array> | null, max: number) {
  if (!body) throw new Error("EMPTY");
  const reader = body.getReader(),
    chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > max) {
        await reader.cancel();
        throw new Error("LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}
const json = (message: string, status: number) =>
  Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
export function processUpload(slug: "markitdown" | "auto-editor") {
  return async function POST(request: Request) {
    const base = workerOrigin();
    if (!base) return json("转换服务尚未接通。", 503);
    if (!permitted(request)) return json("请求来源无效或操作过于频繁，请稍后再试。", 403);
    if (active >= 1) return json("当前处理任务较多，请稍后重试。", 429);
    const max = slug === "markitdown" ? 1500000 : 20000000;
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.startsWith("multipart/form-data")) return json("请选择文件上传。", 415);
    active++;
    try {
      const bytes = await boundedBody(request.body, max + 64000);
      const form = await new Response(bytes, { headers: { "Content-Type": contentType } }).formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size <= 0 || file.size > max) return json("文件为空或超过大小限制。", 413);
      const suffix = file.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
      const allowed =
        slug === "markitdown"
          ? [".pdf", ".docx", ".pptx", ".xlsx", ".txt", ".csv", ".json", ".html"]
          : [".mp4", ".mov", ".mkv", ".webm", ".wav", ".mp3"];
      if (!suffix || !allowed.includes(suffix)) return json("不支持这个文件格式。", 415);
      const threshold = Number(form.get("threshold") ?? -30),
        margin = Number(form.get("margin") ?? 0.2);
      if (
        !Number.isFinite(threshold) ||
        threshold < -60 ||
        threshold > -5 ||
        !Number.isFinite(margin) ||
        margin < 0 ||
        margin > 2
      )
        return json("剪辑参数无效。", 400);
      const result = await fetch(base + "/" + slug, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-File-Extension": suffix,
          "X-Audio-Threshold": String(threshold),
          "X-Cut-Margin": String(margin),
        },
        body: await file.arrayBuffer(),
        signal: AbortSignal.timeout(150000),
        cache: "no-store",
        redirect: "error",
      });
      if (!result.ok)
        return json(
          result.status === 429
            ? "转换服务繁忙，请稍后再试。"
            : result.status === 504
              ? "处理超时，请缩小文件后重试。"
              : result.status === 503
                ? "所需程序尚未接通。"
                : "无法处理这个文件，请确认文件有效且未加密。",
          result.status >= 500 ? 503 : result.status,
        );
      const output = await boundedBody(result.body, slug === "markitdown" ? 2000000 : 40000000);
      return new Response(output, {
        headers: {
          "Content-Type": slug === "markitdown" ? "text/markdown; charset=utf-8" : "video/mp4",
          "Content-Disposition":
            'attachment; filename="' + (slug === "markitdown" ? "document.md" : "edited.mp4") + '"',
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (e) {
      return json(
        e instanceof Error && e.message === "LARGE" ? "上传文件过大。" : "处理失败或服务暂时不可用。",
        e instanceof Error && e.message === "LARGE" ? 413 : 503,
      );
    } finally {
      active--;
    }
  };
}
