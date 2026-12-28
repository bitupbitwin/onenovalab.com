import { useState, useEffect, useRef } from 'react';
import { X, Trash2 } from 'lucide-react';
import { type Family, type Entry, districts, types, today, ageYear } from './model';
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      el.close();
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="modalhead">
          <h2>{title}</h2>
          <button className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export const sections = ['家庭户籍', '居住与购房', '时间节点'];
export function FamilyForm({
  f,
  start,
  save,
  close,
}: {
  f: Family;
  start: number;
  save: (f: Family) => void;
  close: () => void;
}) {
  const [x, set] = useState(f),
    [tab, change] = useState(start),
    [err, error] = useState('');
  function field(
    k: keyof Family,
    label: string,
    what: string | string[] = 'text',
    placeholder = '',
    max = 50,
  ) {
    const props = {
      value: x[k],
      onChange: (e: { target: { value: string } }) => {
        error('');
        set({
          ...x,
          ...(k === 'mom'
            ? { momHint: '', mt: '待核实' }
            : k === 'dad'
              ? { dadHint: '', dt: '待核实' }
              : k === 'live'
                ? { street: '', station: '', lease: '待核实', until: '' }
                : k === 'street'
                  ? { station: '' }
                  : {}),
          [k]: e.target.value,
        });
      },
    };
    return (
      <label>
        {label}
        {Array.isArray(what) ? (
          <select {...props}>
            {what.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        ) : (
          <input
            type={what}
            {...props}
            placeholder={placeholder}
            maxLength={max}
            min={k === 'birth' ? '1990-01-01' : what === 'number' ? 0 : undefined}
            max={k === 'birth' ? today() : undefined}
            step={what === 'number' ? 'any' : undefined}
          />
        )}
      </label>
    );
  }
  const send = () => {
    const fail = (s: string, t: number) => {
      change(t);
      error(s);
    };
    if (!x.nick.trim() || !x.birth || x.birth > today() || x.birth < '1990-01-01')
      return fail('请填写宝宝称呼和有效出生日期。', 0);
    if (x.reg === '已落户' && x.child === '待确认') return fail('请选择宝宝实际落户区。', 0);
    if (x.home === '自有住房' && x.property === '暂无房产')
      return fail('请将房产信息更新为已有房产，或调整居住方式。', 1);
    if (x.regDate && (x.regDate < x.birth || (x.reg === '已落户' && x.regDate > today())))
      return fail('请核对落户日期，应在出生当天或之后，实际落户日不能晚于今天。', 2);
    if (
      (x.kind || ageYear(x.birth, 3) + '-09') >= (x.school || ageYear(x.birth, 6) + '-09') ||
      (x.kind && x.kind <= x.birth.slice(0, 7))
    )
      return fail('请按出生、入园、小学入学的先后顺序填写月份。', 2);
    if (x.buy !== '暂无计划' && x.budget && (Number(x.budget) < 0 || !Number.isFinite(Number(x.budget))))
      return fail('购房预算应为非负数。', 1);
    if (x.property === '已有房产' && x.cert && x.cert > today())
      return fail('实际取证日期不能晚于今天。', 1);
    save({
      ...x,
      nick: x.nick.trim(),
      regDate:
        f.reg !== '已落户' && x.reg === '已落户' && x.regDate === f.regDate && x.regDate > today()
          ? ''
          : x.regDate,
    });
  };
  return (
    <>
      <div className="tabs">
        {sections.map((t, i) => (
          <button
            key={t}
            className={tab === i ? 'on' : ''}
            onClick={() => {
              change(i);
              error('');
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="modalbody">
        {tab === 0 ? (
          <>
            <h3>宝宝信息</h3>
            <div className="fields">
              {field('nick', '宝宝称呼', 'text', '宝宝', 8)}
              {field('birth', '出生日期', 'date')}
              {field('reg', '落户进度', ['待办理', '办理中', '已落户'])}
              {x.reg === '已落户'
                ? field('child', '宝宝户籍区', ['待确认', ...districts])
                : field('choice', '意向路径', ['尚未决定', '随父', '随母'])}
              {x.reg === '已落户' && field('ct', '宝宝户口类型', types)}
              {field('intent', '意向入学区', ['未确定', ...districts])}
            </div>
            <h3>父母户籍</h3>
            <div className="fields">
              {field('mom', '母亲户籍区', districts)}
              {field('mt', '母亲户口类型', types)}
              {field('dad', '父亲户籍区', districts)}
              {field('dt', '父亲户口类型', types)}
              {field('momHint', '母亲户籍线索', 'text', '选填，街道或派出所')}
              {field('dadHint', '父亲户籍线索', 'text', '选填，街道或派出所')}
            </div>
            <p className="hint">
              请按户籍凭证或窗口答复选择户别。地址仅供核对，不会自动推断户别。意向入学区未定时，按现住区提示。
            </p>
          </>
        ) : tab === 1 ? (
          <>
            <h3>实际居住</h3>
            <div className="fields">
              {field('live', '上海居住区', districts)}
              {field('home', '居住方式', ['租住', '自有住房', '与亲属同住', '其他'])}
              {field('street', '街道或小区', 'text', '选填，无需详细门牌')}
              {field('station', '居住地所属派出所', 'text', '确认后填写')}
              {x.home === '租住' && field('lease', '租赁备案', ['待核实', '已备案', '未备案'])}
            </div>
            <h3>现有房产</h3>
            <div className="fields">
              {field('property', '家庭房产', ['暂无房产', '已有房产'])}
              {x.property === '已有房产' && (
                <>
                  {field('area', '房产所在区', districts)}
                  {field('address', '房源简称', 'text', '选填')}
                  {field('owner', '产权人', ['待核实', '父亲', '母亲', '父母共同', '其他共有', '其他'])}
                </>
              )}
            </div>
            <h3>购房计划</h3>
            <div className="fields">
              {field('buy', '当前进度', ['暂无计划', '考虑中', '看房中', '已签约待交付'])}
              {x.buy !== '暂无计划' && (
                <>
                  {field('target', '目标区', districts)}
                  {field('estate', '意向小区', 'text', '选填')}
                  {field('budget', '预算（万元）', 'number', '选填')}
                </>
              )}
            </div>
            <p className="hint">买房后请分别更新房产、居住方式和落户进度。无需录入证件号码。</p>
          </>
        ) : (
          <>
            <h3>办理与居住日期</h3>
            <div className="fields">
              {field('regDate', x.reg === '已落户' ? '实际落户日' : '计划落户日', 'date')}
              {x.home === '租住' && field('until', '租约到期日', 'date')}
              {x.buy !== '暂无计划' && field('buyDate', '计划购房日', 'date')}
              {x.property === '已有房产' && field('cert', '房产证取得日', 'date')}
              {field('move', '计划搬家日', 'date')}
            </div>
            <h3>教育安排</h3>
            <div className="fields">
              {field('kind', '计划入园月', 'month')}
              {field('school', '计划小学入学月', 'month')}
            </div>
            <p className="hint">
              留空时按出生日期推算，预计为 {ageYear(x.birth, 3)} 年 9 月和 {ageYear(x.birth, 6)} 年 9
              月。其余空白日期不会自动设定期限。
            </p>
          </>
        )}
      </div>
      {err && <div className="error">{err}</div>}
      <div className="actions">
        <button onClick={close}>取消</button>
        <button className="primary" onClick={send}>
          保存并更新规划
        </button>
      </div>
    </>
  );
}
export type Kind = 'notes' | 'events' | 'extra';
export const names = { notes: '备注', events: '节点', extra: '行动' };
export function EntryForm({
  kind,
  entry,
  save,
  remove,
  close,
}: {
  kind: Kind;
  entry: Entry;
  save: (e: Entry) => void;
  remove: () => void;
  close: () => void;
}) {
  const [e, set] = useState(entry),
    [del, confirm] = useState(false);
  const note = kind === 'notes';
  return (
    <form
      onSubmit={(a) => {
        a.preventDefault();
        if (e.title.trim()) save({ ...e, title: e.title.trim(), id: e.id || crypto.randomUUID() });
      }}
    >
      <div className="modalbody formstack">
        <label>
          标题
          <input
            value={e.title}
            onChange={(a) => set({ ...e, title: a.target.value })}
            required
            maxLength={60}
            placeholder={'输入' + names[kind] + '标题'}
          />
        </label>
        <div className="fields">
          <label>
            {note ? '记录日期' : kind === 'events' ? '节点日期' : '计划完成日（选填）'}
            <input
              type="date"
              required={kind !== 'extra'}
              value={e.date}
              onChange={(a) => set({ ...e, date: a.target.value })}
            />
          </label>
          {kind !== 'extra' && (
            <label>
              状态
              <select value={e.status} onChange={(a) => set({ ...e, status: a.target.value })}>
                {(note
                  ? ['待核实信息', '已确认信息', '可能影响']
                  : ['规划中', '进行中', '已完成', '待核实']
                ).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        {note && (
          <label>
            关联事项
            <input
              value={e.group}
              maxLength={100}
              onChange={(a) => set({ ...e, group: a.target.value })}
              placeholder="如：购房、入学"
            />
          </label>
        )}
        <label>
          内容
          <textarea
            value={e.body}
            onChange={(a) => set({ ...e, body: a.target.value })}
            rows={6}
            maxLength={3000}
            placeholder="记录细节、咨询结果或后续安排…"
          />
        </label>
        {note && (
          <p className="hint">备注用于保留记录。户籍、房产等事实发生变化时，请同步修改家庭信息。</p>
        )}
      </div>
      <div className="actions">
        {entry.id && (
          <button className="danger" type="button" onClick={() => (del ? remove() : confirm(true))}>
            <Trash2 />
            {del ? '确认删除' : '删除'}
          </button>
        )}
        <button type="button" onClick={close}>
          取消
        </button>
        <button className="primary" disabled={!e.title.trim()}>
          保存{names[kind]}
        </button>
      </div>
    </form>
  );
}
