"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/features/shared/Button";
import { Field, inputClass, ToolPanel } from "../ToolPanel";
import { downloadFile, readJson, useLocalDocument } from "../local-document";
import {
  babyDocumentSchema,
  babyEventSchema,
  babyEventsOnDay,
  babySummary,
  fromShanghaiInput,
  initialBabyDocument,
  shanghaiDay,
  shanghaiInput,
  type BabyEvent,
} from "./model";

const names = { feeding: "喂养", sleep: "睡眠", diaper: "尿布" };
export default function BabyBuddyTool() {
  const {
    value: doc,
    setValue: setDoc,
    ready,
    issue,
  } = useLocalDocument("onenova-baby-buddy:v1", babyDocumentSchema, initialBabyDocument);
  const [kind, setKind] = useState<BabyEvent["kind"]>("feeding");
  const [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [amount, setAmount] = useState(""),
    [notes, setNotes] = useState(""),
    [diaper, setDiaper] = useState<"wet" | "dirty" | "both">("wet");
  const [day, setDay] = useState(() => shanghaiDay(new Date())),
    [editing, setEditing] = useState<string>(),
    [error, setError] = useState("");
  const summary = babySummary(doc.events, day);
  const events = babyEventsOnDay(doc.events, day).sort((a, b) => b.start.localeCompare(a.start));
  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const from = fromShanghaiInput(start || shanghaiInput(new Date()));
      const until = kind === "sleep" ? fromShanghaiInput(end) : undefined;
      if (Date.parse(from) > Date.now() + 60000 || (until && Date.parse(until) > Date.now() + 60000))
        throw new Error("不能记录未来发生的事件。");
      const entry = babyEventSchema.parse({
        id: editing || crypto.randomUUID(),
        kind,
        start: from,
        end: until,
        amountMl: kind === "feeding" && amount !== "" ? Number(amount) : undefined,
        diaper: kind === "diaper" ? diaper : undefined,
        notes,
      });
      const next = babyDocumentSchema.parse({ ...doc, events: [...doc.events.filter((e) => e.id !== editing), entry] });
      setDoc(next);
      setNotes("");
      setAmount("");
      setEditing(undefined);
      setStart("");
      setEnd("");
    } catch (e) {
      setError(e instanceof Error && !("issues" in e) ? e.message : "请检查时间、奶量及是否有重叠的睡眠记录。");
    }
  }
  function edit(entry: BabyEvent) {
    setEditing(entry.id);
    setKind(entry.kind);
    setStart(shanghaiInput(new Date(entry.start)));
    setEnd(entry.end ? shanghaiInput(new Date(entry.end)) : "");
    setAmount(entry.amountMl === undefined ? "" : String(entry.amountMl));
    setDiaper(entry.diaper || "wet");
    setNotes(entry.notes);
  }
  return (
    <div className="grid gap-6">
      <p className="text-muted text-sm">
        时间统一为北京时间。记录只存在本设备浏览器，请定期导出；清理浏览器会删除记录。本工具用于记事，不提供医疗判断。
      </p>
      {(issue || error) && (
        <p role="alert" className="text-red-700">
          {error || issue}
        </p>
      )}
      <ToolPanel title="宝宝的日常">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field title="宝宝昵称（可选）">
            <input
              className={inputClass}
              maxLength={40}
              value={doc.childName}
              disabled={!ready}
              onChange={(e) => setDoc({ ...doc, childName: e.target.value })}
            />
          </Field>
          <Field title="查看日期">
            <input
              className={inputClass}
              type="date"
              value={day}
              onChange={(e) => {
                if (e.target.value) setDay(e.target.value);
              }}
            />
          </Field>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["喂养次数", summary.feedings],
            ["记录奶量", summary.milkMl + " ml"],
            ["睡眠时长", Math.round(summary.sleepMinutes) + " 分钟"],
            ["换尿布", summary.diapers],
          ].map(([label, value]) => (
            <div key={label} className="bg-bg rounded-lg p-3">
              <dt className="text-muted text-sm">{label}</dt>
              <dd className="mt-1 text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </ToolPanel>
      <ToolPanel title={editing ? "修改记录" : "添加记录"}>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field title="记录类型">
              <select
                className={inputClass}
                value={kind}
                onChange={(e) => setKind(e.target.value as BabyEvent["kind"])}
              >
                {Object.entries(names).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field title="开始时间（北京时间）">
              <input
                className={inputClass}
                type="datetime-local"
                value={start}
                onInput={(e) => setStart(e.currentTarget.value)}
                onChange={(e) => setStart(e.target.value)}
                placeholder="留空为现在"
              />
            </Field>
            {kind === "sleep" && (
              <Field title="结束时间（北京时间）">
                <input
                  required
                  className={inputClass}
                  type="datetime-local"
                  value={end}
                  onInput={(e) => setEnd(e.currentTarget.value)}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </Field>
            )}
            {kind === "feeding" && (
              <Field title="奶量 ml（亲喂可留空）">
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="2000"
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>
            )}
            {kind === "diaper" && (
              <Field title="尿布情况">
                <select
                  className={inputClass}
                  value={diaper}
                  onChange={(e) => setDiaper(e.target.value as typeof diaper)}
                >
                  <option value="wet">尿湿</option>
                  <option value="dirty">便便</option>
                  <option value="both">两者都有</option>
                </select>
              </Field>
            )}
          </div>
          <Field title="备注">
            <textarea className={inputClass} value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="primary" disabled={!ready}>
              保存记录
            </Button>
            {editing && (
              <Button
                onClick={() => {
                  setEditing(undefined);
                  setNotes("");
                  setAmount("");
                  setDiaper("wet");
                  setStart("");
                  setEnd("");
                  setError("");
                }}
              >
                取消修改
              </Button>
            )}
          </div>
        </form>
      </ToolPanel>
      <ToolPanel title="当天时间线">
        {!events.length ? (
          <p className="text-muted">这一天还没有记录。</p>
        ) : (
          <ul className="grid gap-3">
            {events.map((entry) => (
              <li key={entry.id} className="border-line rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <strong>
                    {names[entry.kind]} ·{" "}
                    {new Date(entry.start).toLocaleTimeString("zh-CN", {
                      timeZone: "Asia/Shanghai",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {entry.end
                      ? " → " +
                        new Date(entry.end).toLocaleString("zh-CN", {
                          timeZone: "Asia/Shanghai",
                          month: "numeric",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}
                  </strong>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => edit(entry)}>
                      修改
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        if (confirm("删除这条记录？"))
                          setDoc({ ...doc, events: doc.events.filter((e) => e.id !== entry.id) });
                      }}
                    >
                      删除
                    </Button>
                  </div>
                </div>
                {entry.amountMl !== undefined && <p>{entry.amountMl} ml</p>}
                {entry.diaper && <p>{{ wet: "尿湿", dirty: "便便", both: "尿湿与便便" }[entry.diaper]}</p>}
                {entry.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{entry.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </ToolPanel>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => downloadFile(JSON.stringify(doc, null, 2), "baby-buddy-backup.json")}>
          导出全部记录
        </Button>
        <label className="border-line-strong inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4">
          导入备份
          <input
            className="sr-only"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const next = babyDocumentSchema.parse(await readJson(f));
                if (confirm("导入将替换本设备的宝宝记录，请先导出备份。继续吗？")) setDoc(next);
                setError("");
              } catch {
                setError("备份格式不正确或包含无效、重复、重叠记录。");
              }
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </div>
  );
}
