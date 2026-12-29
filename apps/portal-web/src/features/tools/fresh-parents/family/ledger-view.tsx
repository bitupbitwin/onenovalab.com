import { useState, useRef } from 'react';
import {
  ReceiptText,
  Download,
  FileUp,
  Utensils,
  WalletCards,
  Info,
  Search,
  ChevronDown,
  CalendarDays,
  NotebookTabs,
  Plus,
  PencilLine,
} from 'lucide-react';
import { Dialog } from './forms';
import { StatementUpload } from './StatementUpload';
import { LedgerEditor } from './LedgerEditor';
import {
  type Statement,
  type Order,
  type Charge,
  categoryOf,
  changeLine,
  type Line,
  labels,
  byGroup,
  totals,
  money,
  yuan,
  dayLabel,
  sum,
  csv,
} from './ledger';

const views = { overview: '每日汇总', hospital: '住院清单', ...labels };
type View = keyof typeof views;
type Props = {
  data: Statement;
  change?: (next: Statement, message: string) => void;
  disabled: boolean;
  activate?: () => void;
};
const daysOf = (data: Statement) =>
  Array.from(new Set([...data.charges, ...data.orders].map((row) => row.date))).sort();
function range(data: Statement) {
  const days = daysOf(data).filter(Boolean);
  return days.length > 1 ? days[0] + ' 至 ' + days.at(-1) : days[0] || '暂无记录';
}
export function LedgerSummary({ data, open }: { data: Statement; open: () => void }) {
  const s = totals(data);
  return (
    <button onClick={open} className="ledger-entry">
      <span className="ledger-mark">
        <ReceiptText />
      </span>
      <span className="entry-title">
        <strong>住院账本</strong>
        <small>{range(data)}</small>
      </span>
      <span className="entry-total">
        <strong>{yuan(s.total)}</strong>
        <small>已扣除退货和日常三餐</small>
      </span>
      <span className="entry-note">三餐 {yuan(sum(s.meal))} 单列</span>
      <span className="entry-action">查看账本</span>
    </button>
  );
}

