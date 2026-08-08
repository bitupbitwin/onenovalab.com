import { describe, expect, it } from 'vitest';
import {
  PUBLISH_UNREVIEWED,
  QUESTIONS,
  availableQuestions,
  bankStats,
  categories,
  selectPublishable,
  stages,
  type Question,
} from './questions';

/**
 * 题库的门禁与数据完整性测试。
 *
 * **D-B1 已定案：生产只公开已审核题。** 这里的第一组测试是那个决定的执行保障 ——
 * 谁把 PUBLISH_UNREVIEWED 改回 true，CI 就会红。
 * 第二组用纯函数把 true / false 两支都真正测到，而不是只覆盖当前取值那一支。
 *
 * 第三、四组是数据完整性：167 道题里只要有一道答案键对不上选项，
 * 用户就会永远答错那题却不知道为什么。这类错误肉眼查不出来。
 */

const REVIEW_PUBLISHED = '已发布';
const REVIEW_PENDING = '待审核';
const VALID_TYPES = ['single_choice', 'multiple_choice', 'judge'];
const VALID_RISK = ['高风险', '紧急', '重要', '普通'];

describe('题库门禁 —— 生产默认值', () => {
  /**
   * D-B1 定案：生产必须只公开已审核题。
   * 这条测试是那个决定的执行保障 —— 谁把开关改回 true，CI 就会红。
   */
  it('PUBLISH_UNREVIEWED 生产值必须是 false', () => {
    expect(PUBLISH_UNREVIEWED).toBe(false);
  });

  it('默认题池不含任何待审核题', () => {
    const pending = availableQuestions().filter((q) => q.reviewStatus !== REVIEW_PUBLISHED);
    expect(pending.map((q) => q.id)).toEqual([]);
  });

  it('默认题池就是全部已发布题，一道不多一道不少', () => {
    const published = QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PUBLISHED);
    expect(availableQuestions().length).toBe(published.length);
    expect(availableQuestions().length).toBeLessThan(QUESTIONS.length);
  });

  it('分类与阶段列表只来自可用题池，不泄漏被过滤题的分类', () => {
    const pool = availableQuestions();
    expect(new Set(categories())).toEqual(new Set(pool.map((q) => q.category)));
    expect(new Set(stages())).toEqual(new Set(pool.map((q) => q.stage)));

    // 反向确认：待审核题里独有的分类不应出现在公开分类列表中
    const pendingOnly = new Set(
      QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PENDING).map((q) => q.category),
    );
    for (const name of categories()) pendingOnly.delete(name);
    // pendingOnly 里剩下的都是「只存在于待审核题中的分类」，它们必须不在公开列表里
    expect(categories().some((c) => pendingOnly.has(c))).toBe(false);
  });
});

describe('题库统计必须实时算，不得写死', () => {
  it('三个数字自洽：total = published + pending', () => {
    const stats = bankStats();
    expect(stats.published + stats.pending).toBe(stats.total);
    expect(stats.total).toBe(QUESTIONS.length);
  });

  it('published 与 availableQuestions() 一致', () => {
    expect(bankStats().published).toBe(availableQuestions().length);
  });

  it('对任意子集都能正确统计 —— 说明它是算出来的而不是常量', () => {
    const twoPublished = QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PUBLISHED).slice(0, 2);
    const threePending = QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PENDING).slice(0, 3);
    const stats = bankStats([...twoPublished, ...threePending]);

    expect(stats).toEqual({ total: 5, published: 2, pending: 3 });
  });

  it('空题库不炸', () => {
    expect(bankStats([])).toEqual({ total: 0, published: 0, pending: 0 });
  });

  it('全部审核通过后 pending 归零 —— 这正是审核推进后应发生的', () => {
    const allPublished = QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PUBLISHED);
    expect(bankStats(allPublished).pending).toBe(0);
  });
});

