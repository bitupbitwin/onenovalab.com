'use server';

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
 * ⚠ 关于「把 API 配置写在代码里」：
 * 密钥**没有**写进代码，也不能写：
 *   1. 任何 NEXT_PUBLIC_* 都会被打进浏览器包体，等于公开密钥（命名词典 §6）；
 *   2. 写进源码就进了 Git 历史，之后再删也删不掉；
 *   3. 项目约定「凭据只由产品负责人输入，开发方不接触真实值」。
 *
 * 产品负责人真正要的效果 ——「界面上不出现配置项、用户不用选模型」—— 已经实现：
 * 服务商与型号由服务端环境变量固定，前端既不发送也无法覆盖。
 *
 * 服务器上设置（不进仓库）：
 *   DEEP_QUESTION_API_KEY   必填。缺失时不报错，自动降级本地题库
 *   DEEP_QUESTION_BASE_URL  可选，默认 DeepSeek
 *   DEEP_QUESTION_MODEL     可选
 */

const DEFAULT_BASE_URL = 'https://api.deepseek.com/chat/completions';
const DEFAULT_MODEL = 'deepseek-chat';
const MAX_COUNT = 12;
const TIMEOUT_MS = 20_000;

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
};

export async function generateQuestions(input: {
  categoryId: string;
  existing?: string[];
  count?: number;
}): Promise<GenerateResult> {
  const category = findCategory(input.categoryId);
  if (!category) {
    return { questions: [], source: 'local' };
  }

  const existing = (input.existing ?? []).filter((x) => typeof x === 'string').slice(0, 40);
  const count = Math.min(MAX_COUNT, Math.max(1, input.count ?? 6));
  const local = (): GenerateResult => ({
    questions: sampleLocal(category, count, existing),
    source: 'local',
  });

  const apiKey = process.env.DEEP_QUESTION_API_KEY;
  if (!apiKey || rateLimited()) return local();

  try {
    const questions = await callModel({ category, existing, count, apiKey });
    return questions.length > 0 ? { questions, source: 'ai' } : local();
  } catch {
    // 任何失败都降级 —— 工具可用性优先于「一定要用 AI」
    return local();
  }
}

async function callModel({
  category,
  existing,
  count,
  apiKey,
}: {
  category: NonNullable<ReturnType<typeof findCategory>>;
  existing: string[];
  count: number;
  apiKey: string;
}): Promise<string[]> {
  const prompt = [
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

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(process.env.DEEP_QUESTION_BASE_URL || DEFAULT_BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.DEEP_QUESTION_MODEL || DEFAULT_MODEL,
        messages: [{ role: 'user', content: prompt }],
        temperature: 1.0,
      }),
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`上游返回 ${response.status}`);

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    return (data.choices?.[0]?.message?.content ?? '')
      .split('\n')
      .map((line) => line.replace(/^\s*(?:[-*·]|\d+[.、)])\s*/, '').trim())
      .filter((line) => line.length >= 6 && line.length <= 120)
      .slice(0, count);
  } finally {
    clearTimeout(timer);
  }
}
