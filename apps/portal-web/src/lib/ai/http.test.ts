import { describe, expect, it, vi } from 'vitest';
import { describeFailure, isRetryable, postJson, type ArkFailure } from './http';

/**
 * 重试策略测试。
 *
 * 重点是**不该重试的绝不重试**：401/403 重试改变不了结果，
 * 只会放大失败次数、可能触发上游风控，还会让排障时的日志更难读。
 */

describe('可重试判定', () => {
  it.each([
    ['网络超时', { kind: 'timeout', message: '' }],
    ['连接失败', { kind: 'network', message: '' }],
    ['429 限流', { kind: 'quota', status: 429, message: '' }],
    ['500', { kind: 'upstream', status: 500, message: '' }],
    ['503', { kind: 'upstream', status: 503, message: '' }],
  ])('%s 应重试', (_name, failure) => {
    expect(isRetryable(failure as ArkFailure)).toBe(true);
  });

  it.each([
    ['401 未授权', { kind: 'unauthorized', status: 401, message: '' }],
    ['403 禁止', { kind: 'unauthorized', status: 403, message: '' }],
    ['404 模型不存在', { kind: 'model_unavailable', status: 404, message: '' }],
    ['400 参数错误', { kind: 'bad_request', status: 400, message: '' }],
    ['422 参数错误', { kind: 'bad_request', status: 422, message: '' }],
    ['响应无法解析', { kind: 'malformed_response', message: '' }],
  ])('%s 不应重试', (_name, failure) => {
    expect(isRetryable(failure as ArkFailure)).toBe(false);
  });
});

describe('计费图片请求', () => {
  it('可重试的上游错误也只提交一次', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('busy', { status: 503 }));
    const warnMock = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const result = await postJson({
        url: 'https://ark.cn-beijing.volces.com/api/plan/v3/images/generations',
        apiKey: 'test-placeholder', body: {}, timeoutMs: 1000, maxAttempts: 1,
        parse: () => null,
      });
      expect(result.ok).toBe(false);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      fetchMock.mockRestore();
      warnMock.mockRestore();
    }
  });
});

describe('用户可见错误信息', () => {
  const kinds: ArkFailure[] = [
    { kind: 'unauthorized', status: 401, message: 'x' },
    { kind: 'quota', status: 429, message: 'x' },
    { kind: 'model_unavailable', status: 404, message: 'x' },
    { kind: 'bad_request', status: 400, message: 'x' },
    { kind: 'upstream', status: 500, message: 'x' },
    { kind: 'timeout', message: 'x' },
    { kind: 'network', message: 'x' },
    { kind: 'malformed_response', message: 'x' },
  ];

  it('每种失败都有非空说明', () => {
    for (const f of kinds) {
      expect(describeFailure(f).length).toBeGreaterThan(0);
    }
  });

  it('说明里不含密钥、Authorization、Bearer 等字样', () => {
    for (const f of kinds) {
      const text = describeFailure(f);
      expect(text.toLowerCase()).not.toContain('bearer');
      expect(text.toLowerCase()).not.toContain('authorization');
      expect(text).not.toContain('ARK_PLAN_API_KEY=');
    }
  });

  it('额度与鉴权的说明可区分 —— 排障时要分得清是没钱还是没权', () => {
    const quota = describeFailure({ kind: 'quota', status: 429, message: '' });
    const auth = describeFailure({ kind: 'unauthorized', status: 401, message: '' });
    expect(quota).not.toBe(auth);
  });
});
