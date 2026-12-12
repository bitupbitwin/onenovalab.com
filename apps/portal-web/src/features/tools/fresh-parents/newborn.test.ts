import { expect, it } from 'vitest';
import { newbornQuestions } from './newborn';

it('新生儿问答逐条列出来源，并单列陪护交接问题', () => {
  expect(newbornQuestions.filter((q) => q.group === '分袋交接')).toHaveLength(3);
  expect(newbornQuestions.filter((q) => q.group !== '分袋交接')).toHaveLength(13);
  expect(new Set(newbornQuestions.map((q) => q.title)).size).toBe(newbornQuestions.length);
  for (const q of newbornQuestions) {
    expect(q.answer).toBeTruthy();
    expect(new URL(q.source[1]).protocol).toBe('https:');
  }
});
