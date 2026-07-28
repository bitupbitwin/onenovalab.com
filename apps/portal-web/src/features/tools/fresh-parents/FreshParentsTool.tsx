'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { startSession, type SessionMode, type SessionQuestion } from './actions';

const t = messages.tools.freshParents;

/**
 * 新手父母：题库练习 + 模拟考试。
 *
 * 练习模式每题作答后立刻给对错与解析；考试模式答完一次性出成绩与逐题回顾。
 *
 * ⚠ 每道题都会显示它的**审核状态**与**来源**，高风险题另有标记。
 * 这不是装饰 —— 题库里 155 题为待审核、41 题为高风险（新生儿护理、
 * 常见疾病、家庭急救），用户有权知道自己看的是什么。
 */
export function FreshParentsTool({
  categories,
  total,
  reviewed,
}: {
  categories: string[];
  total: number;
  reviewed: number;
}) {
  const [mode, setMode] = useState<SessionMode>('practice');
  const [category, setCategory] = useState('all');
  const [reviewedOnly, setReviewedOnly] = useState(false);
  const [questions, setQuestions] = useState<SessionQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(false);

  const begin = useCallback(async () => {
    setLoading(true);
    try {
      const list = await startSession({ mode, category, reviewedOnly });
      setQuestions(list);
      setIndex(0);
      setPicked([]);
      setAnswers({});
      setRevealed(false);
      setFinished(false);
    } finally {
      setLoading(false);
    }
  }, [mode, category, reviewedOnly]);

  useEffect(() => {
    void begin();
  }, [begin]);

  const current = questions[index];
  const isMulti = current?.type === 'multiple_choice';

  function toggle(key: string) {
    if (revealed) return;
    setPicked((prev) =>
      isMulti ? (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]) : [key],
    );
  }

  function submit() {
    if (!current || picked.length === 0) return;
    setAnswers((prev) => ({ ...prev, [current.id]: picked }));
    if (mode === 'practice') {
      setRevealed(true);
    } else {
      next({ ...answers, [current.id]: picked });
    }
  }

  function next(latest = answers) {
    if (index + 1 >= questions.length) {
      setAnswers(latest);
      setFinished(true);
      return;
    }
    setIndex((i) => i + 1);
    setPicked([]);
    setRevealed(false);
  }

  const score = useMemo(() => {
    if (!finished) return null;
    let right = 0;
    for (const q of questions) {
      const given = answers[q.id] ?? [];
      if (given.length === q.answer.length && given.every((k) => q.answer.includes(k))) right += 1;
    }
    return { right, total: questions.length };
  }, [finished, questions, answers]);

  return (
    <div className="flex flex-col gap-6">
      {/* 医疗免责 —— 育儿内容必须放在最前面，不折叠 */}
      <p
        className="rounded-[var(--radius-md)] border px-4 py-3 text-[0.8125rem] leading-relaxed"
        style={{
          borderColor: 'color-mix(in oklch, var(--on-color-warning) 45%, transparent)',
          color: 'var(--on-color-text)',
        }}
      >
        {t.disclaimer}
      </p>

      {/* 设置 */}
      <div className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-lg)] border p-5">
        <div className="flex flex-wrap gap-6">
          <Group legend={t.modeLabel}>
            <Chip on={mode === 'practice'} onClick={() => setMode('practice')}>
              {t.modePractice}
            </Chip>
            <Chip on={mode === 'exam'} onClick={() => setMode('exam')}>
              {t.modeExam}
            </Chip>
          </Group>

          <Group legend={t.reviewLabel}>
            <Chip on={!reviewedOnly} onClick={() => setReviewedOnly(false)}>
              {t.reviewAll}
            </Chip>
            <Chip on={reviewedOnly} onClick={() => setReviewedOnly(true)}>
              {t.reviewOnly}
            </Chip>
          </Group>
        </div>

        <label className="flex max-w-xs flex-col gap-1.5">
          <span className="text-sm font-medium">{t.categoryLabel}</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border-line-strong bg-surface h-10 rounded-[var(--radius-sm)] border px-2 text-sm"
          >
            <option value="all">{t.allCategories}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <p className="on-numeric text-muted text-xs">
          {t.bankMeta.replace('{total}', String(total)).replace('{reviewed}', String(reviewed))}
        </p>
      </div>

      {loading && <p className="text-muted text-sm">{t.loading}</p>}

      {/* 成绩 */}
      {finished && score && (
        <div className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-lg)] border p-6">
          <h2 className="text-base font-semibold">{t.resultTitle}</h2>
          <p className="on-numeric text-3xl font-bold">
            {score.right}
            <span className="text-muted text-lg"> / {score.total}</span>
          </p>
          <button
            type="button"
            onClick={() => void begin()}
            className="bg-impact text-impact-contrast on-impact-target inline-flex h-10 w-fit items-center rounded-[var(--radius-md)] px-5 text-sm font-semibold"
          >
            {t.restart}
          </button>

          <ol className="border-line mt-2 flex flex-col gap-4 border-t pt-4">
            {questions.map((q, i) => {
              const given = answers[q.id] ?? [];
              const ok = given.length === q.answer.length && given.every((k) => q.answer.includes(k));
              return (
                <li key={q.id} className="flex flex-col gap-1.5 text-sm">
                  <span className="flex items-baseline gap-2">
                    <span className="on-numeric text-muted text-xs">{i + 1}</span>
                    <span style={{ color: ok ? 'var(--on-color-success)' : 'var(--on-color-danger)' }}>
                      {ok ? t.right : t.wrong}
                    </span>
                    <span className="flex-1">{q.question}</span>
                  </span>
                  <span className="on-numeric text-muted pl-6 text-xs">
                    {t.correctAnswer}
                    {q.answer.join('、')}
                    {given.length > 0 && ` · ${t.yourAnswer}${given.join('、')}`}
                  </span>
                  <span className="text-muted pl-6 text-xs leading-relaxed">{q.explanation}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* 答题 */}
      {!finished && current && (
        <div className="border-line bg-surface flex flex-col gap-5 rounded-[var(--radius-lg)] border p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="on-numeric text-muted text-xs">
              {index + 1} / {questions.length}
            </span>
            <Meta text={current.category} />
            <Meta text={current.stage} />
            {current.riskLevel === '高风险' || current.riskLevel === '紧急' ? (
              <Meta text={current.riskLevel} tone="warn" />
            ) : null}
            <Meta
              text={current.reviewStatus}
              tone={current.reviewStatus === '已发布' ? 'ok' : undefined}
            />
          </div>

          <h2 className="text-lg leading-relaxed font-medium">{current.question}</h2>
          {isMulti && <p className="text-muted -mt-3 text-xs">{t.multiHint}</p>}

          <ul className="flex flex-col gap-2">
            {current.options.map((option) => {
              const chosen = picked.includes(option.key);
              const correct = current.answer.includes(option.key);
              const showState = revealed && (chosen || correct);
              return (
                <li key={option.key}>
                  <button
                    type="button"
                    onClick={() => toggle(option.key)}
                    disabled={revealed}
                    aria-pressed={chosen}
                    className={[
                      'flex w-full items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-left text-sm transition-colors',
                      chosen && !revealed
                        ? 'border-brand-figure text-fg'
                        : 'border-line-strong text-fg hover:border-brand-figure',
                    ].join(' ')}
                    style={
                      showState
                        ? {
                            borderColor: correct
                              ? 'var(--on-color-success)'
                              : 'var(--on-color-danger)',
                          }
                        : undefined
                    }
                  >
                    <span className="on-numeric text-muted shrink-0">{option.key}</span>
                    <span className="flex-1">{option.text}</span>
                    {showState && (
                      <span
                        className="shrink-0 text-xs"
                        style={{
                          color: correct ? 'var(--on-color-success)' : 'var(--on-color-danger)',
                        }}
                      >
                        {correct ? t.right : t.wrong}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {revealed && (
            <div className="border-line flex flex-col gap-2 border-t pt-4">
              <p className="text-sm leading-relaxed">{current.explanation}</p>
              <p className="on-numeric text-muted text-xs">
                {t.sourceLabel}
                {current.source}
              </p>
            </div>
          )}

          <div className="flex gap-3">
            {!revealed ? (
              <button
                type="button"
                onClick={submit}
                disabled={picked.length === 0}
                className="bg-impact text-impact-contrast on-impact-target inline-flex h-10 items-center rounded-[var(--radius-md)] px-5 text-sm font-semibold disabled:opacity-50"
              >
                {mode === 'practice' ? t.check : t.nextQuestion}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => next()}
                className="bg-impact text-impact-contrast on-impact-target inline-flex h-10 items-center rounded-[var(--radius-md)] px-5 text-sm font-semibold"
              >
                {index + 1 >= questions.length ? t.finish : t.nextQuestion}
              </button>
            )}
          </div>
        </div>
      )}

      {!loading && questions.length === 0 && (
        <p className="border-line text-muted rounded-[var(--radius-lg)] border border-dashed p-10 text-center text-sm">
          {t.empty}
        </p>
      )}
    </div>
  );
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex gap-2">{children}</div>
    </fieldset>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={[
        'inline-flex h-8 items-center rounded-[var(--radius-full)] border px-3 text-xs transition-colors',
        on
          ? 'bg-fg text-canvas border-transparent font-medium'
          : 'border-line-strong text-muted hover:text-fg',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

function Meta({ text, tone }: { text: string; tone?: 'warn' | 'ok' }) {
  const color =
    tone === 'warn'
      ? 'var(--on-color-warning)'
      : tone === 'ok'
        ? 'var(--on-color-success)'
        : 'var(--on-color-text-muted)';
  return (
    <span
      className="on-numeric rounded-[var(--radius-full)] border px-2 py-0.5 text-[0.6875rem]"
      style={{ color, borderColor: 'color-mix(in oklch, currentColor 40%, transparent)' }}
    >
      {text}
    </span>
  );
}
