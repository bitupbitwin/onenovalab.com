'use client';

import { useEffect, useState } from 'react';
import { appliances, car, elapsedDays, readBudget, rooms, total, type Budget } from './records';

const storage = 'life-appliances-v1';
const number = (n: number) => n.toLocaleString('zh-CN');
const original = total(appliances, {});
const panel = 'border-line bg-surface rounded-[var(--radius-lg)] border p-4 sm:p-5';

export function AppliancePlanner() {
  const [budget, setBudget] = useState<Budget>({});
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    try {
      setBudget(readBudget(localStorage.getItem(storage) ?? '{}'));
    } catch {
      setOffline(true);
    }
  }, []);

  function save(next: Budget) {
    setBudget(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }

  const sum = total(appliances, budget);
  const count = appliances.filter(([, model]) => !budget[model]?.excluded).length;
  return (
    <section aria-label="家电预算试算" className="my-4 grid gap-2.5 text-sm">
      <div className="bg-subtle rounded-[var(--radius-lg)] p-3">
        <p>当前预算 · 已选 {count} / {appliances.length} 件</p>
        <p aria-live="polite" className="on-numeric my-1 text-2xl font-semibold">¥{number(sum)}</p>
        <p>原清单 ¥{number(original)}{sum !== original && ' · ' + (sum > original ? '增加' : '节省') + ' ¥' + number(Math.abs(sum - original))}</p>
        <div className="my-2 flex h-2 overflow-hidden rounded-full" aria-hidden="true">
          {rooms.map((room, i) => (
            <span key={room.name} style={{ width: sum ? total(room.items, budget) / sum * 100 + '%' : 0, background: colors[i] }} />
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          {rooms.map((room, i) => (
            <li key={room.name} className="flex flex-wrap items-center gap-x-1.5 text-xs">
              <span className="size-2 rounded-full" style={{ background: colors[i] }} />
              {room.name} <b className="on-numeric">¥{number(total(room.items, budget))}</b>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-muted text-xs leading-relaxed">
        型号与参考价按原图整理，两款马桶各算一件。可取消勾选或填写自己的报价（整数元），留空沿用原价。
        {offline ? '浏览器存储不可用，改动仅本次有效。' : '改动只保存在当前浏览器。'}
      </p>
      {rooms.map(({ name, items }) => (
        <div key={name} className="border-line bg-surface rounded-xl border px-3 pt-2">
          <h2 className="mb-2 flex justify-between font-semibold">{name}<span className="on-numeric">¥{number(total(items, budget))}</span></h2>
          {items.map(([kind, model, price, note]) => {
            const choice = budget[model];
            return (
              <div key={model} className="border-line grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t py-2">
                <label className="flex cursor-pointer items-start gap-2">
                  <input type="checkbox" className="mt-1 size-4 shrink-0 accent-current"
                    checked={!choice?.excluded}
                    onChange={(e) => save({ ...budget, [model]: { ...choice, excluded: !e.target.checked } })} />
                  <span className={choice?.excluded ? 'text-muted line-through' : ''}>
                    <b>{kind}</b> · {model}
                    <small className="text-muted mt-1 block text-xs leading-relaxed">{note}</small>
                  </span>
                </label>
                <label className="text-muted flex flex-col items-end gap-1 text-xs sm:flex-row sm:items-center sm:gap-2">
                  <input aria-label={kind + ' ' + model + ' 报价（元）'} inputMode="numeric" maxLength={7}
                    disabled={choice?.excluded} placeholder={String(price)} value={choice?.price ?? ''}
                    className="border-line-strong text-fg w-[5.5rem] rounded-md border px-2 py-1 text-right text-base disabled:opacity-40"
                    onChange={(e) => {
                      const price = e.target.value;
                      if (/^\d{0,7}$/.test(price)) save({ ...budget, [model]: { price } });
                    }} />
                  原价 ¥{number(price)}
                </label>
              </div>
            );
          })}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <strong className="on-numeric">合计 ¥{number(sum)}</strong>
        <button type="button" className="border-line-strong rounded-full border px-4 py-2" onClick={() => {
          if (window.confirm('恢复原清单？本机保存的家电报价和勾选将被替换。')) save({});
        }}>恢复原清单</button>
      </div>
    </section>
  );
}

const colors = ['#b05a35', '#348276', '#607ca5', '#bb8b38'];

export function CarRecord() {
  return (
    <section className={panel + ' my-6'} aria-label="用车快照">
      <p className="text-muted text-sm">购车后 {elapsedDays} 天 · 截至 {car.recorded}</p>
      <p className="on-numeric my-4 text-4xl font-semibold">{number(car.km)} <span className="text-base">km</span></p>
      <div className="border-line flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div><p className="text-muted text-xs">{car.bought} · 购车</p><strong>{car.initial} km</strong></div>
        <span aria-hidden="true">→</span>
        <div><p className="text-muted text-xs">{car.recorded} · 记录</p><strong>{car.range} km</strong></div>
      </div>
      <p className="bg-subtle mt-4 rounded-lg p-3 text-sm">表显续航变化 {car.range - car.initial} km（相对初始读数 {((car.range / car.initial - 1) * 100).toFixed(2)}%）</p>
    </section>
  );
}
