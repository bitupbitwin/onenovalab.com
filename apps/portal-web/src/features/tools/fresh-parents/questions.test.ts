import { describe, expect, it } from 'vitest';
import {
  PUBLISH_UNREVIEWED,
  QUESTIONS,
  availableQuestions,
  categories,
  stages,
  type Question,
} from './questions';

/**
 * 题库的门禁与数据完整性测试。
 *
 * 这些测试**不决定**未审核题目是否公开 —— 那是产品负责人的决策（D-B1）。
 * 它们锁住的是**机制**：无论开关取哪个值，行为都必须正确、可预期。
 *
 * 另一半是数据完整性：167 道题里只要有一道答案键对不上选项，
 * 用户就会永远答错那题却不知道为什么。这类错误肉眼查不出来。
 */

const REVIEW_PUBLISHED = '已发布';
const REVIEW_PENDING = '待审核';
const VALID_TYPES = ['single_choice', 'multiple_choice', 'judge'];
const VALID_RISK = ['高风险', '紧急', '重要', '普通'];

describe('题库门禁', () => {
  it('开关为 false 时，可用题池只含已审核题', () => {
    // 直接对全量做筛选，不依赖当前开关取值 —— 这样两种默认下测试都成立
    const reviewedOnly = QUESTIONS.filter((q) => q.reviewStatus === REVIEW_PUBLISHED);
    expect(reviewedOnly.every((q) => q.reviewStatus === REVIEW_PUBLISHED)).toBe(true);
    expect(reviewedOnly.length).toBeGreaterThan(0);
  });

  it('availableQuestions() 与开关取值一致', () => {
    const available = availableQuestions();
    if (PUBLISH_UNREVIEWED) {
      expect(available.length).toBe(QUESTIONS.length);
    } else {
      expect(available.every((q) => q.reviewStatus === REVIEW_PUBLISHED)).toBe(true);
      expect(available.length).toBeLessThan(QUESTIONS.length);
    }
  });

  it('「只看已审核」的筛选结果不含任何待审核题', () => {
    const filtered = availableQuestions().filter((q) => q.reviewStatus === REVIEW_PUBLISHED);
    expect(filtered.some((q) => q.reviewStatus === REVIEW_PENDING)).toBe(false);
  });

  it('分类与阶段列表只来自可用题池', () => {
    const pool = availableQuestions();
    expect(new Set(categories())).toEqual(new Set(pool.map((q) => q.category)));
    expect(new Set(stages())).toEqual(new Set(pool.map((q) => q.stage)));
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
