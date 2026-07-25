import { getServerEnv } from '@/lib/env';

/**
 * 服务端 API 客户端。
 *
 * SSR / RSC 走 Docker 内网直连（http://onenova-api:8080/api），
 * 不经 Nginx、无 TLS 握手、无 CORS（技术实施方案 §5.3）。
 *
 * 浏览器端请求走 src/lib/api/browser.ts，指向同源 /api。
 */

export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  code?: string;
  detail?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: ApiProblem,
  ) {
    super(problem.detail ?? problem.title ?? `API 请求失败（${status}）`);
    this.name = 'ApiError';
  }

  /** 稳定错误码，前端按此分支而非文案（技术实施方案 §8.1） */
  get code(): string {
    return this.problem.code ?? 'INTERNAL_ERROR';
  }
}

export interface ServerFetchOptions extends Omit<RequestInit, 'cache'> {
  /** ISR 失效标签，配合后台保存时的 revalidateTag 使用 */
  tags?: string[];
  /** 秒。省略则不做时间失效，只依赖 tag */
  revalidate?: number | false;
}

export async function apiFetch<T>(path: string, options: ServerFetchOptions = {}): Promise<T> {
  const { tags, revalidate, headers, ...init } = options;
  const baseUrl = getServerEnv().INTERNAL_API_BASE_URL.replace(/\/$/, '');

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      // 状态变更请求的 CSRF 防护要求（技术实施方案 §5.4）
      'X-Requested-With': 'onenova',
      ...headers,
    },
    next: { tags, revalidate },
  });

  if (!response.ok) {
    throw new ApiError(response.status, await readProblem(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function readProblem(response: Response): Promise<ApiProblem> {
  try {
    return (await response.json()) as ApiProblem;
  } catch {
    return { status: response.status, title: response.statusText };
  }
}
