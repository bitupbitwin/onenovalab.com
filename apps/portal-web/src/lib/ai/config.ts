/**
 * 火山方舟 Agent Plan 统一配置。
 *
 * 所有 AI 能力的 Provider、Base URL、模型名与超时集中在这里，
 * 业务代码不得自行拼接 HTTP 请求或硬编码端点。
 *
 * ── 最重要的一条 ──────────────────────────────────────────────
 * Agent Plan 的请求**必须**走带 `/api/plan/` 的接口。
 * 普通按量付费接口 `https://ark.cn-beijing.volces.com/api/v3` 会产生计划外费用，
 * 因此这里做的是**硬校验而不是提示**：Base URL 不含 `/api/plan/` 直接判为配置错误，
 * 请求根本发不出去。
 *
 * ── 第二条 ────────────────────────────────────────────────────
 * 不做任何形式的付费回退。额度耗尽、订阅过期、模型下线时**安全失败**，
 * 绝不改走 `/api/v3`，也绝不回退到 OpenAI / Anthropic / DeepSeek 等原 Provider。
 *
 * 密钥只在服务端读取。本模块禁止被客户端组件导入 —— 任何 `NEXT_PUBLIC_` 变量
 * 都会被打进浏览器包体（命名词典 §6）。
 */

/** 必须出现在 Base URL 中的套餐路径片段 */
export const PLAN_PATH_SEGMENT = '/api/plan/';
const PLAN_HOST = 'ark.cn-beijing.volces.com';

/** 明确禁止的按量付费路径。命中即视为配置错误 */
export const PAID_PATH_SEGMENTS = ['/api/v3', '/api/coding/'] as const;

export const ARK_DEFAULTS = {
  textBaseUrl: 'https://ark.cn-beijing.volces.com/api/plan/v3',
  textModel: 'doubao-seed-2.1-turbo',
  imageEndpoint: 'https://ark.cn-beijing.volces.com/api/plan/v3/images/generations',
  imageModel: 'doubao-seedream-5.0-lite',
  /** 视频默认留空：模型可用性未经确认，见 docs/design/ai-provider-migration.md */
  videoEndpoint: 'https://ark.cn-beijing.volces.com/api/plan/v3/contents/generations/tasks',
  videoModel: '',
  ttsResourceId: 'seed-tts-2.0',
  asrResourceId: 'volc.seedasr.sauc.duration',
} as const;

export const ARK_TIMEOUTS = {
  textMs: 30_000,
  imageMs: 90_000,
} as const;

/** 有限重试：只对可恢复错误重试 */
export const RETRY = {
  maxAttempts: 3,
  baseDelayMs: 500,
} as const;

export type AiConfigError =
  | { kind: 'missing_key'; message: string }
  | { kind: 'not_plan_endpoint'; message: string }
  | { kind: 'paid_endpoint'; message: string }
  | { kind: 'missing_model'; message: string };

export type ResolvedTextConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

export type ResolvedImageConfig = {
  apiKey: string;
  endpoint: string;
  model: string;
};

/**
 * 校验一个端点是否是合法的 Agent Plan 端点。
 *
 * 顺序有意为之：先查是否命中付费路径再查是否含套餐路径 ——
 * 这样误配成 `/api/v3` 时给出的错误是「用了按量付费接口」，
 * 而不是含糊的「不是套餐接口」，排障时少绕一圈。
 */
