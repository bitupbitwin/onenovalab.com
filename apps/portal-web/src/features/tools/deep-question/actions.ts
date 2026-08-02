'use server';

import { generateText } from '@/lib/ai/providers';
import { findCategory, sampleLocal } from './categories';

/**
 * 深度提问的生成动作（Server Action）。
 *
 * ⚠ 为什么是 Server Action 而不是 Route Handler：
 * 生产环境的 nginx 把 `/api/` 反代给 ASP.NET 后端（ADR-0006），
 * 又对 `/internal/` 设了 `deny all`。所以 Next.js 这边**没有**可供浏览器直连的接口路径 ——
 * `scripts/ci/guardrails.sh` 的第 2 项检查就是防这个（本地能跑、生产必挂）。
 * Server Action 走的是页面自身路径，命中 nginx 的 `/` 兜底规则，无需改任何部署配置。
 *
 * ⚠ AI Provider：已统一迁移到**火山方舟 Agent Plan**（见 lib/ai/config.ts）。
 * 端点、模型、密钥全部由 `lib/ai` 集中管理，本文件不再拼接任何 HTTP 请求。
 * Agent Plan 不可用时**不回退**到 DeepSeek 或任何其他付费 Provider ——
 * 改为使用内置的 220 条本地题库，并把不可用原因回传给界面。
 *
 * 界面上没有任何 API 配置项与模型选择：服务商与型号由服务端环境变量固定，
 * 前端既不发送也无法覆盖。
 */

const MAX_COUNT = 12;

/** 每分钟全站生成次数上限。AI 调用花钱，必须有闸 */
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;
let windowStart = 0;
let windowCount = 0;

function rateLimited(): boolean {
  const now = Date.now();
  if (now - windowStart > RATE_WINDOW_MS) {
    windowStart = now;
    windowCount = 0;
  }
  windowCount += 1;
  return windowCount > RATE_LIMIT;
}

export type GenerateResult = {
  questions: string[];
  source: 'ai' | 'local';
  /**
   * 降级到本地题库时的原因标识。
   * 让界面能如实告诉用户「AI 暂不可用」而不是假装一切正常 ——
   * 静默降级会让额度耗尽这类问题永远没人发现。
   */
  reason?: string;
};

export async function generateQuestions(input: {
  categoryId: string;
  existing?: string[];
  count?: number;
}): Promise<GenerateResult> {
  const category = findCategory(input.categoryId);
  if (!category) {
    return { questions: [], source: 'local', reason: 'unknown_category' };
  }

  const existing = (input.existing ?? []).filter((x) => typeof x === 'string').slice(0, 40);
  const count = Math.min(MAX_COUNT, Math.max(1, input.count ?? 6));
  const local = (reason?: string): GenerateResult => ({
    questions: sampleLocal(category, count, existing),
    source: 'local',
    reason,
  });

  if (rateLimited()) return local('rate_limited');

  const result = await generateText({
    prompt: buildPrompt(category, existing, count),
    temperature: 1.0,
  });

  if (!result.ok) {
    // 不改走其他 Provider：本地题库是免费的降级路径，不产生任何费用
    return local(result.reason);
  }

  const questions = parseQuestions(result.text, count);
  return questions.length > 0 ? { questions, source: 'ai' } : local('empty_result');
}

function buildPrompt(
  category: NonNullable<ReturnType<typeof findCategory>>,
  existing: string[],
  count: number,
): string {
  return [
    `你在为一个提问灵感工具生成问题。分类：${category.name}。`,
    `这一类的出题原则：${category.principle}`,
    existing.length > 0 ? `已经出过的问题（不要重复、不要近似）：\n${existing.join('\n')}` : '',
    `请生成 ${count} 条新问题。要求：`,
    '- 每条独立成行，不要编号、不要引号、不要任何解释',
    '- 严格贴合上面的出题原则',
    '- 中文，每条 15 到 60 字',
  ]
    .filter(Boolean)
    .join('\n');
}

function parseQuestions(text: string, count: number): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*·]|\d+[.、)])\s*/, '').trim())
    .filter((line) => line.length >= 6 && line.length <= 120)
    .slice(0, count);
}
