import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ARK_DEFAULTS,
  PLAN_PATH_SEGMENT,
  isPaidFallbackEnabled,
  redactUrl,
  resolveImageConfig,
  resolveTextConfig,
  resolveVideoConfig,
  validatePlanEndpoint,
} from './config';

/**
 * AI 配置的安全性测试。
 *
 * 这里守的是钱和密钥两件事：
 * - 任何走到按量付费 `/api/v3` 的配置都必须被拒绝，而不是「能跑就行」
 * - 缺密钥时必须安全失败，不能带着空 Authorization 发请求
 */

const AI_ENV_KEYS = [
  'ARK_PLAN_API_KEY',
  'ARK_PLAN_TEXT_BASE_URL',
  'ARK_PLAN_TEXT_MODEL',
  'ARK_PLAN_IMAGE_ENDPOINT',
  'ARK_PLAN_IMAGE_MODEL',
  'AI_PAID_FALLBACK_ENABLED',
];

let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(AI_ENV_KEYS.map((k) => [k, process.env[k]]));
  for (const k of AI_ENV_KEYS) delete process.env[k];
});

afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe('端点必须是 Agent Plan 专用接口', () => {
  it('默认端点全部包含 /api/plan/', () => {
    expect(ARK_DEFAULTS.textBaseUrl).toContain(PLAN_PATH_SEGMENT);
    expect(ARK_DEFAULTS.imageEndpoint).toContain(PLAN_PATH_SEGMENT);
    expect(ARK_DEFAULTS.videoEndpoint).toContain(PLAN_PATH_SEGMENT);
  });

  it('合法的套餐端点通过校验', () => {
    expect(validatePlanEndpoint('https://ark.cn-beijing.volces.com/api/plan/v3')).toBeNull();
  });

  it.each([
    ['按量付费 v3', 'https://ark.cn-beijing.volces.com/api/v3'],
    ['按量付费 chat', 'https://ark.cn-beijing.volces.com/api/v3/chat/completions'],
    ['Coding Plan', 'https://ark.cn-beijing.volces.com/api/coding/v3'],
  ])('拒绝 %s', (_name, url) => {
    const error = validatePlanEndpoint(url);
    expect(error).not.toBeNull();
    expect(error!.kind).toBe('paid_endpoint');
  });

  it('拒绝其他厂商的端点', () => {
    for (const url of [
      'https://api.deepseek.com/chat/completions',
      'https://api.openai.com/v1/chat/completions',
      'https://api.anthropic.com/v1/messages',
    ]) {
      expect(validatePlanEndpoint(url)?.kind).toBe('not_plan_endpoint');
    }
  });

  it.each([
    ['路径回退到按量计费', 'https://ark.cn-beijing.volces.com/api/plan/../v3', 'paid_endpoint'],
    ['编码后的路径回退', 'https://ark.cn-beijing.volces.com/api/plan/%2e%2e/v3', 'paid_endpoint'],
    ['套餐路径只在查询串中', 'https://ark.cn-beijing.volces.com/?route=/api/plan/v3', 'not_plan_endpoint'],
    ['伪造主机', 'https://example.invalid/api/plan/v3', 'not_plan_endpoint'],
    ['非加密协议', 'http://ark.cn-beijing.volces.com/api/plan/v3', 'not_plan_endpoint'],
    ['主机中嵌入用户信息', 'https://ark.cn-beijing.volces.com@evil.invalid/api/plan/v3', 'not_plan_endpoint'],
    ['隐含查询参数', 'https://ark.cn-beijing.volces.com/api/plan/v3?next=/api/v3', 'not_plan_endpoint'],
  ] as const)('拒绝 %s', (_name, endpoint, kind) => {
    expect(validatePlanEndpoint(endpoint)?.kind).toBe(kind);
  });

  it('拒绝空端点', () => {
    expect(validatePlanEndpoint('')?.kind).toBe('not_plan_endpoint');
    expect(validatePlanEndpoint('   ')?.kind).toBe('not_plan_endpoint');
  });
});

describe('缺少密钥时安全失败', () => {
  it('文字：未配置 ARK_PLAN_API_KEY 直接返回错误', () => {
    const result = resolveTextConfig();
    expect('error' in result).toBe(true);
    expect('error' in result && result.error.kind).toBe('missing_key');
  });

  it('图片：同上', () => {
    const result = resolveImageConfig();
    expect('error' in result && result.error.kind).toBe('missing_key');
  });

  it('空白字符串的密钥不算已配置', () => {
    process.env.ARK_PLAN_API_KEY = '   ';
    expect('error' in resolveTextConfig()).toBe(true);
  });
});

describe('默认模型与环境变量覆盖', () => {
  beforeEach(() => {
    process.env.ARK_PLAN_API_KEY = 'test-key-not-a-real-secret';
  });

  it('文字默认模型为 doubao-seed-2.1-turbo', () => {
    const result = resolveTextConfig();
    expect('config' in result && result.config.model).toBe('doubao-seed-2.1-turbo');
  });

  it('图片默认模型为 doubao-seedream-5.0-lite', () => {
    const result = resolveImageConfig();
    expect('config' in result && result.config.model).toBe('doubao-seedream-5.0-lite');
  });

  it('模型可由环境变量覆盖', () => {
    process.env.ARK_PLAN_TEXT_MODEL = 'deepseek-v4-flash';
    const result = resolveTextConfig();
    expect('config' in result && result.config.model).toBe('deepseek-v4-flash');
  });

  it('端点可覆盖，但仍须是套餐路径', () => {
    process.env.ARK_PLAN_TEXT_BASE_URL = 'https://ark.cn-beijing.volces.com/api/plan/v3';
    expect('config' in resolveTextConfig()).toBe(true);
  });

  it('覆盖成按量付费端点会被拒绝 —— 这是防止误配烧钱的最后一道闸', () => {
    process.env.ARK_PLAN_TEXT_BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3';
    const result = resolveTextConfig();
    expect('error' in result && result.error.kind).toBe('paid_endpoint');
  });

  it('解析出的配置端点一定含 /api/plan/', () => {
    const text = resolveTextConfig();
    const image = resolveImageConfig();
    expect('config' in text && text.config.baseUrl).toContain(PLAN_PATH_SEGMENT);
    expect('config' in image && image.config.endpoint).toContain(PLAN_PATH_SEGMENT);
  });
});

describe('视频能力当前阻塞', () => {
  it('无论是否配置密钥，视频配置都不可用', () => {
    process.env.ARK_PLAN_API_KEY = 'test-key-not-a-real-secret';
    const result = resolveVideoConfig();
    expect('error' in result).toBe(true);
  });
});

describe('付费回退默认关闭', () => {
  it('未设置时为 false', () => {
    expect(isPaidFallbackEnabled()).toBe(false);
  });

  it('设为任意非 true 值仍为 false', () => {
    for (const v of ['1', 'yes', 'TRUE ', '']) {
      process.env.AI_PAID_FALLBACK_ENABLED = v;
      expect(isPaidFallbackEnabled()).toBe(v.trim().toLowerCase() === 'true');
    }
  });
});

describe('URL 脱敏', () => {
  it('去掉查询串，避免凭据经 URL 进日志', () => {
    expect(redactUrl('https://example.com/api/plan/v3?token=abc123&x=1')).toBe(
      'https://example.com/api/plan/v3',
    );
  });

  it('非法 URL 不抛错', () => {
    expect(redactUrl('not a url')).toBe('<invalid-url>');
  });
});
