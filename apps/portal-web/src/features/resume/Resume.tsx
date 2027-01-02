'use client';

/* eslint-disable @next/next/no-img-element -- Private media must never enter the shared image optimizer. */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  LockKeyhole,
  Mail,
  Printer,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { messages } from '@/messages/zh-CN';
import { resumeSchema, filterCertificates, thumbnail, type Profile, type Certificate } from './model';

const t = messages.resume;
const base = '/api/v1/resume';
const media = (id: string) => base + '/media/' + id;
const post = (path: string, pin?: string) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Resume-Request': '1' },
    body: JSON.stringify({ pin }),
    cache: 'no-store',
  });

function Lens() {
  return (
    <svg viewBox="0 0 400 400" className="cv-lens" fill="none" stroke="currentColor" aria-hidden="true">
      {[112, 124, 165, 184, 190].map((r) => (
        <circle key={r} cx="200" cy="200" r={r} />
      ))}
      {Array.from({ length: 120 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + i * 3 + ' 200 200)'}
          d={i % 10 ? 'M200 19v5' : 'M200 16v17'}
          strokeWidth={i % 10 ? 1 : 2}
        />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} transform={'rotate(' + i * 45 + ' 200 200)'} d="M200 35L305 155L295 260" />
      ))}
      <path d="M200 0v400M0 200h400" strokeDasharray="4 7" />
      <path stroke="#ffad6e" strokeWidth="4" d="M200 10a190 190 0 0 1 134 55" />
    </svg>
  );
}

export function Resume() {
  const [data, setData] = useState<{ profile: Profile; owner: boolean }>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [pin, setPin] = useState('');
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      try {
        const response = await fetch(base + '/profile', { cache: 'no-store', signal: ctrl.signal });
        if (response.status === 401) return;
        if (!response.ok) throw Error();
        const body = await response.json();
        setData({ owner: body.owner === true, profile: resumeSchema.parse(body.profile) });
      } catch {
        if (!ctrl.signal.aborted) setError(t.unavailable);
      } finally {
        if (!ctrl.signal.aborted) setBusy(false);
      }
    }
    void load();
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener('pageshow', restore);
    return () => {
      ctrl.abort();
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await post('/login', pin);
      if (res.ok) {
        location.reload();
        return;
      }
      setError(res.status === 429 ? t.locked : res.status === 401 ? t.invalid : t.unavailable);
    } catch {
      setError(t.unavailable);
    }
    setPin('');
    setBusy(false);
  }
  if (!data)
    return (
      <main className="cv cv-gate">
        <div className="cv-cover">
          <Lens />
          <strong>OneNova Lab</strong>
          <span>01 &nbsp; / &nbsp; CURRICULUM VITAE</span>
        </div>
        <form onSubmit={login}>
          <LockKeyhole size={26} />
          <h1>{t.title}</h1>
          <p>{t.hint}</p>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            required
            pattern="[0-9]{6}"
            aria-label={t.pin}
            placeholder={t.pin}
            value={pin}
            onChange={(e) => setPin(e.currentTarget.value.replace(/\D/g, ''))}
          />
          {error && <p role="alert">{error}</p>}
          <button className="cv-btn" disabled={busy || pin.length !== 6}>
            {busy ? t.waiting : t.enter}
            <ArrowUpRight size={18} />
          </button>
          {error === t.unavailable && (
            <button type="button" onClick={() => location.reload()}>
              {t.retry}
            </button>
          )}
          <a href="/account/login?returnTo=/resume">{t.login}</a>
        </form>
      </main>
    );
  return <Content {...data} />;
}

