import type { ModelEntry } from './providers';

/**
 * 卡片展开状态的纯逻辑。
 *
 * 抽出来是因为「展开全部」的判定必须跟着**当前可见项**走，
 * 而这一点用集合大小是判不出来的：
 * 展开 5 张后筛选到 3 张（且是另外 3 张），`size >= rows.length` 会成立，
 * 按钮显示「收起全部」，但可见的 3 张一张都没展开 —— 这就是原来的 bug。
 */

/** 卡片的稳定标识：同一厂商可能有多个模型条目，只用 provider 会串在一起 */
export function entryKey(entry: ModelEntry): string {
  return `${entry.provider}::${entry.model}`;
}

/** 当前可见项是否**全部**已展开。判定只看可见项，不看集合大小 */
export function allVisibleExpanded(
  rows: readonly ModelEntry[],
  expanded: ReadonlySet<string>,
): boolean {
  return rows.length > 0 && rows.every((row) => expanded.has(entryKey(row)));
}

/**
 * 展开当前可见的全部项。
 * 不在可见范围内的既有展开状态**原样保留** —— 用户筛回去时不该发现自己之前的展开被清了。
 */
export function expandAllVisible(
  rows: readonly ModelEntry[],
  expanded: ReadonlySet<string>,
): ReadonlySet<string> {
  const next = new Set(expanded);
  for (const row of rows) next.add(entryKey(row));
  return next;
}

/** 收起当前可见的全部项。同样只动可见项 */
export function collapseAllVisible(
  rows: readonly ModelEntry[],
  expanded: ReadonlySet<string>,
): ReadonlySet<string> {
  const next = new Set(expanded);
  for (const row of rows) next.delete(entryKey(row));
  return next;
}

/** 单张卡片的展开/收起 */
export function toggleOne(key: string, expanded: ReadonlySet<string>): ReadonlySet<string> {
  const next = new Set(expanded);
  if (!next.delete(key)) next.add(key);
  return next;
}
