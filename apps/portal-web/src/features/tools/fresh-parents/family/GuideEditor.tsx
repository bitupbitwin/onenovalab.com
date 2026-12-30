import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Dialog } from './forms';
import type { Handbook } from './data';

type Section = Handbook['emergency'];
type Row = Section['rows'][number];
type Checks = Record<string, boolean>;
export type GuideTarget =
  | { kind: '章节'; page: number }
  | { kind: '小节'; page: number; section: number }
  | { kind: '条目'; page: number; section: number; row: number }
  | { kind: '就医提醒'; row: number }
  | { kind: '提醒标题' };

export type SaveGuide = (guide: Handbook, checks: Checks) => string | void;

function current(guide: Handbook, target: GuideTarget) {
  const page = 'page' in target ? guide.pages[target.page] : undefined;
  const section = 'section' in target ? page?.sections[target.section] : guide.emergency;
  const row = 'row' in target ? section?.rows[target.row] : undefined;
  return { page, section, row };
}

// 章节、小节和行按原目录位置定位，搜索结果的顺序不参与写入。
export function updateGuide(guide: Handbook, checks: Checks, target: GuideTarget, form: FormData | null) {
  const next = structuredClone(guide);
  const { page, section, row } = current(next, target);
  const field = (key: string) => String(form?.get(key) ?? '').trim();
  const title = field('title');
  if (target.kind === '章节') {
    if (!form) next.pages.splice(target.page, 1);
    else
      next.pages[target.page] = {
        title,
        label: field('label') || title,
        intro: field('intro'),
        sections: page?.sections ?? [],
      };
  } else if (target.kind === '小节') {
    if (!form) page!.sections.splice(target.section, 1);
    else
      page!.sections[target.section] = {
        title,
        meta: field('meta'),
        tone: form.has('attention') ? 'attention' : undefined,
        checklist: section?.checklist ?? form.has('checklist'),
        rows: section?.rows ?? [],
      };
  } else if (target.kind === '提醒标题') {
    next.emergency.title = title;
    next.emergency.meta = field('meta');
  } else if (!form) {
    section!.rows.splice(target.row, 1);
  } else {
    const value: Row = section!.checklist
      ? [title, field('body'), row?.[2] ?? crypto.randomUUID()]
      : [title, field('body')];
    section!.rows[target.row] = value;
  }
  const retained = new Set(
    next.pages.flatMap((p) =>
      p.sections.flatMap((s) => s.rows.flatMap((r) => (r[2] ? ['guide:' + r[2]] : []))),
    ),
  );
  const cleaned = Object.fromEntries(
    Object.entries(checks).filter(([key]) => !key.startsWith('guide:') || retained.has(key)),
  );
  return { next, checks: cleaned };
}

export function GuideEditor({
  guide,
  checks,
  target,
  close,
  save,
  disabled,
}: {
  guide: Handbook;
  checks: Checks;
  target: GuideTarget;
  close: () => void;
  save: SaveGuide;
  disabled: boolean;
}) {
  const { page, section, row } = current(guide, target);
  const [confirm, ask] = useState(false);
  const [error, report] = useState('');
  const isPage = target.kind === '章节',
    isRow = 'row' in target;
  const name = isPage ? page?.title : isRow ? row?.[0] : section?.title;
  const heading = (name ? '编辑' : '新增') + target.kind;
  const count = isPage ? page?.sections.reduce((n, s) => n + s.rows.length, 0) : section?.rows.length;
  const submit = (form: FormData | null) => {
    if (disabled) return;
    if (
      form &&
      (!String(form.get('title') ?? '').trim() || (isRow && !String(form.get('body') ?? '').trim()))
    ) {
      report('标题和正文不能只填空格。');
      return;
    }
    const result = updateGuide(guide, checks, target, form);
    const message = save(result.next, result.checks);
    if (message) report(message);
  };
  return (
    <Dialog title={confirm ? '确认删除' + target.kind : heading} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!confirm) submit(new FormData(e.currentTarget));
        }}
      >
        <div className="modalbody formstack" hidden={confirm}>
          {!isPage && target.kind !== '提醒标题' && (
            <p className="hint">{[page?.title, isRow ? section?.title : ''].filter(Boolean).join(' / ')}</p>
          )}
          <label>
            标题
            <input name="title" defaultValue={name} maxLength={500} required />
          </label>
          {isPage ? (
            <>
              <label>
                目录简称
                <input name="label" placeholder="留空时用标题" maxLength={500} defaultValue={page?.label} />
              </label>
              <label>
                章节简介
                <textarea name="intro" rows={4} maxLength={500} defaultValue={page?.intro} />
              </label>
            </>
          ) : isRow ? (
            <label>
              正文
              <textarea name="body" required maxLength={5000} rows={7} defaultValue={row?.[1]} />
            </label>
          ) : (
            <>
              <label>
                补充说明或录音时间
                <input name="meta" maxLength={500} defaultValue={section?.meta} />
              </label>
              {target.kind === '小节' && (
                <>
                  <label className="guide-option">
                    <input type="checkbox" name="attention" defaultChecked={section?.tone === 'attention'} />
                    突出显示本节
                  </label>
                  {!section && (
                    <label className="guide-option">
                      <input type="checkbox" name="checklist" />
                      将本节设为可勾选清单
                    </label>
                  )}
                </>
              )}
            </>
          )}
        </div>
        {confirm && (
          <div className="modalbody">
            <p>
              确定删除「{name}」吗？{!isRow && !!count && '其中的 ' + count + ' 条内容及勾选记录也会删除。'}
              删除后无法撤销。
            </p>
          </div>
        )}
        {(error || disabled) && (
          <p role="alert" className="error">
            {disabled ? '资料已在其他页面更新，请先处理同步冲突。' : error}
          </p>
        )}
        {confirm ? (
          <div className="actions">
            <button type="button" className="outlined" onClick={() => ask(false)}>
              取消
            </button>
            <button
              type="button"
              className="primary guide-remove"
              disabled={disabled}
              onClick={() => submit(null)}
            >
              确认删除
            </button>
          </div>
        ) : (
          <div className="actions">
            {name && target.kind !== '提醒标题' && (
              <button type="button" className="danger" disabled={disabled} onClick={() => ask(true)}>
                <Trash2 />
                删除
              </button>
            )}
            <button type="button" className="outlined" onClick={close}>
              取消
            </button>
            <button className="primary" type="submit" disabled={disabled}>
              保存
            </button>
          </div>
        )}
      </form>
    </Dialog>
  );
}
