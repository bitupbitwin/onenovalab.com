import { ARK_TIMEOUTS, resolveImageConfig, resolveTextConfig, resolveVideoConfig } from './config';
import { describeFailure, postJson, type ArkFailure } from './http';

/**
 * 按能力划分的 Provider。业务只调这里，不接触端点、模型名与密钥。
 *
 * ── 服务端专用 ────────────────────────────────────────────────
 * 本模块读取 `ARK_PLAN_API_KEY`，只能在服务端运行。
 *
 * 没有用 `server-only` 包做构建期拦截，是因为它当前不在依赖里，
 * 而加依赖要动 lockfile、超出本次迁移范围（版本锁定策略见 runbook）。
 * 改用两道零依赖的保险：
 *   1. 下面的运行时守卫 —— 一旦在浏览器里被求值立即抛错，不会静默带着空密钥跑
 *   2. `providers.bundle.test.ts` —— 构建后扫描客户端 chunk，
 *      断言其中不含密钥变量名。这条是真正能挡住密钥外泄的检查
 */
if (typeof window !== 'undefined') {
  throw new Error('lib/ai/providers 只能在服务端使用，不得从客户端组件导入。');
}

export type AiUnavailable = {
  ok: false;
  /** 供前端分支的稳定标识，不解析文案 */
  reason: 'not_configured' | 'blocked' | ArkFailure['kind'];
  message: string;
};

export type TextGenerationResult = { ok: true; text: string } | AiUnavailable;
export type ImageGenerationResult = { ok: true; imageDataUrl: string } | AiUnavailable;
export type VideoGenerationResult = AiUnavailable;

/* ── 文字生成 ───────────────────────────────────────────────── */

export async function generateText(input: {
  prompt: string;
  /** 默认 1.0。需要稳定结构化输出时调低 */
  temperature?: number;
  maxTokens?: number;
}): Promise<TextGenerationResult> {
  const resolved = resolveTextConfig();
  if ('error' in resolved) {
    return { ok: false, reason: 'not_configured', message: resolved.error.message };
  }

  const { apiKey, baseUrl, model } = resolved.config;

  const result = await postJson<string>({
    url: `${baseUrl.replace(/\/+$/, '')}/chat/completions`,
    apiKey,
    timeoutMs: ARK_TIMEOUTS.textMs,
    body: {
      model,
      messages: [{ role: 'user', content: input.prompt }],
      temperature: input.temperature ?? 1.0,
      ...(input.maxTokens ? { max_tokens: input.maxTokens } : {}),
    },
    parse: (raw) => {
      const data = raw as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content;
      return typeof text === 'string' && text.length > 0 ? text : null;
    },
  });

  if (!result.ok) {
    return { ok: false, reason: result.failure.kind, message: describeFailure(result.failure) };
  }
  return { ok: true, text: result.data };
}

/* ── 图片生成 ───────────────────────────────────────────────── */

export async function generateImage(input: {
  prompt: string;
  size?: string;
  /** 参考图（data URL）。部分模型支持图生图 */
  referenceImage?: string;
}): Promise<ImageGenerationResult> {
  const resolved = resolveImageConfig();
  if ('error' in resolved) {
    return { ok: false, reason: 'not_configured', message: resolved.error.message };
  }

  const { apiKey, endpoint, model } = resolved.config;

  const result = await postJson<string>({
    url: endpoint,
    apiKey,
    timeoutMs: ARK_TIMEOUTS.imageMs,
    maxAttempts: 1,
    body: {
      model,
      prompt: input.prompt,
      size: input.size ?? '1024x1024',
      n: 1,
      response_format: 'b64_json',
      ...(input.referenceImage ? { image: input.referenceImage } : {}),
    },
    parse: (raw) => {
      const data = raw as { data?: Array<{ b64_json?: string; url?: string }> };
      const b64 = data.data?.[0]?.b64_json;
      if (typeof b64 === 'string' && b64.length > 0) return `data:image/png;base64,${b64}`;
      return null;
    },
  });

  if (!result.ok) {
    return { ok: false, reason: result.failure.kind, message: describeFailure(result.failure) };
  }
  return { ok: true, imageDataUrl: result.data };
}

/* ── 视频生成 ───────────────────────────────────────────────── */

/**
 * 视频生成 —— **当前恒为 BLOCKED**。
 *
 * Agent Plan 控制台列出了 `doubao-seedance-1.5-pro`，但「出现在套餐列表里」
 * 不等于「当前账号能经 /api/plan/ 调用成功」。在产品负责人用真实账号确认权限之前，
 * 这里不发任何请求。
 *
 * 特别地：**不会退到 `/api/v3`**。那条路能跑通，但会按量计费。
 */
export async function generateVideo(): Promise<VideoGenerationResult> {
  const resolved = resolveVideoConfig();
  return { ok: false, reason: 'blocked', message: resolved.error.message };
}
