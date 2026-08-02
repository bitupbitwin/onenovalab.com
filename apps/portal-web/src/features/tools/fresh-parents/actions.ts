'use server';

import { availableQuestions, type Question } from './questions';

/**
 * 新手父母题库的取题动作（Server Action）。
 *
 * 题库整份约 150 KB，留在服务端；客户端每次只拿一套练习或考试所需的题目，
 * 浏览器包体不受题库规模影响（设计规范 §10.1）。
 *
 * 走 Server Action 而不是 Route Handler 的原因同深度提问：
 * 生产环境 nginx 把 /api/ 反代给后端、对 /internal/ 设了 deny all，
 * Next.js 这边没有可供浏览器直连的接口路径（guardrails 第 2 项）。
 */

export type SessionQuestion = Omit<Question, 'answer' | 'explanation'> & {
  answer: string[];
  explanation: string;
};

export type SessionMode = 'practice' | 'exam';

const PRACTICE_SIZE = 10;
const EXAM_SIZE = 20;

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/*
 * 不再有 reviewedOnly 参数。
 * D-B1 定案后 availableQuestions() 本身就只含已审核题，
 * 再加一个「只看已审核」的开关等于让用户在两个相同结果之间选，是纯噪音。
 */
export async function startSession(input: {
  mode: SessionMode;
  category?: string;
}): Promise<SessionQuestion[]> {
  let pool = availableQuestions();

  if (input.category && input.category !== 'all') {
    pool = pool.filter((q) => q.category === input.category);
  }

  const size = input.mode === 'exam' ? EXAM_SIZE : PRACTICE_SIZE;

  return shuffle(pool)
    .slice(0, size)
    .map((q) => ({ ...q, answer: [...q.answer], options: [...q.options] }));
}

export async function bankMeta(): Promise<{
  total: number;
  categories: { name: string; count: number }[];
}> {
  const all = availableQuestions();
  const counts = new Map<string, number>();
  for (const q of all) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
  return {
    total: all.length,
    categories: [...counts].map(([name, count]) => ({ name, count })),
  };
}
