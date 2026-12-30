import { useState } from 'react';
import { BookHeart, ChevronDown, Search, ShieldAlert, PencilLine, Plus, Check } from 'lucide-react';
import type { Handbook } from './data';
import { GuideEditor, type GuideTarget, type SaveGuide } from './GuideEditor';

type Props = {
  handbook: Handbook;
  change: SaveGuide;
  checks: Record<string, boolean>;
  disabled: boolean;
  toggle: (id: string) => void;
};

export function DischargeGuide({ handbook, checks, disabled, toggle, change }: Props) {
  const { pages, emergency } = handbook;
  const [managing, manage] = useState(false);
  const [target, edit] = useState<GuideTarget>();
  const action = (label: string, dest: GuideTarget, context = '') =>
    managing && (
      <button
        className="guide-action"
        aria-label={context ? label + ' · ' + context : label}
        disabled={disabled}
        onClick={() => edit(dest)}
      >
        {label.startsWith('新增') ? <Plus /> : <PencilLine />}
        {label}
      </button>
    );
  const [active, select] = useState(0);
  const [query, search] = useState('');
  const term = query.trim().toLowerCase();
  const matches = (...parts: string[]) => parts.join(' ').toLowerCase().includes(term);
  const results = pages.flatMap((page, index) => {
    const result = { page, index, sections: page.sections };
    if (!term) return index === active ? [result] : [];
    if (matches(page.title, page.label, page.intro)) return [result];
    const sections = page.sections.filter(
      (s) => matches(s.title, s.meta) || s.rows.some(([title, body]) => matches(title, body)),
    );
    return sections.length ? [{ ...result, sections }] : [];
  });
  const urgent =
    !!term &&
    (matches(emergency.title, emergency.meta) ||
      emergency.rows.some(([title, body]) => matches(title, body)));

  return (
    <div className="guide">
      <div className="guide-heading">
        <h1>
          <BookHeart />
          出院手册
        </h1>
        <button
          className={managing ? 'primary' : 'outlined'}
          aria-pressed={managing}
          disabled={disabled && !managing}
          onClick={() => manage(!managing)}
        >
          {managing ? <Check /> : <PencilLine />}
          {managing ? '完成管理' : '管理手册'}
        </button>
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
        {managing && (
          <div className="guide-tools">
            {action('编辑提醒标题', { kind: '提醒标题' })}
            {action('新增就医提醒', { kind: '就医提醒', row: emergency.rows.length })}
          </div>
        )}
        {emergency.meta && <small>{emergency.meta}</small>}
        {emergency.rows.map(([label, body], row) => (
          <p key={row}>
            <strong>{label}</strong>
            <span className="guide-text">{body}</span>
            {action('编辑提醒', { kind: '就医提醒', row }, label)}
          </p>
        ))}
      </details>
      <div className="guide-layout">
        <div className="guide-index" role="group" aria-label="手册目录">
          {pages.map(({ label }, i) => (
            <button
              key={i}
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
          {action('新增章节', { kind: '章节', page: pages.length })}
        </div>
        <div className="guide-content">
          {!pages.length && !term && (
            <p>暂无章节。{managing ? '点击「新增章节」开始记录。' : '点击「管理手册」添加章节。'}</p>
          )}
          {term && (
            <div className="guide-results" role="status">
              {results.length || urgent ? '显示相关章节，保留完整上下文' : '没有找到相关内容'}
              <button className="link" onClick={() => search('')}>
                清空搜索
              </button>
            </div>
          )}
          {results.map(({ page, index, sections }) => (
            <article key={index}>
              <div className="guide-tools">
                <h2>{page.title}</h2>
                {action('编辑章节', { kind: '章节', page: index }, page.title)}
                {action('新增小节', { kind: '小节', page: index, section: page.sections.length }, page.title)}
              </div>
              {page.intro && <p className="guide-text">{page.intro}</p>}
              {!sections.length && <p>本章还没有小节。</p>}
              {sections.map((section) => {
                const position = { page: index, section: page.sections.indexOf(section) };
                return (
                  <section key={position.section} className={'guide-section ' + (section.tone || '')}>
                    <div>
                      <h3>{section.title}</h3>
                      {section.meta && <small>{section.meta}</small>}
                      {managing && (
                        <div className="guide-tools">
                          {action('编辑小节', { kind: '小节', ...position }, section.title)}
                          {action(
                            '新增条目',
                            { kind: '条目', ...position, row: section.rows.length },
                            section.title,
                          )}
                        </div>
                      )}
                    </div>
                    {!section.rows.length && <p>暂无条目</p>}
                    {section.rows.map(([label, body, key], row) => {
                      const id = 'guide:' + key;
                      const text = (
                        <>
                          <strong>{label}</strong>
                          <span className="guide-text">{body}</span>
                        </>
                      );
                      return (
                        <div key={key ?? row} className="guide-row">
                          {section.checklist && key ? (
                            <label>
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={!!checks[id]}
                                onChange={() => toggle(id)}
                              />
                              <span>{text}</span>
                            </label>
                          ) : (
                            <p>{text}</p>
                          )}
                          {action('编辑条目', { kind: '条目', ...position, row }, label)}
                        </div>
                      );
                    })}
                  </section>
                );
              })}
            </article>
          ))}
          <div className="guide-sources">
            {[
              [
                '上海市医保局 · 居民医保实施细则',
                'https://www.shanghai.gov.cn/gwk/search/content/b34a4573b2df4032bbdc9a97876b3d99',
              ],
              [
                '北京妇产医院 · 产后康复与就医提醒',
                'https://www.bjfsh.gov.cn/ztzx/2025/fsqganx/yxsy/cr/202503/t20250305_40086578.shtml',
              ],
              [
                '北京佑安医院 · 新生儿黄疸护理',
                'https://wjw.beijing.gov.cn/jyt2023/jytjksh/202506/t20250606_4107800.html',
              ],
            ].map(([label, url]) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {label} ↗
              </a>
            ))}
          </div>
        </div>
      </div>
      {target && (
        <GuideEditor
          guide={handbook}
          checks={checks}
          disabled={disabled}
          target={target}
          close={() => edit(undefined)}
          save={(next, updated) => {
            const error = change(next, updated);
            if (error) return error;
            if ('page' in target) {
              select(Math.max(0, Math.min(target.page, next.pages.length - 1)));
              search('');
            }
            edit(undefined);
          }}
        />
      )}
    </div>
  );
}
