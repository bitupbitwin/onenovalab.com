'use client';

import { useMemo, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import {
  DATA_AS_OF,
  hasOpenWeights,
  matchesMultimodal,
  matchesOpenness,
  MODEL_ENTRIES,
  type ModelEntry,
  type SourceLink,
} from './providers';
import {
  allVisibleExpanded,
  collapseAllVisible,
  entryKey,
  expandAllVisible,
  toggleOne,
} from './expansion';

const t = messages.tools.aiModelHub;

type OpennessFilter = 'all' | '开源' | '闭源';
type MultimodalFilter = 'all' | '是' | '否';
type RegionFilter = 'all' | '国内' | '国外';

export function AIModelHubTool() {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<RegionFilter>('all');
  const [openness, setOpenness] = useState<OpennessFilter>('all');
  const [multimodal, setMultimodal] = useState<MultimodalFilter>('all');
  /*
   * 展开状态用集合而不是单值：多张卡片可以同时展开并保持常驻。
   * 这个工具的用法就是横向对比几家厂商的计价与能力 ——
   * 点开下一张就收起上一张，等于强迫用户靠记忆比对。
   */
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());

  function toggleExpanded(key: string) {
    setExpanded((prev) => toggleOne(key, prev));
  }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MODEL_ENTRIES.filter((e) => {
      if (region !== 'all' && e.region !== region) return false;
      if (openness !== 'all' && !matchesOpenness(e, openness)) return false;
      if (multimodal !== 'all' && !matchesMultimodal(e, multimodal)) return false;
      if (!q) return true;
      return (
        e.provider.toLowerCase().includes(q) ||
        e.model.toLowerCase().includes(q) ||
        e.features.toLowerCase().includes(q)
      );
    });
  }, [query, region, openness, multimodal]);

  return (
    <div className="flex flex-col gap-3">
      <p className="border-line bg-surface text-muted rounded-[var(--radius-md)] border px-3 py-2 text-sm">
        {t.worldPrompt}{' '}
        <a
          href={t.worldHref}
          target="_blank"
          rel="noopener"
          className="text-brand font-medium hover:underline"
        >
          {t.worldLink}
          <span aria-hidden="true"> ↗</span>
        </a>
      </p>

      {/* 筛选 */}
      <div className="grid gap-2 lg:grid-cols-[minmax(14rem,1fr)_auto] lg:gap-x-6">
        <label className="flex max-w-md flex-col gap-1.5">
          <span className="text-sm font-medium">{t.searchLabel}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchHint}
            className="border-line-strong bg-surface h-11 rounded-[var(--radius-md)] border px-3 text-sm"
          />
        </label>

        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <ChipGroup
            legend={t.regionLabel}
            value={region}
            onChange={setRegion}
            options={[
              { value: 'all', label: t.all },
              { value: '国内', label: t.regionDomestic },
              { value: '国外', label: t.regionOverseas },
            ]}
          />
          <ChipGroup
            legend={t.opennessLabel}
            value={openness}
            onChange={setOpenness}
            options={[
              { value: 'all', label: t.all },
              { value: '开源', label: t.openSource },
              { value: '闭源', label: t.closedSource },
            ]}
          />
          <ChipGroup
            legend={t.multimodalLabel}
            value={multimodal}
            onChange={setMultimodal}
            options={[
              { value: 'all', label: t.all },
              { value: '是', label: t.yes },
              { value: '否', label: t.no },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:col-span-2">
          <p className="on-numeric text-muted text-xs">
            {rows.length} / {MODEL_ENTRIES.length} {t.countSuffix} · {t.asOf} {DATA_AS_OF}
          </p>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setExpanded((prev) =>
                  allVisibleExpanded(rows, prev)
                    ? collapseAllVisible(rows, prev)
                    : expandAllVisible(rows, prev),
                )
              }
              className="text-brand text-xs font-medium hover:underline"
            >
              {allVisibleExpanded(rows, expanded) ? t.collapseAll : t.expandAll}
            </button>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="border-line text-muted rounded-[var(--radius-lg)] border border-dashed p-10 text-center text-sm">
          {t.empty}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((entry) => (
            <li key={entryKey(entry)}>
              <EntryCard
                entry={entry}
                open={expanded.has(entryKey(entry))}
                onToggle={() => toggleExpanded(entryKey(entry))}
              />
            </li>
          ))}
        </ul>
      )}

      <p className="text-muted text-xs leading-relaxed">{t.disclaimer}</p>
    </div>
  );
}

