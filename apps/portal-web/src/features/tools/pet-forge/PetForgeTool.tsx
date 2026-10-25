'use client';

import { useEffect, useRef, useState } from 'react';
import { messages } from '@/messages/zh-CN';
import { generatePetImage, isConfigured, type PetStep } from './actions';

const t = messages.tools.petForge;

/**
 * 桌面宠物工坊 · 阶段 A 免费预览闭环。
 *
 * 上传照片 → 定妆图 → 卡通化 → 命名预览。
 *
 * 照片在**客户端压缩**到 ≤1024px 再上传 —— 服务器带宽只有 3 Mbps，
 * 直接传原图会拖垮整站（同 ADR-0010 的约束）。
 *
 * 生成结果由客户端持有，服务端不落状态。草稿存 IndexedDB 之前先用
 * sessionStorage 兜底：刷新不丢，关标签页会丢，界面上明确告知。
 */

const DRAFT_KEY = 'on-petforge-draft';
const MAX_EDGE = 1024;
const JPEG_QUALITY = 0.82;

type Draft = {
  photo?: string;
  canonical?: string;
  cartoon?: string;
  name?: string;
  tries: Record<PetStep, number>;
};

const EMPTY: Draft = { tries: { canonical: 0, cartoon: 0 } };

/** 压到长边 ≤1024px 的 JPEG，控制上传体积 */
async function compress(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

export function PetForgeTool() {
  const [availability, setAvailability] = useState<'checking' | 'ready' | 'unconfigured' | 'error'>('checking');
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState<PetStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  // 生成要等十几秒：结果回来时以最新草稿为准，而不是发请求那一刻的旧草稿
  const draftRef = useRef<Draft>(EMPTY);
  // 换照片、重置时加一；生成结果回来时若已换了一轮，就丢弃，不把旧草稿写回来
  const round = useRef(0);

  useEffect(() => {
    let active = true;
    void isConfigured()
      .then((configured) => {
        if (active) setAvailability(configured ? 'ready' : 'unconfigured');
      })
      .catch(() => {
        if (active) setAvailability('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Draft;
        draftRef.current = saved;
        setDraft(saved);
      }
    } catch {
      /* 草稿损坏就从头开始 */
    }
  }, []);

  function save(next: Draft) {
    draftRef.current = next;
    setDraft(next);
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    } catch {
      /* 配额满：草稿只留在内存里 */
    }
  }

  async function onPick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const photo = await compress(file);
      round.current += 1;
      save({ ...EMPTY, photo });
    } catch {
      setError(t.errPhoto);
    }
  }

  async function run(step: PetStep) {
    const source = step === 'canonical' ? draft.photo : draft.canonical;
    if (!source) return;

    const started = round.current;
    setBusy(step);
    setError(null);
    try {
      const result = await generatePetImage({
        step,
        photoDataUrl: source,
        feedback: step === 'cartoon' ? feedback : undefined,
      });
      if (started !== round.current) return;

      if (!result.ok) {
        setError(result.message);
        return;
      }
      const latest = draftRef.current;
      save({
        ...latest,
        [step]: result.imageDataUrl,
        // 卡通图是从定妆图画出来的：定妆图换了，旧卡通图跟着作废
        ...(step === 'canonical' ? { cartoon: undefined } : {}),
        tries: { ...latest.tries, [step]: 3 - result.triesLeft },
      });
    } finally {
      setBusy(null);
    }
  }

  function reset() {
    round.current += 1;
    setFeedback('');
    setError(null);
    save(EMPTY);
    if (fileRef.current) fileRef.current.value = '';
  }

  if (availability !== 'ready') {
    return (
      <div className="border-line flex flex-col gap-3 rounded-[var(--radius-lg)] border border-dashed p-10" role="status">
        {availability === 'checking' ? (
          <p>正在检查图像生成服务…</p>
        ) : availability === 'error' ? (
          <p>暂时无法检查图像生成服务，请刷新页面重试。</p>
        ) : (
          <>
            <p className="font-medium">{t.notConfigured}</p>
            <p className="text-muted text-sm leading-relaxed">{t.notConfiguredDetail}</p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-muted text-xs leading-relaxed">{t.draftNote}</p>

      <ol className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* ① 上传 */}
        <Step index={1} title={t.step1} done={Boolean(draft.photo)}>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void onPick(e.target.files?.[0])}
            className="text-muted file:border-line-strong file:bg-surface file:text-fg w-full text-xs file:mr-3 file:rounded-[var(--radius-sm)] file:border file:px-3 file:py-1.5 file:text-xs"
          />
          <p className="text-muted text-[0.6875rem] leading-relaxed">{t.step1Hint}</p>
          {draft.photo && <Preview src={draft.photo} alt={t.step1} />}
        </Step>

        {/* ② 定妆图 */}
        <Step index={2} title={t.step2} done={Boolean(draft.canonical)}>
          <button
            type="button"
            disabled={!draft.photo || busy !== null}
            onClick={() => void run('canonical')}
            className="bg-impact text-impact-contrast on-impact-target inline-flex h-9 items-center rounded-[var(--radius-md)] px-4 text-xs font-semibold disabled:opacity-50"
          >
            {busy === 'canonical' ? t.generating : draft.canonical ? t.regenerate : t.generate}
          </button>
          <p className="on-numeric text-muted text-[0.6875rem]">
            {t.triesLeft.replace('{n}', String(Math.max(0, 3 - draft.tries.canonical)))}
          </p>
          {draft.canonical && <Preview src={draft.canonical} alt={t.step2} />}
        </Step>

        {/* ③ 卡通化 */}
        <Step index={3} title={t.step3} done={Boolean(draft.cartoon)}>
          <input
            type="text"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder={t.feedbackHint}
            className="border-line-strong bg-surface h-9 w-full rounded-[var(--radius-sm)] border px-2 text-xs"
          />
          <button
            type="button"
            disabled={!draft.canonical || busy !== null}
            onClick={() => void run('cartoon')}
            className="bg-impact text-impact-contrast on-impact-target inline-flex h-9 items-center rounded-[var(--radius-md)] px-4 text-xs font-semibold disabled:opacity-50"
          >
            {busy === 'cartoon' ? t.generating : draft.cartoon ? t.regenerate : t.generate}
          </button>
          <p className="on-numeric text-muted text-[0.6875rem]">
            {t.triesLeft.replace('{n}', String(Math.max(0, 3 - draft.tries.cartoon)))}
          </p>
          {draft.cartoon && <Preview src={draft.cartoon} alt={t.step3} />}
        </Step>
      </ol>

      {error && (
        <p role="alert" className="text-sm" style={{ color: 'var(--on-color-danger)' }}>
          {error}
        </p>
      )}

      {draft.cartoon && (
        <div className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-lg)] border p-6">
          <h2 className="text-base font-semibold">{t.step4}</h2>
          <label className="flex max-w-xs flex-col gap-1.5">
            <span className="text-sm font-medium">{t.nameLabel}</span>
            <input
              type="text"
              value={draft.name ?? ''}
              onChange={(e) => save({ ...draft, name: e.target.value })}
              maxLength={16}
              className="border-line-strong bg-surface h-10 rounded-[var(--radius-sm)] border px-3 text-sm"
            />
          </label>
          <p className="text-muted text-xs leading-relaxed">{t.paidNote}</p>
        </div>
      )}

      <button
        type="button"
        onClick={reset}
        className="border-line-strong text-muted hover:text-fg h-9 w-fit rounded-[var(--radius-md)] border px-4 text-xs transition-colors"
      >
        {t.reset}
      </button>
    </div>
  );
}

function Step({
  index,
  title,
  done,
  children,
}: {
  index: number;
  title: string;
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="border-line bg-surface flex flex-col gap-3 rounded-[var(--radius-lg)] border p-5">
      <div className="flex items-center gap-2">
        <span
          className="on-numeric grid size-6 shrink-0 place-content-center rounded-[var(--radius-full)] border text-[0.6875rem]"
          style={
            done
              ? {
                  color: 'var(--on-color-success)',
                  borderColor: 'color-mix(in oklch, var(--on-color-success) 45%, transparent)',
                }
              : { color: 'var(--on-color-text-muted)', borderColor: 'var(--on-color-border)' }
          }
        >
          {index}
        </span>
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {children}
    </li>
  );
}

function Preview({ src, alt }: { src: string; alt: string }) {
  return (
    /*
     * 用原生 img 而非 next/image：内容是内联 data URL，
     * next/image 的远端优化管线对它没有意义，反而会多绕一层。
     */
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className="border-line mt-1 w-full rounded-[var(--radius-md)] border object-contain"
    />
  );
}