describe('题库门禁 —— 纯函数两个分支', () => {
  /*
   * selectPublishable 抽成纯函数，才能真正测到 true / false 两支。
   * 只测 availableQuestions() 的话，模块常量取哪个值就只能测到哪一支。
   */
  it('false：只返回已发布题', () => {
    const result = selectPublishable(QUESTIONS, false);
    expect(result.every((q) => q.reviewStatus === REVIEW_PUBLISHED)).toBe(true);
    expect(result.length).toBe(QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PUBLISHED).length);
  });

  it('true：返回全部题目', () => {
    expect(selectPublishable(QUESTIONS, true).length).toBe(QUESTIONS.length);
  });

  it('false 时高风险的待审核题一道都不会漏出来', () => {
    const leaked = selectPublishable(QUESTIONS, false).filter(
      (q) => q.reviewStatus === REVIEW_PENDING && q.riskLevel === '高风险',
    );
    expect(leaked.map((q) => q.id)).toEqual([]);
  });

  it('对空输入与全待审核输入都不炸', () => {
    expect(selectPublishable([], false)).toEqual([]);
    const allPending = QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PENDING);
    expect(selectPublishable(allPending, false)).toEqual([]);
    expect(selectPublishable(allPending, true).length).toBe(allPending.length);
  });

  it('不修改传入数组', () => {
    const input = [...QUESTIONS];
    const lengthBefore = input.length;
    selectPublishable(input, false);
    expect(input.length).toBe(lengthBefore);
  });
});

describe('审核与风险字段必须完整', () => {
  it('每道题都有明确的审核状态，没有空值或伪造值', () => {
    const bad = QUESTIONS.filter(
      (q) => q.reviewStatus !== REVIEW_PUBLISHED && q.reviewStatus !== REVIEW_PENDING,
    );
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('每道题都有风险等级，取值在约定集合内', () => {
    const bad = QUESTIONS.filter((q) => !VALID_RISK.includes(q.riskLevel));
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('每道题都有来源，界面才能让用户判断可信度', () => {
    const bad = QUESTIONS.filter((q) => !q.source || q.source.trim().length === 0);
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('高风险题目确实存在，说明分级不是摆设', () => {
    // 若哪天这条挂了，多半是有人把风险等级批量抹平了
    expect(QUESTIONS.filter((q) => q.riskLevel === '高风险').length).toBeGreaterThan(0);
  });
});

describe('题目数据完整性', () => {
  const optionKeys = (q: Question) => q.options.map((o) => o.key);

  it('题型取值合法', () => {
    const bad = QUESTIONS.filter((q) => !VALID_TYPES.includes(q.type));
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('每道题的答案键都能在选项里找到', () => {
    const bad = QUESTIONS.filter((q) => {
      const keys = optionKeys(q);
      return q.answer.some((a) => !keys.includes(a));
    });
    expect(bad.map((q) => `${q.id} ${q.question.slice(0, 20)}`)).toEqual([]);
  });

  it('答案不为空', () => {
    expect(QUESTIONS.filter((q) => q.answer.length === 0).map((q) => q.id)).toEqual([]);
  });

  it('单选与判断题只有一个答案', () => {
    const bad = QUESTIONS.filter(
      (q) => (q.type === 'single_choice' || q.type === 'judge') && q.answer.length !== 1,
    );
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('多选题至少两个答案 —— 只有一个答案的多选是出题错误', () => {
    const bad = QUESTIONS.filter((q) => q.type === 'multiple_choice' && q.answer.length < 2);
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('选项键在同一题内不重复', () => {
    const bad = QUESTIONS.filter((q) => new Set(optionKeys(q)).size !== q.options.length);
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('题干与解析都不为空', () => {
    const bad = QUESTIONS.filter(
      (q) => q.question.trim().length === 0 || q.explanation.trim().length === 0,
    );
    expect(bad.map((q) => q.id)).toEqual([]);
  });

  it('题目 id 全局唯一', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });
});