function EntryCard({
  entry,
  open,
  onToggle,
}: {
  entry: ModelEntry;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <article className="border-line bg-surface flex h-full flex-col gap-1.5 rounded-xl border p-3">
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 [overflow-wrap:anywhere]">
          <h3 className="text-base font-semibold">{entry.provider}</h3>
          <p className="on-numeric text-muted text-xs">{entry.model}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Tag text={entry.region} />
          <Tag text={entry.openness} tone={hasOpenWeights(entry) ? 'brand' : undefined} />
          {matchesMultimodal(entry, '是') && <Tag text={t.multimodalTag} />}
        </div>
      </div>

      <p className="text-muted flex-1 text-[0.8125rem] leading-relaxed">{entry.features}</p>

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="text-brand min-h-7 self-start text-xs font-medium hover:underline"
      >
        {open ? t.collapse : t.expand}
      </button>

      {open && (
        <dl className="border-line flex flex-col gap-2 border-t pt-3 text-xs">
          <Row label={t.apiPrice} value={entry.apiPriceNote} />
          <Row label={t.subscriptionPrice} value={entry.subscriptionPriceNote} />
          <Row label={t.cliAgent} value={entry.cliAgentSupport} />
          <Row label={t.plugin} value={entry.pluginSupport} />

          <div className="mt-1 flex flex-col gap-1.5">
            <dt className="text-muted">{t.verify}</dt>
            <dd className="flex flex-col gap-1">
              {entry.officialUrl && (
                <ExternalLink link={{ url: entry.officialUrl, label: t.official }} />
              )}
              {dedupe([...entry.sources, ...entry.pricingSources]).map((link) => (
                <ExternalLink key={link.url} link={link} />
              ))}
            </dd>
          </div>
        </dl>
      )}
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="text-muted w-20 shrink-0">{label}</dt>
      <dd className="min-w-0 flex-1 [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

/** 同一个网址可能同时出现在 sources 与 pricingSources 里，去重后再渲染 */
function dedupe(links: readonly SourceLink[]): SourceLink[] {
  const seen = new Set<string>();
  return links.filter((l) => (seen.has(l.url) ? false : (seen.add(l.url), true)));
}

function ExternalLink({ link }: { link: SourceLink }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noreferrer nofollow"
      title={link.url}
      className="text-brand on-numeric w-fit max-w-full [overflow-wrap:anywhere] hover:underline"
    >
      {link.label}
      <span aria-hidden="true"> ↗</span>
    </a>
  );
}

function Tag({ text, tone }: { text: string; tone?: 'brand' }) {
  return (
    <span
      className={[
        'border-line on-numeric rounded-[var(--radius-full)] border px-2 py-0.5 text-[0.6875rem]',
        tone === 'brand' ? 'text-brand' : 'text-muted',
      ].join(' ')}
    >
      {text}
    </span>
  );
}

function ChipGroup<T extends string>({
  legend,
  value,
  onChange,
  options,
}: {
  legend: string;
  value: T;
  onChange: (v: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={[
                'inline-flex h-8 items-center rounded-[var(--radius-full)] border px-3 text-xs transition-colors',
                on
                  ? 'bg-fg text-canvas border-transparent font-medium'
                  : 'border-line-strong text-muted hover:text-fg',
              ].join(' ')}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
