'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { generateQuestions } from './actions';
import type { SlimCategory } from './categories';

const t = messages.tools.deepQuestion;
const FAVORITES_KEY = 'on-dq-favorites';

/**
 * 深度提问。
 *
 * 界面上**没有任何 API 配置项、也没有模型选择** —— 服务商与型号由服务端环境变量固定，
 * 前端既不发送也无法覆盖（见 app/api/tools/deep-question/route.ts 顶部说明）。
 *
 * 题库留在服务端，客户端只拿到分类列表；题目一律经接口下发。
 * 服务端没配密钥时会自动返回本地题库，工具照常可用。
 */
export function DeepQuestionTool({ categories }: { categories: SlimCategory[] }) {
  const [activeId, setActiveId] = useState(categories[0]?.id ?? '');
  const [questions, setQuestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<'ai' | 'local' | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (raw) setFavorites(JSON.parse(raw) as string[]);
    } catch {
      /* 解析失败就当没有收藏，不打断使用 */
    }
  }, []);

  // 每次出题加一；快速切换分类时，只有最后一次请求能改界面，晚回来的旧分类结果直接丢弃
  const latest = useRef(0);

  const load = useCallback(async (categoryId: string, existing: string[]) => {
    const request = ++latest.current;
    setLoading(true);
    try {
      // Server Action：密钥与题库都在服务端，浏览器只收到题目
      const data = await generateQuestions({ categoryId, existing, count: 6 });
      if (request !== latest.current) return;
      setQuestions(data.questions);
      setSource(data.source);
    } catch {
      if (request !== latest.current) return;
      setQuestions([]);
      setSource(null);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeId) void load(activeId, []);
  }, [activeId, load]);

  function toggleFavorite(question: string) {
    setFavorites((prev) => {
      const next = prev.includes(question)
        ? prev.filter((x) => x !== question)
        : [question, ...prev];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next.slice(0, 200)));
      } catch {
        /* 配额满：静默 */
      }
      return next;
    });
  }

  async function copy(question: string) {
    try {
      await navigator.clipboard.writeText(question);
      setCopied(question);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* 剪贴板不可用时不做提示，避免打断 */
    }
  }

  const active = categories.find((c) => c.id === activeId);

  return (
    <div className="flex flex-col gap-6">
      {/* 分类 */}
      <nav aria-label={t.categoryLabel}>
        <ul className="flex flex-wrap gap-2">
          {categories.map((category) => {
            const on = category.id === activeId;
            return (
              <li key={category.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setActiveId(category.id)}
                  className={[
                    'inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-full)] border px-3.5 text-sm transition-colors',
                    on
                      ? 'bg-fg text-canvas border-transparent font-medium'
                      : 'border-line-strong text-muted hover:text-fg',
                  ].join(' ')}
                >
                  <span aria-hidden="true">{category.emoji}</span>
                  {category.name}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void load(activeId, questions)}
          disabled={loading}
          className="bg-impact text-impact-contrast on-impact-target inline-flex h-10 items-center rounded-[var(--radius-md)] px-5 text-sm font-semibold disabled:opacity-60"
        >
          {loading ? t.loading : t.nextBatch}
        </button>

        {source && (
          <span className="on-numeric text-muted text-xs">
            {source === 'ai' ? t.sourceAi : t.sourceLocal}
          </span>
        )}
      </div>

      {/* 题目 */}
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {questions.map((question) => {
          const faved = favorites.includes(question);
          return (
            <li
              key={question}
              className="border-line bg-surface flex flex-col gap-3 rounded-[var(--radius-lg)] border p-5"
            >
              <p className="flex-1 leading-relaxed">{question}</p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleFavorite(question)}
                  aria-pressed={faved}
                  className={[
                    'text-xs font-medium transition-colors',
                    faved ? 'text-brand' : 'text-muted hover:text-fg',
                  ].join(' ')}
                >
                  {faved ? t.favorited : t.favorite}
                </button>
                <button
                  type="button"
                  onClick={() => void copy(question)}
                  className="text-muted hover:text-fg text-xs transition-colors"
                >
                  {copied === question ? t.copied : t.copy}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {questions.length === 0 && !loading && (
        <p className="border-line text-muted rounded-[var(--radius-lg)] border border-dashed p-10 text-center text-sm">
          {t.empty}
        </p>
      )}

      {/* 收藏夹 */}
      {favorites.length > 0 && (
        <section className="border-line border-t pt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold">
              {t.favorites}
              <span className="on-numeric text-muted ml-2 text-xs">{favorites.length}</span>
            </h2>
            <button
              type="button"
              onClick={() => {
                setFavorites([]);
                try {
                  localStorage.removeItem(FAVORITES_KEY);
                } catch {
                  /* 忽略 */
                }
              }}
              className="text-muted hover:text-fg text-xs transition-colors"
            >
              {t.clearFavorites}
            </button>
          </div>
          <ul className="mt-4 flex flex-col gap-2">
            {favorites.map((question) => (
              <li
                key={question}
                className="border-line bg-subtle flex items-start gap-3 rounded-[var(--radius-sm)] border px-4 py-3 text-sm"
              >
                <span className="flex-1">{question}</span>
                <button
                  type="button"
                  onClick={() => toggleFavorite(question)}
                  aria-label={t.removeFavorite}
                  className="text-muted hover:text-fg shrink-0"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-muted text-xs leading-relaxed">
        {active ? t.principleHint.replace('{name}', active.name) : ''} {t.privacyNote}
      </p>
    </div>
  );
}