function Content({ profile: p, owner }: { profile: Profile; owner: boolean }) {
  const [copy, setCopy] = useState<string>(t.copy);
  const [error, setError] = useState(false);
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(p.email);
      setCopy(t.copied);
    } catch {
      setCopy(t.manual);
    }
    setTimeout(() => setCopy(t.copy), 2100);
  }
  async function leave() {
    try {
      if ((await post('/logout')).ok) {
        location.reload();
        return;
      }
    } catch {}
    setError(true);
  }
  return (
    <main className="cv">
      <div className="cv-wrap">
        <div className="cv-bar">
          <Link href="/" aria-label={t.home}>
            OneNova Lab
          </Link>
          <span>
            <LockKeyhole size={14} />
            {owner ? t.private : t.access}
          </span>
          {!owner && <button onClick={leave}>{t.leave}</button>}
          <button className="cv-print" onClick={() => window.print()}>
            <Printer size={16} />
            {t.print}
          </button>
        </div>
        {error && <p role="alert">{t.unavailable}</p>}
        <header className="cv-hero">
          <div className="cv-art">
            <Lens />
            <img src={media(p.portrait)} alt={p.name} />
          </div>
          <div className="cv-bio">
            <div className="cv-kicker">{p.nameEn}</div>
            <h1>{p.name}</h1>
            <h2>{p.title}</h2>
            <strong>{p.focus}</strong>
            <p>{p.intro}</p>
            <div className="cv-contact">
              <span>
                {p.city} · {p.degree}
              </span>
              <a href={'mailto:' + p.email} title={t.contact}>
                <Mail size={16} />
                {p.email}
              </a>
              <button title={copy} aria-label={copy} onClick={copyEmail}>
                {copy === t.copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
              <small aria-live="polite">{copy === t.copy ? '' : copy}</small>
            </div>
          </div>
        </header>
        <nav>
          {(['jobs', 'projects', 'education', 'archive'] as const).map((id, i) => (
            <a key={id} href={'#' + id}>
              <small>0{i + 1}</small>
              {t[id]}
            </a>
          ))}
        </nav>
        <div className="cv-skills">
          {p.skills.map((s) => (
            <div key={s.title}>
              <b>{s.title}</b>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
        <section id="jobs">
          <Heading n="01" title={t.jobs} />
          {p.jobs.map((j) => (
            <article key={j.org} className="cv-job">
              <div>
                <time>{j.time}</time>
                <h3>{j.org}</h3>
                <strong>{j.role}</strong>
                <div>
                  {j.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
              </div>
              <ul>
                {j.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>
        <section id="projects">
          <Heading n="02" title={t.projects} />
          <div className="cv-projects">
            {p.projects.map((item) => (
              <article key={item.title}>
                {item.photo ? (
                  <img loading="lazy" src={media(item.photo)} alt={item.title} />
                ) : (
                  <div className="cv-diagram">
                    <Lens />
                    <b>AF · AE</b>
                  </div>
                )}
                <div>
                  <small>{item.label}</small>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section id="education">
          <Heading n="03" title={t.education} />
          <div className="cv-schools">
            {p.education.map((e) => (
              <article key={e.org}>
                <time>{e.time}</time>
                <h3>{e.org}</h3>
                <strong>{e.role}</strong>
                <p>{e.text}</p>
              </article>
            ))}
          </div>
          <div className="cv-research">
            <b>
              {t.paper} · 《{p.paper}》
            </b>
            <p>{p.research}</p>
          </div>
        </section>
        <Archive items={p.certificates} />
        <footer>{t.restricted}</footer>
      </div>
    </main>
  );
}

function Heading({ n, title }: { n: string; title: string }) {
  return (
    <h2 className="cv-heading">
      <small>{n}</small>
      {title}
    </h2>
  );
}

function Archive({ items }: { items: Certificate[] }) {
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(12);
  const [index, setIndex] = useState<number>();
  const categories = Array.from(new Set(items.map((c) => c.category)));
  const results = filterCertificates(items, category, query);
  const pages = results.flatMap((item) => item.images.map((id) => ({ id, item })));
  const active = index === undefined ? undefined : pages[index];
  return (
    <section id="archive">
      <Heading n="04" title={t.archive} />
      <div className="cv-tools">
        <p>{t.note}</p>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label={t.search}
            placeholder={t.search}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(12);
            }}
          />
        </label>
      </div>
      <div className="cv-filters">
        {['', ...categories].map((cat) => (
          <button
            key={cat}
            aria-pressed={cat === category}
            onClick={() => {
              setCategory(cat);
              setLimit(12);
            }}
          >
            {cat || t.all} <small>{cat ? items.filter((x) => x.category === cat).length : items.length}</small>
          </button>
        ))}
      </div>
      <p className="cv-count" aria-live="polite">
        {results.length} {t.count} · {pages.length} {t.total}
      </p>
      <div className="cv-grid">
        {results.slice(0, limit).map((item) => (
          <button
            className="cv-card"
            key={item.images[0]}
            onClick={() => setIndex(pages.findIndex((page) => page.item === item))}
          >
            <div>
              <img src={media(thumbnail(item.images[0] ?? ''))} loading="lazy" alt="" />
              {item.images.length > 1 && <span>1 / {item.images.length}</span>}
            </div>
            <small>{item.detail}</small>
            <b>{item.title}</b>
          </button>
        ))}
      </div>
      {results.length > limit && (
        <button className="cv-btn" onClick={() => setLimit(limit + 12)}>
          {t.more} · {results.length - limit}
        </button>
      )}
      {!results.length && (
        <div className="cv-empty">
          {t.empty}
          <button
            onClick={() => {
              setQuery('');
              setCategory('');
            }}
          >
            {t.reset}
          </button>
        </div>
      )}
      {index !== undefined && active && (
        <Viewer
          key={active.id}
          page={active}
          index={index}
          total={pages.length}
          move={setIndex}
          close={() => setIndex(undefined)}
        />
      )}
    </section>
  );
}

function Viewer({
  page,
  index,
  total,
  move,
  close,
}: {
  page: { id: string; item: Certificate };
  index: number;
  total: number;
  move: (i: number) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="cv-dialog"
      ref={ref}
      onCancel={close}
      aria-label={page.item.title}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' && index > 0) move(index - 1);
        if (e.key === 'ArrowRight' && index < total - 1) move(index + 1);
      }}
    >
      <div>
        <div>
          <b>{page.item.title}</b>
          <small>{page.item.detail}</small>
        </div>
        <button onClick={close} aria-label={t.close}>
          <X />
        </button>
      </div>
      <div className="cv-stage">
        {failed ? (
          <p>{t.failed}</p>
        ) : (
          <img
            alt={page.item.title}
            className={zoom ? 'expanded' : ''}
            src={media(page.id)}
            onError={() => setFailed(true)}
            onClick={() => setZoom(!zoom)}
          />
        )}
      </div>
      <div>
        <button aria-label={t.previous} disabled={!index} onClick={() => move(index - 1)}>
          <ChevronLeft />
        </button>
        <span>
          {index + 1} / {total}
        </span>
        <button aria-label={zoom ? t.fit : t.zoom} onClick={() => setZoom(!zoom)}>
          {zoom ? <ZoomOut /> : <ZoomIn />}
        </button>
        <a href={media(page.id.replace('proof-', 'full-'))} target="_blank" rel="noreferrer">
          {t.original}
          <ArrowUpRight size={16} />
        </a>
        <button aria-label={t.next} disabled={index === total - 1} onClick={() => move(index + 1)}>
          <ChevronRight />
        </button>
      </div>
    </dialog>
  );
}