export function validatePlanEndpoint(url: string): AiConfigError | null {
  const trimmed = url.trim();

  if (trimmed.length === 0) {
    return { kind: 'not_plan_endpoint', message: 'AI 接口地址未配置。' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'not_plan_endpoint', message: 'AI 接口地址不是有效的 HTTPS URL。' };
  }

  for (const paid of PAID_PATH_SEGMENTS) {
    if (parsed.pathname === paid || parsed.pathname.startsWith(paid.endsWith('/') ? paid : `${paid}/`)) {
      return {
        kind: 'paid_endpoint',
        message: `拒绝调用：配置的接口 ${redactUrl(trimmed)} 属于按量付费路径「${paid}」，会产生计划外费用。Agent Plan 必须使用含 ${PLAN_PATH_SEGMENT} 的接口。`,
      };
    }
  }

  // URL() 会先规范化 /../ 等路径；只检查原始字符串会把实际的 /api/v3 误判为套餐接口。
  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname !== PLAN_HOST ||
    parsed.port !== '' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.search !== '' ||
    parsed.hash !== '' ||
    !parsed.pathname.startsWith(PLAN_PATH_SEGMENT) ||
    parsed.pathname.includes('%')
  ) {
    return {
      kind: 'not_plan_endpoint',
      message: `拒绝调用：配置的接口 ${redactUrl(trimmed)} 不是可信的 Agent Plan 专用接口。`,
    };
  }

  return null;
}

/** 日志与错误信息里只保留 origin + path，去掉查询串，避免任何凭据经 URL 泄露 */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '<invalid-url>';
  }
}

function readEnv(name: string, fallback = ''): string {
  return (process.env[name] ?? fallback).trim();
}

/** 文字生成配置。返回 error 时调用方必须安全失败，不得改用其他 Provider */
export function resolveTextConfig(): { config: ResolvedTextConfig } | { error: AiConfigError } {
  const apiKey = readEnv('ARK_PLAN_API_KEY');
  if (!apiKey) {
    return { error: { kind: 'missing_key', message: 'ARK_PLAN_API_KEY 未配置。' } };
  }

  const baseUrl = readEnv('ARK_PLAN_TEXT_BASE_URL', ARK_DEFAULTS.textBaseUrl);
  const endpointError = validatePlanEndpoint(baseUrl);
  if (endpointError) return { error: endpointError };

  const model = readEnv('ARK_PLAN_TEXT_MODEL', ARK_DEFAULTS.textModel);
  if (!model) {
    return { error: { kind: 'missing_model', message: 'ARK_PLAN_TEXT_MODEL 未配置且无默认值。' } };
  }

  return { config: { apiKey, baseUrl, model } };
}

/** 图片生成配置 */
export function resolveImageConfig(): { config: ResolvedImageConfig } | { error: AiConfigError } {
  const apiKey = readEnv('ARK_PLAN_API_KEY');
  if (!apiKey) {
    return { error: { kind: 'missing_key', message: 'ARK_PLAN_API_KEY 未配置。' } };
  }

  const endpoint = readEnv('ARK_PLAN_IMAGE_ENDPOINT', ARK_DEFAULTS.imageEndpoint);
  const endpointError = validatePlanEndpoint(endpoint);
  if (endpointError) return { error: endpointError };

  const model = readEnv('ARK_PLAN_IMAGE_MODEL', ARK_DEFAULTS.imageModel);
  if (!model) {
    return { error: { kind: 'missing_model', message: 'ARK_PLAN_IMAGE_MODEL 未配置且无默认值。' } };
  }

  return { config: { apiKey, endpoint, model } };
}

/**
 * 视频生成配置。
 *
 * **当前恒为 BLOCKED。** `ARK_PLAN_VIDEO_MODEL` 默认留空，且未经账号实测确认
 * Agent Plan Medium 是否具备视频模型的调用权限。在产品负责人确认之前，
 * 这里不返回可用配置 —— 宁可不工作，也不误走按量付费接口。
 */
export function resolveVideoConfig(): { error: AiConfigError } {
  return {
    error: {
      kind: 'missing_model',
      message: '视频生成尚未启用：Agent Plan 的视频模型可用性未经确认，需产品负责人先行核实。',
    },
  };
}

/**
 * 付费回退开关。
 *
 * 只读，且**当前实现中没有任何代码读取它来真的回退** ——
 * 它的存在是为了让「默认禁止付费回退」这件事在配置层面可见、可断言。
 * 将来若确实需要回退，必须连同审计与成本上限一起设计，不能只翻这个开关。
 */
export function isPaidFallbackEnabled(): boolean {
  return readEnv('AI_PAID_FALLBACK_ENABLED').toLowerCase() === 'true';
}
