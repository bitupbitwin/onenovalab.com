'use client';

import { useState } from 'react';
import { newbornQuestions } from './newborn';

const groups = ['全部', ...new Set(newbornQuestions.map((q) => q.group))];

export function NewbornFAQ({ openBag }: { openBag: () => void }) {
  const [group, setGroup] = useState(groups[0]);
  const [query, setQuery] = useState('');
  const results = newbornQuestions.filter((q) =>
    (group === '全部' || group === q.group) && (q.title + q.answer).includes(query.trim()),
  );
  return (
    <section className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">从进产房到出院后</h2>
        <button type="button" className="text-sm underline" onClick={openBag}>去整理待产包 →</button>
      </div>
      <p className="text-muted text-sm">按常见疑问整理，展开可查看参考资料。供家庭提前了解，不计入自测成绩。个体护理与接种安排请咨询医护。</p>
      <input className="border-line-strong bg-surface rounded-xl border px-3 py-2" type="search"
        value={query} aria-label="搜索新生儿问答" placeholder="搜索喂奶、冲奶、侧睡、胎便、疫苗…"
        onChange={(e) => setQuery(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {groups.map((name) => <button key={name} type="button" onClick={() => setGroup(name)}
          aria-pressed={group === name} className={'rounded-full border px-3 py-2 text-sm ' +
            (group === name ? 'bg-fg text-canvas border-transparent' : 'border-line-strong')}>
          {name}
        </button>)}
      </div>
      <p role="status" className="text-muted text-xs">
        {results.length ? '共 ' + results.length + ' 个问题' : '没有匹配的问题，试试切换分类或缩短关键词。'}
      </p>
      {results.map(({ title, group, answer, source }) => (
        <details key={title} className="border-line bg-surface rounded-xl border px-3">
          <summary className="cursor-pointer py-2.5 text-[0.9375rem] font-medium">{title}</summary>
          <p className="my-3 text-sm leading-7">{answer}</p>
          <p className="text-muted text-xs leading-relaxed">{group} · <a target="_blank" rel="noreferrer" className="underline" href={source[1]}>{source[0]} ↗</a></p>
        </details>
      ))}
    </section>
  );
}
