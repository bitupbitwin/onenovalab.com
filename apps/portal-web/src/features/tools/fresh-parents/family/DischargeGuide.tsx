import { useState } from 'react';
import { BookHeart, ChevronDown, Search, ShieldAlert } from 'lucide-react';
import type { Handbook } from './data';

type Props = {
  handbook: Handbook;
  checks: Record<string, boolean>;
  disabled: boolean;
  toggle: (id: string) => void;
};

export function DischargeGuide({ handbook: { pages, emergency }, checks, disabled, toggle }: Props) {
  const [active, select] = useState(0);
  const [query, search] = useState('');
  const term = query.trim().toLowerCase();
  const matches = (...parts: string[]) => parts.join(' ').toLowerCase().includes(term);
  const results = pages.flatMap((page, index) => {
    if (!term) return index === active ? [page] : [];
    if (matches(page.title, page.label, page.intro)) return [page];
    const sections = page.sections.filter(
      (s) => matches(s.title, s.meta) || s.rows.some(([title, body]) => matches(title, body)),
    );
    return sections.length ? [{ ...page, sections }] : [];
  });
  const urgent =
    !!term &&
    (matches(emergency.title, emergency.meta) || emergency.rows.some(([title, body]) => matches(title, body)));

  return (
    <div className="guide">
      <div className="guide-heading">
        <h1>
          <BookHeart />
          出院手册
        </h1>
        <label className="guide-search">
          <Search />
          <input
            type="search"
            aria-label="搜索全部手册"
            placeholder="搜索全部手册"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <p>家庭整理记录，仅供核对。用药及复查以医生确认的方案为准，紧急情况立即就医。</p>
      <details className="guide-urgent" open={urgent}>
        <summary>
          <ShieldAlert />
          {emergency.title}
          <ChevronDown />
        </summary>
        {emergency.rows.map(([label, body]) => (
          <p key={label}>
            <strong>{label}</strong>
            {body}
          </p>
        ))}
      </details>
      <div className="guide-layout">
        <div className="guide-index" role="group" aria-label="手册目录">
          {pages.map(({ label }, i) => (
            <button
              key={label}
              aria-pressed={!term && i === active}
              onClick={() => {
                search('');
                select(i);
              }}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              {label}
            </button>
          ))}
        </div>
        <div className="guide-content">
          {term && (
            <div className="guide-results" role="status">
              {results.length || urgent ? '显示相关章节，保留完整上下文' : '没有找到相关内容'}
              <button className="link" onClick={() => search('')}>
                清空搜索
              </button>
            </div>
          )}
          {results.map((page) => (
            <article key={page.title}>
              <h2>{page.title}</h2>
              <p>{page.intro}</p>
              {page.sections.map((section) => (
                <section key={section.title} className={'guide-section ' + (section.tone || '')}>
                  <div>
                    <h3>{section.title}</h3>
                    <small>{section.meta}</small>
                  </div>
                  {section.rows.map(([label, body, key]) => {
                    const id = 'guide:' + key;
                    const text = (
                      <>
                        <strong>{label}</strong>
                        {body}
                      </>
                    );
                    return section.checklist && key ? (
                      <label key={key}>
                        <input type="checkbox" disabled={disabled} checked={!!checks[id]} onChange={() => toggle(id)} />
                        <span>{text}</span>
                      </label>
                    ) : (
                      <p key={label}>{text}</p>
                    );
                  })}
                </section>
              ))}
            </article>
          ))}
          <div className="guide-sources">
            {[
              [
                '上海市医保局 · 居民医保实施细则',
                'https://www.shanghai.gov.cn/gwk/search/content/b34a4573b2df4032bbdc9a97876b3d99',
              ],
              ['CDC · 产后警示信号', 'https://www.cdc.gov/hearher/maternal-warning-signs/'],
              ['NHS · 新生儿黄疸', 'https://www.nhs.uk/conditions/jaundice-in-babies/'],
            ].map(([label, url]) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {label} ↗
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
