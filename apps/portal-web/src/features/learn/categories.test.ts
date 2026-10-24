import { describe, expect, it } from 'vitest';
import { messages } from '@/messages/zh-CN';

describe('学习页分类（ADR-0020）', () => {
  const codes = messages.learnCategories.map((c) => c.code as string);

  it('分类 code 不重复', () => {
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('每个模块都归到一个已登记的分类', () => {
    for (const m of messages.learnModules) expect(codes, m.slug).toContain(m.category);
  });
});
