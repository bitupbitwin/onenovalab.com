// Adapted from Baby Buddy v2.11.0 core/models.py (BSD-2-Clause).
// UTC duration validation is retained; Django storage is replaced with browser-local records.
import { z } from "zod";

export const babyEventSchema = z
  .object({
    id: z.string().min(1).max(80),
    kind: z.enum(["feeding", "sleep", "diaper"]),
    start: z.string().datetime(),
    end: z.string().datetime().optional(),
    amountMl: z.number().finite().min(0).max(2000).optional(),
    diaper: z.enum(["wet", "dirty", "both"]).optional(),
    notes: z.string().max(500),
  })
  .superRefine((event, ctx) => {
    if (event.kind === "sleep" && !event.end) ctx.addIssue({ code: "custom", message: "睡眠需要结束时间。" });
    if (event.end) {
      const duration = Date.parse(event.end) - Date.parse(event.start);
      if (duration <= 0 || duration > 86400000)
        ctx.addIssue({ code: "custom", message: "结束应晚于开始，单次记录不能超过 24 小时。" });
    }
  });
export type BabyEvent = z.infer<typeof babyEventSchema>;
export const babyDocumentSchema = z
  .object({
    format: z.literal("onenova-baby-buddy"),
    version: z.literal(1),
    childName: z.string().max(40),
    events: z.array(babyEventSchema).max(10000),
  })
  .superRefine((doc, ctx) => {
    if (new Set(doc.events.map((e) => e.id)).size !== doc.events.length)
      ctx.addIssue({ code: "custom", message: "记录编号重复。" });
    const sleeps = doc.events
      .filter((e) => e.kind === "sleep")
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 1; i < sleeps.length; i++)
      if (Date.parse(sleeps[i]!.start) < Date.parse(sleeps[i - 1]!.end!))
        ctx.addIssue({ code: "custom", message: "睡眠记录不能重叠。" });
  });
export type BabyDocument = z.infer<typeof babyDocumentSchema>;
export const initialBabyDocument: BabyDocument = {
  format: "onenova-baby-buddy",
  version: 1,
  childName: "",
  events: [],
};
export const shanghaiDay = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
export function shanghaiInput(date: Date) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return parts.replace(" ", "T");
}
export function fromShanghaiInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("请输入有效时间。");
  const date = new Date(value + ":00+08:00");
  if (!Number.isFinite(date.getTime()) || shanghaiInput(date) !== value) throw new Error("日期或时间不存在。");
  return date.toISOString();
}
export function babyEventsOnDay(events: BabyEvent[], day: string) {
  const from = Date.parse(day + "T00:00:00+08:00"),
    to = from + 86400000;
  return events.filter((e) =>
    e.kind === "sleep" && e.end
      ? Date.parse(e.start) < to && Date.parse(e.end) > from
      : Date.parse(e.start) >= from && Date.parse(e.start) < to,
  );
}
export function babySummary(events: BabyEvent[], day: string) {
  const from = Date.parse(day + "T00:00:00+08:00"),
    to = from + 86400000;
  const today = events.filter((e) => Date.parse(e.start) >= from && Date.parse(e.start) < to);
  const sleepMinutes = events
    .filter((e) => e.kind === "sleep" && e.end)
    .reduce(
      (sum, e) => sum + Math.max(0, Math.min(Date.parse(e.end!), to) - Math.max(Date.parse(e.start), from)) / 60000,
      0,
    );
  return {
    feedings: today.filter((e) => e.kind === "feeding").length,
    milkMl: today.reduce((sum, e) => sum + (e.kind === "feeding" ? e.amountMl || 0 : 0), 0),
    diapers: today.filter((e) => e.kind === "diaper").length,
    sleepMinutes,
  };
}
