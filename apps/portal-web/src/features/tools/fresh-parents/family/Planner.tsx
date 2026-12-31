'use client';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Route,
  Columns2,
  ListChecks,
  NotebookPen,
  ChevronDown,
  ChevronRight,
  MapPin,
  CalendarDays,
  PencilLine,
  FileText,
  Check,
  Plus,
  BookOpen,
  CloudCheck,
  ExternalLink,
  Info,
  TriangleAlert,
  House,
  CloudUpload,
  ReceiptText,
  BookHeart,
} from 'lucide-react';
import {
  compute,
  fmt,
  today,
  sources,
  type Plan,
  type Task,
  type Step,
  type Entry,
  type Family,
} from './model';
import { Dialog, FamilyForm, EntryForm, names, type Kind } from './forms';
import Compare from './compare';
import BriefPanel from './brief-panel';
import { Ledger } from './ledger-view';
import { classify } from './ledger';
import { validateFamily, type Backup } from './data';
import { DischargeGuide } from './DischargeGuide';
import { saveFamily, OwnerApiError } from '@/features/owner/api';
import type { Session } from './FamilyGate';
import Image from 'next/image';
const pages = ['规划总览', '成长时间线', '方案对比', '行动清单', '家庭备注', '住院账本', '出院手册'];
const compact = ['总览', '时间线', '对比', '行动', '备注', '账本', '手册'];
const icons = [LayoutDashboard, Route, Columns2, ListChecks, NotebookPen, ReceiptText, BookHeart];
const tags: Record<string, string> = {
  已完成: 'green',
  已确认信息: 'green',
  已确认: 'green',
  待办理: 'orange',
  进行中: 'orange',
  待核实信息: 'orange',
  待核实: 'orange',
  户口办理: 'orange',
  购房计划: 'blue',
  居住信息: 'green',
  入学准备: 'purple',
  可能影响: 'blue',
  规划中: 'blue',
};
function Tag({ s }: { s: string }) {
  return <span className={'tag ' + (tags[s] || 'gray')}>{s}</span>;
}
type Modal = 'summary' | 'family' | 'sources' | 'step' | 'task' | 'entry' | 'menu' | 'export' | null;
function Sources({ ids = sources.map((_, i) => i) }: { ids?: number[] }) {
  return (
    <div>
      {ids.map((i) => (
        <a className="source" target="_blank" rel="noopener noreferrer" key={i} href={sources[i]![2]}>
          <b>
            {sources[i]![0]}
            <ExternalLink size={15} />
          </b>
          <p>{sources[i]![1]}</p>
        </a>
      ))}
    </div>
  );
}
const noteDefault = { title: '', id: '', body: '', group: '', date: '', status: '' };
export default function Planner({ session }: { session: Session }) {
  const [snapshot, set] = useState<Backup>(session.data),
    { plan, statement, handbook = session.handbook } = snapshot,
    [page, setPage] = useState(0),
    [modal, show] = useState<Modal>(null);
  const [busy, status] = useState('synced'),
    [toast, say] = useState(''),
    [section, tab] = useState(0),
    [task, choose] = useState<Task>(),
    [step, select] = useState<Step>();
  const [entry, record] = useState<Entry>(noteDefault),
    [kind, which] = useState<Kind>('notes'),
    [filter, filterBy] = useState('全部');
  const rev = useRef(session.version),
    locked = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    pending = useRef<Backup | null>(null);
  const ledger = classify(statement, plan.mealChoices);
  const date = today();
  function backup() {
    const body = JSON.stringify({ ...snapshot, handbook });
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    a.href = url;
    a.download = '小家计划-私人备份-' + today() + '.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  useEffect(() => {
    const stop = (e: BeforeUnloadEvent) => {
      if (pending.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    const guard = (e: MouseEvent) => {
      if (
        pending.current &&
        e.target instanceof Element &&
        e.target.closest('a[href]:not([target="_blank"]):not([download])')
      ) {
        e.preventDefault();
        e.stopPropagation();
        msg('更改尚未同步，请先完成保存或导出备份。');
      }
    };
    document.addEventListener('click', guard, true);
    window.addEventListener('beforeunload', stop);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('beforeunload', stop);
      document.removeEventListener('click', guard, true);
    };
  }, []);
  const msg = (t: string) => {
    clearTimeout(timer.current);
    say(t);
    timer.current = setTimeout(() => say(''), 2300);
  };
  async function sync() {
    if (locked.current) return;
    locked.current = true;
    try {
      while (pending.current) {
        const next = pending.current;
        status('saving');
        const data = validateFamily(next);
        rev.current = (await saveFamily(data, rev.current)).version;
        if (pending.current === next) pending.current = null;
      }
      status('synced');
    } catch (error) {
      status(
        error instanceof OwnerApiError && error.status === 409
          ? 'conflict'
          : error instanceof RangeError
            ? 'oversize'
            : 'failed',
      );
    } finally {
      locked.current = false;
    }
  }
  function save(
    changes: Partial<Plan>,
    message = '',
    nextStatement = statement,
    nextGuide = snapshot.handbook,
  ) {
    if (busy === 'conflict') {
      msg('请先完成数据同步');
      return;
    }
    const p = { ...snapshot, plan: { ...plan, ...changes }, statement: nextStatement, handbook: nextGuide };
    set(p);
    pending.current = p;
    sync();
    if (message) msg(message);
  }
  const f = plan.family,
    m = compute(plan),
    done = (t: Task) => !!plan.checks[t.id],
    left = m.tasks.filter((t) => !done(t)),
    count = m.tasks.length - left.length;
  function toggle(t: Task) {
    save({ checks: { ...plan.checks, [t.id]: !done(t) } });
  }
  const close = () => show(null);
  useEffect(() => {
    const follow = () => {
      setPage(location.hash === '#expenses' ? 5 : location.hash === '#guide' ? 6 : 0);
      filterBy('全部');
      show(null);
      window.scrollTo(0, 0);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  function go(i: number) {
    const hash = i === 5 ? '#expenses' : i === 6 ? '#guide' : '';
    if (hash && hash !== location.hash) history.pushState(null, '', hash);
    else if (!hash && location.hash) history.replaceState(null, '', location.pathname + location.search);
    close();
    setPage(i);
    filterBy('全部');
    window.scrollTo({ top: 0 });
  }
  function edit(t = 0) {
    tab(t);
    show('family');
  }
  function write(k: Kind, e?: Entry, group = '') {
    which(k);
    record(
      e || {
        ...noteDefault,
        date: k === 'extra' ? '' : today(),
        status: k === 'notes' ? '待核实信息' : '规划中',
        group,
      },
    );
    show('entry');
  }
  function put(e?: Entry) {
    const arr = plan[kind].filter((x) => x.id !== entry.id);
    save(
      {
        [kind]: e ? [e, ...arr] : arr,
        ...(!e && kind === 'extra' ? { checks: { ...plan.checks, [entry.id]: false } } : {}),
      },
      e ? names[kind] + '已更新' : names[kind] + '已删除',
    );
    close();
  }
  const header = (i: number, custom?: string) => {
    const Icon = icons[i]!;
    return (
      <div className="sectionhead">
        <h2>
          <Icon />
          {custom || pages[i]}
        </h2>
        <button className="link" onClick={() => go(i)}>
          查看全部
          <ChevronRight />
        </button>
      </div>
    );
  };
  const pencil = <PencilLine size={17} />;
  const editBtn = (
    <button className="primary" onClick={() => edit()}>
      {pencil}更新家庭信息
    </button>
  );
  const summaryBtn = (
    <button className="outlined" onClick={() => show('summary')}>
      <FileText />
      查看规划摘要
    </button>
  );
  function timeline(brief = false) {
    return (
      <div className="steps">
        {m.steps.slice(0, brief ? 5 : undefined).map((s) => (
          <button
            key={s.key}
            className="step"
            onClick={() => {
              select(s);
              show('step');
            }}
          >
            <span className={'bubble bg' + s.img}>
              <Image
                width={84}
                height={84}
                unoptimized
                alt=""
                src={'/family-assets/icon' + s.img + '.webp'}
              />
            </span>
            <span className="steptext">
              <span className="steptitle">
                <strong>{s.title}</strong>
                <Tag s={s.status} />
              </span>
              <span className="sub">{s.desc}</span>
            </span>
            <time>{s.date}</time>
          </button>
        ))}
      </div>
    );
  }
  function checklist(list: Task[]) {
    return (
      <div className="checklist">
        {list.map((t) => (
          <div className={'task ' + (done(t) ? 'done' : '')} key={t.id}>
            <button
              type="button"
              className="check"
              role="checkbox"
              aria-checked={done(t)}
              aria-label={t.title}
              onClick={() => toggle(t)}
            >
              <span>{done(t) && <Check />}</span>
            </button>
            <button
              className="taskname"
              onClick={() => {
                choose(t);
                show('task');
              }}
            >
              <span>
                {t.title}
                {t.date && page === 3 && <small>计划时间　{fmt(t.date)}</small>}
              </span>
              <Tag s={t.group} />
              {page === 3 && <ChevronRight size={17} />}
            </button>
          </div>
        ))}
        {!list.length && <p className="empty">这里暂时没有行动。</p>}
      </div>
    );
  }
  const progress = (
    <div className="progress">
      <div>
        <span>完成进度</span>
        <b>
          {count} <span>/ {m.tasks.length}</span>
        </b>
      </div>
      <div className="bar">
        <div style={{ width: (100 * count) / m.tasks.length + '%' }} />
      </div>
    </div>
  );
  const warnings = m.warnings.map((w) => (
    <p key={w} className="warning">
      <TriangleAlert size={18} />
      {w}
    </p>
  ));
  const meta = (
    <div className="details">
      <span>
        <MapPin />
        {'上海 · ' + f.live}
      </span>
      <i />
      <span>
        <CalendarDays />
        {fmt(f.birth)} 出生
      </span>
    </div>
  );
  const support = (
    <div className="hint footinfo">
      <Info />
      仅作家庭规划参考。户口办理请向公安窗口核实，入学请以当年区教育局和学校公告为准。
    </div>
  );
  const summaryContent = (
    <>
      <div className="block">
        <Tag s="已确认信息" />
        <ul>
          {m.facts.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </div>
      <div className="block">
        <Tag s="待核实信息" />
        <ul>
          {m.questions.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        {!!m.parentChecks.length && (
          <div className="clues">
            {m.parentChecks.map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        )}
      </div>
      <div className="block">
        <Tag s="可能影响" />
        <h3>户口办理</h3>
        <p>{m.regInfo}</p>
        <h3>购房与学区</h3>
        <p>
          {m.buyInfo}
          {(m.own || m.buying) && m.districtTip(m.house)}
        </p>
        {m.buying && (
          <p>
            购房计划　
            {[f.target + f.estate, f.buy, f.budget ? f.budget + ' 万元' : '', fmt(f.buyDate)]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {(m.own || m.buying || f.move) && m.publicReminder && <p>{m.publicReminder}</p>}
        <h3>入学路径</h3>
        <p>
          {f.kind ? '计划' : '预计'} {fmt(m.kinder)} 入园，{f.school ? '计划' : '预计'} {fmt(m.primary)}{' '}
          读小学。{m.schoolInfo}
        </p>
        {warnings}
      </div>
      <div className="block">
        <h3>下一步行动</h3>
        {left.length ? (
          <ol>
            {left.map((t) => (
              <li key={t.id}>
                {t.title}
                {t.date ? ' · ' + fmt(t.date) : ''}
              </li>
            ))}
          </ol>
        ) : (
          <p>当前清单已完成，请及时更新家庭信息。</p>
        )}
      </div>
      {plan.notes.length > 0 && (
        <div className="block">
          <h3>家庭备注</h3>
          {plan.notes.map((n) => (
            <p key={n.id}>
              〔{n.status}〕{n.title}　{n.body}
            </p>
          ))}
        </div>
      )}
      {support}
    </>
  );
  const visible = m.tasks.filter(
    (t) =>
      filter === '全部' ||
      (filter === '待完成' && !done(t)) ||
      (filter === '已完成' && done(t)) ||
      filter === t.group,
  );
  const linked = (name: string) =>
    plan.notes
      .filter((n) => n.group === name)
      .map((n) => (
        <button className="source" key={n.id} onClick={() => write('notes', n)}>
          <b>
            {n.title} {pencil}
          </b>
          <p>{n.body}</p>
        </button>
      ));
  const linkSources = (
    <button className="link" onClick={() => show('sources')}>
      <BookOpen />
      政策参考
    </button>
  );
  const admission = page === 5 || page === 6;
  const syncState = busy === 'synced' ? '已同步' : busy === 'saving' ? '保存中' : '未同步';
  return (
    <>
      <header>
        <div className="wrap navbar">
          {admission ? (
            <Link className="brand" href="/tools/fresh-parents">迎接宝宝</Link>
          ) : (
            <button className="brand" onClick={() => go(0)}>
              <Image width={84} height={84} unoptimized src="/family-assets/icon6.webp" alt="" />
              小家计划
            </button>
          )}
          <nav aria-label={admission ? '迎接宝宝' : '小家计划'}>
            {pages.map((s, i) => {
              if ((i >= 5) !== admission) return null;
              const Icon = icons[i]!;
              return (
                <button
                  className={page === i ? 'active' : ''}
                  aria-current={page === i ? 'page' : undefined}
                  key={s}
                  aria-label={s}
                  onClick={() => go(i)}
                >
                  <Icon />
                  <span className="fulltab">{s}</span>
                  <span className="shorttab">{compact[i]}</span>
                </button>
              );
            })}
            {admission && <button onClick={() => go(0)}><House />小家计划</button>}
          </nav>
          <button className="family" onClick={() => show('menu')}>
            <span>
              <Image width={84} height={84} unoptimized src="/family-assets/icon7.webp" alt="" />
            </span>
            我的家庭
            <ChevronDown size={16} />
          </button>
        </div>
      </header>
      <div className="wrap planner-body">
        {['failed', 'conflict', 'oversize'].includes(busy) && (
          <div role="alert" className="syncerr">
            {busy === 'failed'
              ? '改动尚未同步。请检查网络和站长登录状态，保留本页后重试。'
              : busy === 'oversize'
                ? '超过同步容量，请先备份并精简内容。'
                : '家庭资料已有更新。可先导出本次改动，再重新载入。'}
            <button onClick={backup}>导出明文备份</button>
            {busy === 'failed' && (
              <button className="outlined" onClick={sync}>
                重试
              </button>
            )}
            {busy === 'conflict' && (
              <button
                className="outlined"
                onClick={() => {
                  pending.current = null;
                  window.location.reload();
                }}
              >
                放弃本次改动并重新载入
              </button>
            )}
          </div>
        )}
        {admission && (
          <div className="arrival-links">
            <a href="/my#module/ward">住院记录</a>
            <a href="/my#module/discharge">出院总结</a>
            <span>两项手记仅存本机</span>
          </div>
        )}
        {page === 0 ? (
          <>
            <section className="hero">
              <div className="scene" />
              <div className="herotext">
                {meta}
                <h1>
                  <span>{f.nick}的成长规划</span>
                  <b className="rays">
                    <i />
                    <i />
                    <i />
                  </b>
                </h1>
                <p>{m.summary}</p>
                <div className="row">
                  {editBtn}
                  {summaryBtn}
                </div>
              </div>
            </section>
            {warnings}
            <div className="grid">
              <section className="panel">
                {header(1, '规划时间线')}
                {timeline(true)}
              </section>
              <section className="panel todo">
                {header(3, '下一步行动')}
                {progress}
                {left.length ? (
                  checklist([...left, ...m.tasks.filter(done)].slice(0, 5))
                ) : (
                  <p className="empty">当前行动已全部完成。</p>
                )}
                <button className="newtask" onClick={() => write('extra')}>
                  <Plus />
                  添加行动
                </button>
              </section>
            </div>
            <section className="panel facts">
              <div className="sectionhead">
                <h2>
                  <House />
                  家庭现状
                </h2>
                <button className="link" onClick={() => edit()}>
                  {pencil}编辑资料
                </button>
              </div>
              <div className="factgrid">
                {[
                  ['母亲户口', f.mom, f.mt],
                  ['父亲户口', f.dad, f.dt],
                  [
                    '当前居住',
                    f.live + ' · ' + f.home,
                    f.home === '租住' ? '租赁备案 · ' + f.lease : f.street || '已确认',
                  ],
                  ['家庭房产', f.property, m.buying ? f.target + '购房 · ' + f.buy : '暂无购房计划'],
                ].map(([label, val, s], i) => (
                  <button key={i} onClick={() => edit(i < 2 ? 0 : 1)}>
                    <span>{label}</span>
                    <strong>{val}</strong>
                    <small className={s?.includes('待核实') ? 'amber' : ''}>
                      {s === '待核实' ? '类型待核实' : s}
                    </small>
                  </button>
                ))}
              </div>
            </section>
            <section className="panel">
              {header(4)}
              {plan.notes.length ? (
                plan.notes.slice(0, 2).map((n) => (
                  <button className="source" key={n.id} onClick={() => write('notes', n)}>
                    <b>{n.title}</b>
                    <p>{n.body}</p>
                  </button>
                ))
              ) : (
                <button className="newtask" onClick={() => write('notes')}>
                  <Plus />
                  记录咨询结果或家庭想法
                </button>
              )}
            </section>
          </>
        ) : page === 6 ? (
          <DischargeGuide
            handbook={handbook}
            change={(guide, checks) => {
              try {
                validateFamily({ ...snapshot, plan: { ...plan, checks }, handbook: guide });
              } catch (error) {
                return error instanceof RangeError
                  ? '超出存储容量，请精简内容后再保存。'
                  : '请检查输入的内容。';
              }
              save({ checks }, '', statement, guide);
            }}
            checks={plan.checks}
            disabled={busy === 'conflict'}
            toggle={(id) => save({ checks: { ...plan.checks, [id]: !plan.checks[id] } })}
          />
        ) : page === 5 ? (
          <Ledger
            data={ledger}
            change={(next, message) => save({ mealChoices: {} }, message, next)}
            disabled={busy === 'conflict'}
          />
        ) : (
          <>
            <div className="pagehead">
              <h1>{pages[page]}</h1>
              <div className="row">
                {page === 1 ? (
                  <>
                    <button className="outlined" onClick={() => edit(2)}>
                      <CalendarDays />
                      编辑日期
                    </button>
                    <button className="primary" onClick={() => write('events')}>
                      <Plus />
                      添加节点
                    </button>
                  </>
                ) : page === 2 ? (
                  summaryBtn
                ) : (
                  <button className="primary" onClick={() => write(page === 3 ? 'extra' : 'notes')}>
                    <Plus />
                    {page === 3 ? '添加行动' : '新增备注'}
                  </button>
                )}
              </div>
            </div>
            {page === 1 && (
              <>
                <section className="panel roomy">
                  {timeline()}
                  <p className="hint">
                    入园和小学入学年份按当年 8 月 31 日（含）已满 3 岁、6
                    岁估算。点击节点可查看依据并调整日期。个人设定日期仅供安排。
                  </p>
                </section>
                {warnings}
              </>
            )}
            {page === 2 && (
              <Compare
                key={f.live + f.target + f.area}
                plan={plan}
                edit={() => edit(1)}
                refs={() => show('sources')}
              />
            )}
            {page === 3 && (
              <section className="panel roomy">
                {progress}
                <div className="filters">
                  {['全部', '待完成', '已完成', ...new Set(m.tasks.map((t) => t.group))].map((v) => (
                    <button key={v} className={v === filter ? 'chosen' : ''} onClick={() => filterBy(v)}>
                      {v}
                    </button>
                  ))}
                </div>
                {checklist(visible)}
                <p className="hint">
                  点击行动查看材料、待确认问题和备注。勾选仅记录进度，户口和房产状态请在家庭信息中更新。
                </p>
              </section>
            )}
            {page === 4 && (
              <>
                <div className="filters">
                  {['全部', '待核实信息', '已确认信息', '可能影响'].map((v) => (
                    <button key={v} className={v === filter ? 'chosen' : ''} onClick={() => filterBy(v)}>
                      {v}
                    </button>
                  ))}
                </div>
                <div className="notes">
                  {plan.notes
                    .filter((n) => filter === '全部' || filter === n.status)
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((n) => (
                      <button key={n.id} className="panel note" onClick={() => write('notes', n)}>
                        <div className="sectionhead">
                          <Tag s={n.status} />
                          {pencil}
                        </div>
                        <h2>{n.title}</h2>
                        <p>{n.body}</p>
                        <small>
                          {fmt(n.date)}　{n.group}
                        </small>
                      </button>
                    ))}
                </div>
                {!plan.notes.some((n) => filter === '全部' || filter === n.status) && (
                  <div className="panel emptystate">
                    <Image width={84} height={84} unoptimized src="/family-assets/icon5.webp" alt="" />
                    <h2>还没有{filter === '全部' ? '' : filter}备注</h2>
                    <p>记下派出所的答复、看房发现或招生政策的变化。</p>
                    <button className="outlined" onClick={() => write('notes')}>
                      <Plus />
                      写一条备注
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
        <footer>
          <button className="link" disabled={busy !== 'synced'} onClick={() => window.location.assign('/')}>
            返回主站
          </button>
          <span>
            {busy === 'synced' ? <CloudCheck /> : <CloudUpload />}
            {syncState}
          </span>
          {linkSources}
        </footer>
      </div>
      {modal === 'export' && (
        <Dialog title="导出项目摘要" close={close}>
          <BriefPanel plan={plan} />
        </Dialog>
      )}
      {modal === 'menu' && (
        <Dialog title="我的家庭" close={close}>
          <div className="modalbody menu">
            {[...['家庭户籍', '居住与购房', '时间节点'], '政策参考'].map((s, i) => (
              <button key={i} onClick={() => (i === 3 ? show('sources') : edit(i))}>
                {s}
                <ChevronRight />
              </button>
            ))}
            <button onClick={() => show('export')}>
              导出项目摘要
              <ChevronRight />
            </button>
            <button onClick={backup}>
              下载含手册的小家计划备份（明文）
              <ChevronRight />
            </button>
            <button disabled={busy !== 'synced'} onClick={() => window.location.assign('/')}>
              返回 OneNova Lab
              <ChevronRight />
            </button>
            <p className="hint">
              家庭规划 · {syncState}　{date}
            </p>
          </div>
        </Dialog>
      )}
      {modal === 'family' && (
        <Dialog title="更新家庭信息" close={close}>
          <FamilyForm
            f={f}
            start={section}
            close={close}
            save={(family: Family) => {
              save({ family }, '规划摘要和行动清单已更新');
              close();
            }}
          />
        </Dialog>
      )}
      {modal === 'entry' && (
        <Dialog title={(entry.id ? '编辑' : '新增') + names[kind]} close={close}>
          <EntryForm key={entry.id} kind={kind} entry={entry} close={close} save={put} remove={() => put()} />
        </Dialog>
      )}
      {modal === 'summary' && (
        <Dialog title="当前规划摘要" close={close}>
          <div className="modalbody">{summaryContent}</div>
          <div className="actions summarybuttons">
            {linkSources}
            <button onClick={() => show('export')}>导出摘要</button>
            <button className="primary" onClick={() => go(2)}>
              <Columns2 />
              对比方案
            </button>
          </div>
        </Dialog>
      )}
      {modal === 'sources' && (
        <Dialog title="政策参考" close={close}>
          <div className="modalbody">
            {support}
            <Sources />
          </div>
        </Dialog>
      )}
      {modal === 'step' && step && (
        <Dialog title={step.title} close={close}>
          <div className="modalbody">
            <div className="row">
              <Tag s={step.status} />
              {step.date}
            </div>
            <p>{step.body}</p>
            {linked(step.title)}
            {step.tab !== -1 && (
              <Sources
                ids={
                  step.key === 'reg'
                    ? [0, 1, 10]
                    : step.key === 'kind'
                      ? m.gardenSources
                      : step.key === 'school'
                        ? [7]
                        : step.key === 'buy' || step.key === 'property'
                          ? m.house === '杨浦区'
                            ? [6]
                            : m.house === '浦东新区'
                              ? [3]
                              : [7]
                          : []
                }
              />
            )}
          </div>
          <div className="actions">
            <button onClick={() => write('notes', undefined, step.title)}>
              <NotebookPen />
              添加备注
            </button>
            <button
              className="primary"
              onClick={() =>
                step.tab === -1
                  ? write(
                      'events',
                      plan.events.find((e) => e.id === step.key),
                    )
                  : edit(step.key === 'reg' ? 2 : step.tab)
              }
            >
              {pencil}编辑节点
            </button>
          </div>
        </Dialog>
      )}
      {modal === 'task' && task && (
        <Dialog title={task.title} close={close}>
          <div className="modalbody">
            <Tag s={task.group} />
            {task.date && <p>计划时间　{fmt(task.date)}</p>}
            <p>{task.detail}</p>
            {!!task.docs.length && (
              <>
                <h3>备查材料</h3>
                <ul>
                  {task.docs.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                <p className="hint">请以办理窗口的实际要求为准。</p>
                <h3>{task.id.startsWith('reg') ? '窗口咨询时可以这样问' : '待确认问题'}</h3>
                <p>{task.question}</p>
              </>
            )}
            {linked(task.title)}
            <Sources ids={task.source} />
            <button
              className="link"
              onClick={() =>
                task.group === '自定义'
                  ? write(
                      'extra',
                      plan.extra.find((e) => e.id === task.id),
                    )
                  : edit(
                      task.id.startsWith('reg')
                        ? 1
                        : task.group === '户口办理'
                          ? 0
                          : task.group === '入学准备'
                            ? 2
                            : 1,
                    )
              }
            >
              {pencil}
              {task.group === '自定义' ? '编辑行动' : '更新家庭信息'}
            </button>
          </div>
          <div className="actions">
            <button onClick={() => write('notes', undefined, task.title)}>
              <NotebookPen />
              添加备注
            </button>
            <button
              className="primary"
              onClick={() => {
                toggle(task);
                close();
              }}
            >
              <Check />
              {done(task) ? '撤销完成' : '标记完成'}
            </button>
          </div>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
