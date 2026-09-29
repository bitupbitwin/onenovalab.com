import { RETRY, redactUrl } from './config';

/**
 * Agent Plan 请求的统一 HTTP 层：鉴权、超时、有限重试、错误归类。
 *
 * 关键约束：
 * - 鉴权 Header 永远不进日志与错误信息
 * - 只对**可恢复**错误重试：网络超时、连接中断、429、部分 5xx
 * - 鉴权失败（401/403）、参数错误（400）、模型不存在（404）**绝不重试** ——
 *   重试改变不了结果，只会放大失败次数并可能触发风控
 */

export type ArkFailure =
  | { kind: 'unauthorized'; status: number; message: string }
  | { kind: 'quota'; status: number; message: string }
  | { kind: 'model_unavailable'; status: number; message: string }
  | { kind: 'bad_request'; status: number; message: string }
  | { kind: 'upstream'; status: number; message: string }
  | { kind: 'timeout'; message: string }
  | { kind: 'network'; message: string }
  | { kind: 'malformed_response'; message: string };

export type ArkResult<T> = { ok: true; data: T } | { ok: false; failure: ArkFailure };

/** 用户可见的说明。刻意不含端点、模型名之外的内部细节，也绝不含密钥 */
export function describeFailure(failure: ArkFailure): string {
  switch (failure.kind) {
    case 'unauthorized':
      return 'AI 服务鉴权失败，请检查服务端的 Agent Plan 密钥配置。';
    case 'quota':
      return 'AI 服务额度已用完或触发限流，请稍后再试。';
    case 'model_unavailable':
      return 'AI 模型当前不可用，可能已下线或当前套餐无权调用。';
    case 'bad_request':
      return 'AI 请求参数不被接受。';
    case 'timeout':
      return 'AI 服务响应超时。';
    case 'network':
      return '无法连接 AI 服务。';
    case 'malformed_response':
      return 'AI 服务返回了无法解析的内容。';
    case 'upstream':
      return 'AI 服务暂时不可用。';
  }
}

function classify(status: number, body: string): ArkFailure {
  // body 只截断保留少量内容用于排障，且上游不会把密钥回显在错误体里
  const detail = body.slice(0, 200);

  if (status === 401 || status === 403) {
    return { kind: 'unauthorized', status, message: detail };
  }
  if (status === 429) {
    return { kind: 'quota', status, message: detail };
  }
  if (status === 404) {
    return { kind: 'model_unavailable', status, message: detail };
  }
  if (status >= 400 && status < 500) {
    return { kind: 'bad_request', status, message: detail };
  }
  return { kind: 'upstream', status, message: detail };
}

/** 只有这些才值得重试 */
export function isRetryable(failure: ArkFailure): boolean {
  if (failure.kind === 'timeout' || failure.kind === 'network') return true;
  if (failure.kind === 'quota') return failure.status === 429;
  if (failure.kind === 'upstream') return failure.status >= 500;
  return false;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 发起一次 Agent Plan 请求。
 *
 * `apiKey` 只用于构造 Authorization Header，不出现在返回值、日志或异常里。
 */
export async function postJson<T>(params: {
  url: string;
  apiKey: string;
  body: unknown;
  timeoutMs: number;
  /** 非幂等或可能计费的请求设为 1，避免超时后重复提交。 */
  maxAttempts?: number;
  parse: (raw: unknown) => T | null;
}): Promise<ArkResult<T>> {
  let lastFailure: ArkFailure = { kind: 'network', message: '未发起请求' };
  const maxAttempts = params.maxAttempts ?? RETRY.maxAttempts;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);

    try {
      const response = await fetch(params.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.apiKey}`,
        },
        body: JSON.stringify(params.body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        lastFailure = classify(response.status, text);

        logFailure(params.url, attempt, lastFailure);
        if (!isRetryable(lastFailure)) return { ok: false, failure: lastFailure };
      } else {
        const raw: unknown = await response.json().catch(() => null);
        const parsed = raw === null ? null : params.parse(raw);

        if (parsed === null) {
          lastFailure = { kind: 'malformed_response', message: '响应结构不符合预期' };
          logFailure(params.url, attempt, lastFailure);
          return { ok: false, failure: lastFailure };
        }

        return { ok: true, data: parsed };
      }
    } catch (error) {
      lastFailure =
        error instanceof Error && error.name === 'AbortError'
          ? { kind: 'timeout', message: `超过 ${params.timeoutMs}ms` }
          : { kind: 'network', message: '请求未能送达' };
      logFailure(params.url, attempt, lastFailure);
    } finally {
      clearTimeout(timer);
    }

    if (attempt < maxAttempts) {
      await sleep(RETRY.baseDelayMs * 2 ** (attempt - 1));
    }
  }

  return { ok: false, failure: lastFailure };
}

/**
 * 失败日志。
 *
 * 只记录：脱敏后的端点、第几次尝试、错误类别、HTTP 状态码。
 * **不记录** Authorization、密钥、完整 URL 查询串、请求体。
 */
function logFailure(url: string, attempt: number, failure: ArkFailure): void {
  const status = 'status' in failure ? failure.status : '-';
  console.warn(
    `[ai] ${redactUrl(url)} attempt=${attempt} kind=${failure.kind} status=${status}`,
  );
}
