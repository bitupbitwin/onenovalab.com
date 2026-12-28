import { useState } from 'react';
import { Dialog } from './forms';
import { today } from './model';
import { categoryOf, contribution, labels, money, toCents, type Category, type Line } from './ledger';

type Props = {
  previous?: Line;
  start: Category;
  date: string;
  total: number;
  close: () => void;
  save: (next?: Line) => void;
};

export function LedgerEditor({ previous, start, date, total, close, save }: Props) {
  const order = previous && 'id' in previous ? previous : undefined;
  const charge = previous && 'no' in previous ? previous : undefined;
  const [kind, select] = useState<Category>(previous ? categoryOf(previous) : start);
  const [amount, setAmount] = useState(previous ? (previous.amount / 100).toFixed(2) : '');
  const [price, setPrice] = useState(charge ? (charge.price / 100).toFixed(2) : '');
  const [qty, setQty] = useState(charge?.qty ?? '1');
  const [deleting, confirm] = useState(false);
  const [error, notify] = useState('');
  const hospital = kind === 'hospital';
  const cents = toCents(amount);
  const base = total - (previous ? contribution(previous) : 0);
  const newTotal = base + (!deleting && (hospital || kind === 'self') ? (cents ?? 0) : 0);
  const explanation = {
    hospital: '计入住院清单。金额按单价和数量计算，也可按实际清单修改。',
    self: '计入住院相关费用。早餐、午餐、晚餐和订餐请选择「日常三餐」。',
    meal: '单独列出，不计入住院相关费用。',
    returned: '保留原价，计入金额为零。原订单已存在时，请直接修改原订单分类。',
    payment: '单独记录付款，避免重复计入住院清单。',
  };
  function recalc(unit: string, count: string) {
    setPrice(unit);
    setQty(count);
    const p = toCents(unit);
    if (p !== null && Number(count) > 0) setAmount((Math.round(p * Number(count)) / 100).toFixed(2));
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (deleting) return;
    const fields = new FormData(e.currentTarget);
    const get = (key: string) => String(fields.get(key) ?? '').trim();
    const day = get('date');
    const name = get('name');
    if (!name || cents === null || !day || day.length !== 10)
      return notify('请输入项目名、日期和有效金额，金额最多两位小数。');
    if (hospital) {
      const unit = toCents(price);
      if (!get('group') || unit === null || !/^\d{1,8}(?:\.\d{1,6})?$/.test(qty) || Number(qty) <= 0)
        return notify('请填写科目、单价和大于零的数量。');
      save({ date: day, no: 0, name, amount: cents, price: unit, qty, group: get('group') });
    } else {
      save({
        date: day,
        id: '',
        kind,
        name,
        amount: cents,
        time: get('time') || '未显示',
        channel: get('channel') || '未记录',
        merchant: get('merchant'),
        note: get('note'),
      });
    }
  }
  return (
    <Dialog title={previous ? '编辑记录' : '新增记录'} close={close}>
      <form onSubmit={submit}>
        <div className="modalbody formstack">
          <div className="fields">
            <label>
              分类
              <select value={kind} onChange={(e) => select(e.target.value as Category)}>
                <option value="hospital">住院清单</option>
                {Object.entries(labels).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              日期
              <input required name="date" type="date" defaultValue={previous?.date || date || today()} />
            </label>
          </div>
          <label>
            项目名称
            <input name="name" required maxLength={160} defaultValue={previous?.name} />
          </label>
          {hospital ? (
            <div key="hospital" className="fields">
              <label>
                科目
                <input
                  name="group"
                  required
                  maxLength={80}
                  defaultValue={charge?.group}
                  placeholder="例如护理费"
                />
              </label>
              <label>
                数量
                <input
                  inputMode="decimal"
                  required
                  value={qty}
                  onChange={(e) => recalc(price, e.target.value)}
                />
              </label>
              <label>
                单价（元）
                <input
                  inputMode="decimal"
                  required
                  value={price}
                  onChange={(e) => recalc(e.target.value, qty)}
                />
              </label>
              {amountField()}
            </div>
          ) : (
            <div key="order" className="fields">
              {amountField()}
              <label>
                时间（选填）
                <input
                  type="time"
                  name="time"
                  defaultValue={order?.time === '未显示' ? '' : order?.time}
                />
              </label>
              <label>
                支付渠道
                <input
                  name="channel"
                  maxLength={40}
                  defaultValue={order?.channel}
                  placeholder="微信、美团等"
                />
              </label>
              <label>
                商户
                <input name="merchant" maxLength={160} defaultValue={order?.merchant} />
              </label>
              <label className="full-field">
                备注
                <input name="note" maxLength={300} defaultValue={order?.note} />
              </label>
            </div>
          )}
          <p className="hint">{explanation[kind]}</p>
          <div className="bill-result">
            <span>{deleting ? '删除后合计' : '保存后合计'}</span>
            <b>¥{money(newTotal)}</b>
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {deleting && previous && (
            <p role="alert">
              确认删除「{previous.name}」¥{money(previous.amount)}？
            </p>
          )}
        </div>
        <div className="actions">
          {previous && (
            <button className="danger" type="button" onClick={() => (deleting ? save() : confirm(true))}>
              {deleting ? '确认删除' : '删除'}
            </button>
          )}
          <button type="button" onClick={() => (deleting ? confirm(false) : close())}>
            取消
          </button>
          {!deleting && (
            <button className="primary" type="submit">
              保存记录
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
  function amountField() {
    return (
      <label>
        {kind === 'returned' ? '原价' : '金额'}（元）
        <input
          inputMode="decimal"
          required
          maxLength={12}
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
    );
  }
}
