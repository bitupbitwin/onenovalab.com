"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/features/shared/Button";
import { Field, inputClass, ToolPanel } from "../ToolPanel";
import { downloadFile, readJson, useLocalDocument } from "../local-document";
import {
  getBalances,
  getSuggestedReimbursements,
  initialSplitDocument,
  money,
  splitDocumentSchema,
  yuanToCents,
  type Expense,
} from "./model";

export default function SpliitTool() {
  const {
    value: doc,
    setValue: setDoc,
    ready,
    issue,
  } = useLocalDocument("onenova-spliit:v1", splitDocumentSchema, initialSplitDocument);
  const [title, setTitle] = useState(""),
    [amount, setAmount] = useState(""),
    [paidBy, setPaidBy] = useState("p1"),
    [mode, setMode] = useState<Expense["splitMode"]>("EVENLY");
  const [excluded, setExcluded] = useState<string[]>([]),
    [weights, setWeights] = useState<Record<string, string>>({}),
    [error, setError] = useState("");
  const names = Object.fromEntries(doc.participants.map((p) => [p.id, p.name])),
    balances = getBalances(doc),
    reimbursements = getSuggestedReimbursements(balances);
  function add(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const entry: Expense = {
        id: crypto.randomUUID(),
        title,
        amount: yuanToCents(amount),
        paidBy: doc.participants.some((p) => p.id === paidBy) ? paidBy : doc.participants[0]!.id,
        splitMode: mode,
        paidFor: doc.participants
          .filter((p) => !excluded.includes(p.id))
          .map((p) => ({ participantId: p.id, shares: mode === "EVENLY" ? 1 : Number(weights[p.id] ?? "1") })),
      };
      setDoc(splitDocumentSchema.parse({ ...doc, expenses: [...doc.expenses, entry] }));
      setTitle("");
      setAmount("");
    } catch (e) {
      setError(
        e instanceof Error && !("issues" in e)
          ? e.message
          : doc.participants.some((p) => !p.name.trim())
            ? "请先为每位参与人填写非空名称。"
            : "请填写账目、有效分摊份数，并至少选择一名参与人。",
      );
    }
  }
  return (
    <div className="grid gap-6">
      <p className="text-muted text-sm">
        人民币记账，金额以“分”精确分配；尾数按账目编号轮换分摊。本设备保存，无分享链接或云同步。
      </p>
      {(error || issue) && (
        <p role="alert" className="text-red-700">
          {error || issue}
        </p>
      )}
      <ToolPanel title="这次和谁一起分账">
        <div className="grid gap-3">
          <Field title="账本名称">
            <input
              className={inputClass}
              maxLength={80}
              value={doc.name}
              disabled={!ready}
              onChange={(e) => setDoc({ ...doc, name: e.target.value })}
            />
          </Field>
          {doc.participants.map((p) => (
            <div key={p.id} className="flex gap-2">
              <input
                aria-label="参与人名称"
                className={inputClass}
                value={p.name}
                maxLength={40}
                onChange={(e) =>
                  setDoc({
                    ...doc,
                    participants: doc.participants.map((person) =>
                      person.id === p.id ? { ...person, name: e.target.value } : person,
                    ),
                  })
                }
              />
              <Button
                size="sm"
                disabled={
                  doc.participants.length <= 2 ||
                  doc.expenses.some((e) => e.paidBy === p.id || e.paidFor.some((s) => s.participantId === p.id))
                }
                onClick={() =>
                  setDoc({ ...doc, participants: doc.participants.filter((person) => person.id !== p.id) })
                }
              >
                移除
              </Button>
            </div>
          ))}
          <div>
            <Button
              disabled={!ready || doc.participants.length >= 30}
              onClick={() =>
                setDoc({ ...doc, participants: [...doc.participants, { id: crypto.randomUUID(), name: "新参与人" }] })
              }
            >
              添加参与人
            </Button>
          </div>
        </div>
      </ToolPanel>
      <ToolPanel title="记一笔支出">
        <form className="grid gap-4" onSubmit={add}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field title="账目说明">
              <input
                className={inputClass}
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field title="金额（元）">
              <input
                className={inputClass}
                required
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field title="谁付的钱">
              <select className={inputClass} value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                {doc.participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field title="分摊方式">
              <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
                <option value="EVENLY">平均分摊</option>
                <option value="BY_SHARES">按份数分摊</option>
              </select>
            </Field>
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm">谁参与这笔支出</legend>
            {doc.participants.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-10 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!excluded.includes(p.id)}
                    onChange={(e) =>
                      setExcluded(e.target.checked ? excluded.filter((id) => id !== p.id) : [...excluded, p.id])
                    }
                  />
                  {p.name}
                </label>
                {mode === "BY_SHARES" && !excluded.includes(p.id) && (
                  <input
                    aria-label={p.name + "的份数"}
                    type="number"
                    min="1"
                    max="10000"
                    step="1"
                    className={inputClass + " max-w-28"}
                    value={weights[p.id] ?? "1"}
                    onChange={(e) => setWeights({ ...weights, [p.id]: e.target.value })}
                  />
                )}
              </div>
            ))}
          </fieldset>
          <div>
            <Button type="submit" variant="primary" disabled={!ready}>
              保存支出
            </Button>
          </div>
        </form>
      </ToolPanel>
      <ToolPanel title="还差谁多少钱">
        <ul className="grid gap-2">
          {doc.participants.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 border-b border-line py-2">
              <span>{p.name}</span>
              <span>
                {(balances[p.id] ?? 0) > 0 ? "应收" : (balances[p.id] ?? 0) < 0 ? "应付" : "已平账"} ¥
                {money(Math.abs(balances[p.id] ?? 0))}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 grid gap-3">
          {reimbursements.length ? (
            reimbursements.map((r) => (
              <div key={r.from + r.to} className="flex flex-wrap items-center justify-between gap-3">
                <p>
                  {names[r.from]} → {names[r.to]}：¥{money(r.amount)}
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    if (!confirm("确认这笔转账已在现实中完成？")) return;
                    setDoc(
                      splitDocumentSchema.parse({
                        ...doc,
                        expenses: [
                          ...doc.expenses,
                          {
                            id: crypto.randomUUID(),
                            title: "结算：" + names[r.from] + " → " + names[r.to],
                            amount: r.amount,
                            paidBy: r.from,
                            splitMode: "EVENLY",
                            paidFor: [{ participantId: r.to, shares: 1 }],
                          },
                        ],
                      }),
                    );
                  }}
                >
                  记录已结算
                </Button>
              </div>
            ))
          ) : (
            <p className="text-muted">当前没有待结算金额。</p>
          )}
        </div>
      </ToolPanel>
      <ToolPanel title="账目明细">
        {!doc.expenses.length ? (
          <p className="text-muted">先记一笔，余额会自动算好。</p>
        ) : (
          <ul className="grid gap-3">
            {[...doc.expenses].reverse().map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2">
                <div>
                  <p className="break-words font-medium">
                    {e.title} · ¥{money(e.amount)}
                  </p>
                  <p className="text-muted text-sm">
                    {names[e.paidBy]} 支付 · {e.paidFor.map((p) => names[p.participantId]).join("、")}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    if (confirm("删除这笔账目并重新计算余额？"))
                      setDoc({ ...doc, expenses: doc.expenses.filter((row) => row.id !== e.id) });
                  }}
                >
                  删除
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ToolPanel>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => downloadFile(JSON.stringify(doc, null, 2), "spliit-backup.json")}>导出账本</Button>
        <label className="border-line-strong inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4">
          导入账本
          <input
            type="file"
            className="sr-only"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const next = splitDocumentSchema.parse(await readJson(f));
                if (confirm("替换当前本地账本？请先导出备份。")) {
                  setDoc(next);
                  setPaidBy(next.participants[0]!.id);
                  setExcluded([]);
                  setWeights({});
                }
                setError("");
              } catch {
                setError("备份无效：检查参与人、金额、分摊及账本版本。");
              }
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </div>
  );
}
