'use client';

import { useEffect, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { itemKey, type Checklist, type ItemTag } from './checklists';

const t = messages.tools.freshParents;

/** 勾选状态只存在本浏览器，读写失败（隐私模式、禁用存储）时照常显示清单 */
const STORAGE_KEY = 'fresh-parents-checklist-v1';

function load(): Record<string, true> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, true>) : {};
  } catch {
    return {};
  }
}

function save(checked: Record<string, true>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
  } catch {
    /* 存不下也不影响本次使用 */
  }
}

export function PrepChecklist({ list }: { list: Checklist }) {
  const [checked, setChecked] = useState<Record<string, true>>({});
  const [onlyTodo, setOnlyTodo] = useState(false);

  // 首屏与服务端渲染一致，挂载后再读本地勾选
  useEffect(() => setChecked(load()), []);

  function toggle(key: string) {
    setChecked((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = true;
      save(next);
      return next;
    });
  }

  function reset() {
    if (!window.confirm(t.checklistResetConfirm.replace('{title}', list.title))) return;
    setChecked((prev) => {
      const next = { ...prev };
      for (const g of list.groups) for (const item of g.items) delete next[itemKey(g, item)];
      save(next);
      return next;
    });
  }

  const total = list.groups.reduce((n, g) => n + g.items.length, 0);
  const done = list.groups.reduce(
    (n, g) => n + g.items.filter((item) => checked[itemKey(g, item)]).length,
    0,
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-lg)] border p-5">
        <p className="text-sm leading-relaxed">{list.intro}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="on-numeric text-sm font-semibold">
            {t.checklistProgress.replace('{done}', String(done)).replace('{total}', String(total))}
          </p>
          <div
            className="bg-subtle h-2 min-w-32 flex-1 overflow-hidden rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            aria-label={t.checklistProgressLabel}
          >
            <div
              className="bg-impact h-full rounded-full transition-[width]"
              style={{ width: `${total ? (done / total) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={onlyTodo}
            onClick={() => setOnlyTodo((v) => !v)}
            className={[
              'inline-flex h-8 items-center rounded-[var(--radius-full)] border px-3 text-xs transition-colors',
              onlyTodo
                ? 'bg-fg text-canvas border-transparent font-medium'
                : 'border-line-strong text-muted hover:text-fg',
            ].join(' ')}
          >
            {t.checklistOnlyTodo}
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={done === 0}
            className="border-line-strong text-muted hover:text-fg inline-flex h-8 items-center rounded-[var(--radius-full)] border px-3 text-xs transition-colors disabled:opacity-50"
          >
            {t.checklistReset}
          </button>
        </div>
        <p className="text-muted text-xs leading-relaxed">{t.checklistNote}</p>
      </div>

      {list.groups.map((group) => {
        const groupDone = group.items.filter((item) => checked[itemKey(group, item)]).length;
        const visible = onlyTodo
          ? group.items.filter((item) => !checked[itemKey(group, item)])
          : group.items;
        return (
          <section
            key={group.id}
            className="border-line bg-surface rounded-[var(--radius-lg)] border p-5"
          >
            <header className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold">{group.title}</h3>
              <span className="on-numeric text-muted text-xs">
                {groupDone} / {group.items.length}
              </span>
            </header>
            {group.hint && <p className="text-muted mt-1 text-xs">{group.hint}</p>}

            {visible.length === 0 ? (
              <p className="text-muted mt-3 text-sm">{t.checklistGroupDone}</p>
            ) : (
              <ul className="mt-3 flex flex-col">
                {visible.map((item) => {
                  const key = itemKey(group, item);
                  const on = !!checked[key];
                  return (
                    <li key={key} className="border-line border-t first:border-t-0">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggle(key)}
                        className="flex w-full items-start gap-3 py-3 text-left"
                      >
                        <span
                          aria-hidden="true"
                          className={[
                            'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border text-xs',
                            on
                              ? 'bg-impact text-impact-contrast border-transparent'
                              : 'border-line-strong',
                          ].join(' ')}
                        >
                          {on ? '✓' : ''}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <span
                              className={[
                                'text-sm font-medium',
                                on ? 'text-muted line-through' : '',
                              ].join(' ')}
                            >
                              {item.name}
                            </span>
                            {item.tags?.map((tag) => <Tag key={tag} tag={tag} />)}
                          </span>
                          {item.note && (
                            <span className="text-muted text-xs leading-relaxed">{item.note}</span>
                          )}
                        </span>
                        {item.qty && (
                          <span className="on-numeric text-muted shrink-0 text-xs">{item.qty}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Tag({ tag }: { tag: ItemTag }) {
  const warn = tag === '慎买';
  return (
    <span
      className="rounded-[var(--radius-full)] border px-2 py-0.5 text-[0.6875rem]"
      style={{
        color: warn ? 'var(--on-color-warning)' : 'var(--on-color-text-muted)',
        borderColor: 'color-mix(in oklch, currentColor 40%, transparent)',
      }}
    >
      {tag}
    </span>
  );
}