function exportSheet(data: Statement) {
  const url = URL.createObjectURL(new Blob([csv(data)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.download = '住院账本_' + range(data) + '.csv';
  a.href = url;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function HospitalList({ rows, edit }: { rows: Charge[]; edit: (row: Charge) => void }) {
  return (
    <div className="bill-charges">
      {byGroup(rows).map(([group, bills]) => (
        <div key={group}>
          <div className="bill-group">
            <strong>{group}</strong>
            <small>{bills.length} 笔</small>
            <b>{yuan(sum(bills))}</b>
          </div>
          {bills.map((r) => (
            <div className="bill-charge" key={r.no}>
              <span>{String(r.no).padStart(3, '0')}</span>
              <button className="line-edit" aria-label={'编辑 · ' + r.name} onClick={() => edit(r)}>
                <strong>{r.name}</strong>
                <PencilLine size={15} />
              </button>
              <small>
                {yuan(r.price)} × {r.qty}
              </small>
              <b className={r.amount < 0 ? 'bill-credit' : undefined}>{yuan(r.amount)}</b>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function OrderList({ rows, edit }: { rows: Order[]; edit: (o: Order) => void }) {
  return (
    <div>
      {rows.map((o) => {
        const ret = o.kind === 'returned';
        return (
          <div key={o.id} className="bill-order">
            <div className="bill-item">
              <strong>{o.name}</strong>
              {o.merchant && <span>{o.merchant}</span>}
              <small>
                {o.kind !== 'payment' && '原单 ' + o.id.slice(1) + ' · '}
                {o.time === '未显示' ? '时间未显示' : o.time} · {o.channel}
                {o.note && ' · ' + o.note}
              </small>
            </div>
            <div className="bill-amount">
              <b>{yuan(o.amount)}</b>
              {(ret || o.kind === 'payment') && <small>{ret ? '已退货 · 计入 ¥0.00' : '仅记录付款'}</small>}
              <button className="link" onClick={() => edit(o)} aria-label={'编辑 · ' + o.name}>
                编辑
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Ledger({ data, change, disabled, activate }: Props) {
  const [upload, showUpload] = useState(false);
  const [view, viewAs] = useState<View>('overview');
  const [date, filter] = useState(''),
    [term, search] = useState(''),
    [editing, edit] = useState<{ previous?: Line }>(),
    [settings, configure] = useState(false);
  const open = (previous?: Line) => {
    if (!disabled) {
      if (activate) activate();
      else edit({ previous });
    }
  };
  const s = totals(data);
  const detailPanel = useRef<HTMLElement>(null);
  const go = (v: View, day = '') => {
    viewAs(v);
    filter(day);
    search('');
    requestAnimationFrame(() => {
      const section = detailPanel.current;
      if (
        section &&
        (section.getBoundingClientRect().top < 0 || section.getBoundingClientRect().top > window.innerHeight * 0.48)
      )
        section.scrollIntoView({ block: 'start' });
    });
  };
  const q = term.trim().toLowerCase();
  const searchIn = (row: Order | Charge) =>
    !q ||
    [
      row.name,
      'group' in row ? row.group : row.merchant + ' ' + row.channel + ' ' + row.time + ' ' + (row.note ?? ''),
      money(row.amount),
      (row.amount / 100).toFixed(2),
    ].some((t) => t.toLowerCase().includes(q));
  const days = daysOf(data).filter(Boolean);
  const byDay = days.map((day) => ({ day, ...totals(data, day) }));
  const unsettled = totals(data, '').payment;
  const paymentDays = view === 'payment' && unsettled.length ? [...byDay, { day: '', ...totals(data, '') }] : byDay;
  const details = paymentDays
    .filter((d) => !date || date === (d.day || 'unknown'))
    .map((d) => {
      const bills = view === 'hospital' ? d.bills.filter(searchIn) : [];
      const orders = (view === 'overview' || view === 'hospital' ? [] : d[view]).filter(searchIn);
      return {
        day: d.day,
        bills,
        orders,
        count: bills.length + orders.length,
        amount: sum(bills) + sum(orders),
      };
    })
    .filter((d) => d.count);
  const allCount = details.reduce((n, r) => n + r.count, 0);
  const captions = {
    overview: '',
    hospital: '按原清单保留单价和数量。省略号表示原图未显示全名，同名项目按原序号逐笔列出。',
    self: '点「编辑」可调整分类、修改金额或删除记录。',
    meal: '三餐和订餐不计入合计。预付餐费按付款日期列出。',
    returned: '退货按原价扣除，计入金额为零。退款是否到账以支付记录为准。',
    payment: '预缴、补缴和服务补差单列。清单差额只扣除预缴及补缴，出院时以医院结算为准。',
  };
  return (
    <div className="ledger">
      <div className="pagehead">
        <div>
          <h1>住院账本</h1>
          <span className="bill-period">
            <CalendarDays />
            {range(data)}
          </span>
        </div>
        <div className="row bill-toolbar">
          <button className="primary" disabled={disabled} onClick={() => open()}>
            <Plus />
            {activate ? '保存与编辑' : '记一笔'}
          </button>
          <button className="outlined" disabled={disabled} onClick={() => (activate ? activate() : showUpload(true))}>
            <FileUp />
            上传文件
          </button>
          <button className="outlined" onClick={() => exportSheet(data)}>
            <Download />
            导出明细
          </button>
        </div>
      </div>
      <div className="bill-overview">
        <section className="bill-total">
          <div className="bill-title">
            <NotebookTabs />
            住院相关费用合计
          </div>
          <strong aria-live="polite">{yuan(s.total)}</strong>
          <div className="bill-formula">
            <button onClick={() => go('hospital')}>
              <span>住院清单 · {s.bills.length} 笔</span>
              <b>{yuan(sum(s.bills))}</b>
            </button>
            <span>＋</span>
            <button onClick={() => go('self')}>
              <span>自行花费 · {s.self.length} 笔</span>
              <b>{yuan(sum(s.self))}</b>
            </button>
          </div>
        </section>
        <section className="bill-apart">
          <button onClick={() => go('meal')}>
            <span className="bill-icon">
              <Utensils />
            </span>
            <span>
              <strong>日常三餐</strong>
              <small>{s.meal.length} 笔 · 单列不计入</small>
            </span>
            <b>{yuan(sum(s.meal))}</b>
          </button>
          <button onClick={() => go('payment')}>
            <span className="bill-icon">
              <WalletCards />
            </span>
            <span>
              <strong>医院付款</strong>
              <small>{s.payment.length} 笔 · 待核对</small>
            </span>
            <b>{yuan(sum(s.payment))}</b>
          </button>
        </section>
      </div>
      <p className="bill-tip">
        <Info />
        {data.partialDay && dayLabel(data.partialDay) + '住院清单截至拍摄时。'}
        {s.credits < 0 && '清单已冲减 ' + yuan(-s.credits) + '，不代表已收到退款。'}
        合计含院内伙食及营养项目，最终自付金额以出院结算为准。
      </p>
      {s.deposit > 0 && (
        <button className="payment-summary" onClick={() => go('payment')}>
          <span>
            累计预缴 <b>{yuan(s.deposit)}</b>
          </span>
          <span>
            其他付款（单列） <b>{yuan(sum(s.payment) - s.deposit)}</b>
          </span>
          <span>
            清单减预缴（医保前） <b>{yuan(sum(s.bills) - s.deposit)}</b>
          </span>
        </button>
      )}
      <section ref={detailPanel} className="panel bill-panel">
        <div className="bill-tabs">
          {(Object.keys(views) as View[]).map((key) => (
            <button key={key} aria-pressed={view === key} onClick={() => go(key)}>
              {views[key]}
            </button>
          ))}
        </div>
        {view === 'overview' ? (
          <>
            <div className="bill-daily">
              <div className="bill-grid bill-thead">
                <span>日期</span>
                <span>住院清单</span>
                <span>自行计入</span>
                <span>三餐单列</span>
                <span>计入合计</span>
              </div>
              {byDay.map((d) => (
                <div className="bill-grid" key={d.day}>
                  <strong>{dayLabel(d.day)}</strong>
                  <button aria-label={dayLabel(d.day) + '住院明细'} onClick={() => go('hospital', d.day)}>
                    <span>住院清单</span>
                    {money(sum(d.bills))}
                  </button>
                  <button aria-label={dayLabel(d.day) + '自行花费'} onClick={() => go('self', d.day)}>
                    <span>自行计入</span>
                    {money(sum(d.self))}
                  </button>
                  <button aria-label={dayLabel(d.day) + '三餐'} onClick={() => go('meal', d.day)}>
                    <span>三餐单列</span>
                    {money(sum(d.meal))}
                  </button>
                  <b>{yuan(d.total)}</b>
                </div>
              ))}
              <div className="bill-grid bill-foot">
                <strong>合计</strong>
                <strong>
                  <span>住院清单</span>
                  {money(sum(s.bills))}
                </strong>
                <strong>
                  <span>自行计入</span>
                  {money(sum(s.self))}
                </strong>
                <strong>
                  <span>三餐单列</span>
                  {money(sum(s.meal))}
                </strong>
                <b>{yuan(s.total)}</b>
              </div>
            </div>
            <p className="hint bill-footnote">金额单位为元。点每日金额查看对应明细，三餐列只作对照。</p>
          </>
        ) : (
          <>
            <p className="bill-caption">{captions[view]}</p>
            <div className="bill-controls">
              <select aria-label="筛选付款或收费日期" value={date} onChange={(e) => filter(e.target.value)}>
                <option value="">全部日期</option>
                {view === 'payment' && !!unsettled.length && <option value="unknown">日期待核实</option>}
                {days.map((d) => (
                  <option key={d} value={d}>
                    {dayLabel(d)}
                  </option>
                ))}
              </select>
              <label>
                <Search />
                <input
                  type="search"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                  aria-label="搜索费用明细"
                  placeholder={view === 'hospital' ? '项目、科目或金额' : '项目、商户或金额'}
                />
              </label>
            </div>
            <div className="bill-result" role="status">
              <span>
                {allCount} 笔
                {view === 'returned' ? ' · 原价' : view === 'self' || view === 'hospital' ? ' · 计入' : ' · 单列'}
              </span>
              <b>{yuan(sum(details))}</b>
            </div>
            {!allCount && (
              <div className="bill-none">
                <p>没有匹配的明细</p>
                <button className="outlined" onClick={() => go(view)}>
                  清除筛选
                </button>
              </div>
            )}
            {details.map((d) => (
              <details className="bill-day" key={view + d.day + date + q} open={view !== 'hospital' || !!date || !!q}>
                <summary>
                  <ChevronDown />
                  <strong>{dayLabel(d.day)}</strong>
                  <small>
                    {d.count} 笔{d.day === data.partialDay && view === 'hospital' ? ' · 截至拍摄时' : ''}
                  </small>
                  <b>{yuan(d.amount)}</b>
                </summary>
                {view === 'hospital' ? (
                  <HospitalList rows={d.bills} edit={open} />
                ) : (
                  <OrderList rows={d.orders} edit={open} />
                )}
              </details>
            ))}
          </>
        )}
      </section>
      <section className="panel bill-reconcile">
        <h2>
          <ReceiptText />
          自行花费怎么算
        </h2>
        <div className="bill-math">
          <span>
            原订单 · {s.self.length + s.meal.length + s.returned.length} 笔<b>{yuan(s.original)}</b>
          </span>
          <button onClick={() => go('returned')}>
            减去退货 · {s.returned.length} 笔<b>{yuan(-sum(s.returned))}</b>
          </button>
          <button onClick={() => go('meal')}>
            减去三餐 · {s.meal.length} 笔<b>{yuan(-sum(s.meal))}</b>
          </button>
          <button onClick={() => go('self')}>
            实际计入 · {s.self.length} 笔<b>{yuan(sum(s.self))}</b>
          </button>
        </div>
        <p className="hint">
          退货后净额 {yuan(s.net)}。{data.note}
        </p>
        <button className="link" disabled={disabled} onClick={() => (activate ? activate() : configure(true))}>
          <PencilLine />
          修改记账说明和清单截止日
        </button>
      </section>
      {change && upload && (
        <StatementUpload data={data} change={change} close={() => showUpload(false)} disabled={disabled} />
      )}
      {change && settings && (
        <Dialog title="记账说明" close={() => configure(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              change(
                {
                  ...data,
                  partialDay: String(form.get('day') || '') || undefined,
                  note: String(form.get('note') || '').trim(),
                },
                '说明已更新',
              );
              configure(false);
            }}
          >
            <div className="modalbody formstack">
              <label>
                清单尚未录全的日期（可清空）
                <input name="day" type="date" defaultValue={data.partialDay} max="9999-12-31" />
              </label>
              <label>
                记账备注
                <textarea name="note" rows={5} defaultValue={data.note} maxLength={500} />
              </label>
            </div>
            <div className="actions">
              <button type="button" onClick={() => configure(false)}>
                取消
              </button>
              <button disabled={disabled} className="primary">
                保存说明
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {change && editing && (
        <LedgerEditor
          previous={editing.previous}
          start={view === 'overview' ? 'self' : view}
          date={date}
          total={s.total}
          close={() => edit(undefined)}
          save={(next) => {
            const updated = changeLine(data, editing.previous, next);
            change(updated, next ? (editing.previous ? '记录已更新' : '已添加记录') : '已删除记录');
            edit(undefined);
            if (next) go(categoryOf(next), next.date);
            else if (date && !daysOf(updated).includes(date)) go(view);
          }}
        />
      )}
    </div>
  );
}
