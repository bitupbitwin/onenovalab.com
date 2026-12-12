// Copyright: Anki Software, LLC and contributors.
// GNU AGPL v3 or later. See /open-source/anki/NOTICE.txt.
// OneNova Lab 2026-12-12: port of classic scheduling in rslib/src/scheduler/states/.
// Learning steps 1m and 10m, relearning 10m, no fuzz or FSRS, elapsed 24h days.
export const DAY = 86400000;
export const LIMIT = 1000;
export function note(front, back) {
  if (
    typeof front !== "string" ||
    typeof back !== "string" ||
    !front.trim() ||
    !back.trim() ||
    front.length > 500 ||
    back.length > 2000 ||
    /[\0\t\r\n]/.test(front + back)
  ) {
    throw new Error("正反面都要有内容，最多各 500 和 2000 字，不含换行或制表符。");
  }
  return { front: front.trim(), back: back.trim() };
}
export function createCard(front, back) {
  return { ...note(front, back), due: 0, stage: "new", days: 0, ease: 2.5 };
}
export function choices(card, now) {
  const { days, ease, stage, due } = card;
  function learn(stage, seconds) {
    return { ...card, stage, due: now + seconds * 1000 };
  }
  function review(interval, delta = 0) {
    const days = Math.min(36500, interval);
    return { ...card, stage: "review", days, ease: Math.max(1.3, ease + delta), due: now + days * DAY };
  }
  if (stage === "relearn") return [learn("relearn", 600), learn("relearn", 900), review(days), review(days + 1)];
  if (stage !== "review") {
    const last = stage === "step2";
    return [
      learn("step1", 60),
      last ? learn("step2", 600) : learn("step1", 330),
      last ? review(1) : learn("step2", 600),
      review(4),
    ];
  }
  const late = Math.max(0, Math.floor((now - due) / DAY));
  const hard = Math.max(days + 1, Math.round(days * 1.2));
  const good = Math.max(hard + 1, Math.round((days + late / 2) * ease));
  const easy = Math.max(good + 1, Math.round((days + late) * ease * 1.3));
  return [
    { ...learn("relearn", 600), days: 1, ease: Math.max(1.3, ease - 0.2) },
    review(hard, -0.15),
    review(good),
    review(easy, 0.15),
  ];
}
export function interval(ms) {
  if (ms >= DAY) return Math.round(ms / DAY) + " 天";
  const seconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return (minutes ? minutes + " 分" : "") + (seconds % 60 ? " " + (seconds % 60) + " 秒" : "");
}
export function dueCards(cards, now) {
  return cards
    .filter((c) => c.due <= now)
    .sort((a, b) => Number(a.stage === "new") - Number(b.stage === "new") || a.due - b.due);
}
export function backup(cards) {
  return JSON.stringify({ format: "onenova-anki-v1", cards });
}
export function restore(text) {
  const data = JSON.parse(text);
  if (data?.format !== "onenova-anki-v1" || !Array.isArray(data.cards) || data.cards.length > LIMIT)
    throw Error("备份格式有误。");
  const seen = new Set();
  return data.cards.map((c) => {
    const fields = note(c.front, c.back);
    const { stage, days, ease, due } = c;
    if (
      seen.has(fields.front) ||
      !["new", "step1", "step2", "review", "relearn"].includes(stage) ||
      !Number.isInteger(days) ||
      days < 0 ||
      days > 36500 ||
      days > 0 !== ["review", "relearn"].includes(stage) ||
      !Number.isSafeInteger(due) ||
      due < 0 ||
      due > 8640000000000000 ||
      (stage === "new") !== (due === 0) ||
      !Number.isFinite(ease) ||
      ease < 1.3 ||
      ease > 1000
    )
      throw Error("卡片重复或复习进度有误。");
    seen.add(fields.front);
    return { ...fields, stage, days, ease, due };
  });
}
// Plain single-line Anki text, two columns. Quote fields with special characters.
function quote(s) {
  return /["#]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}
function readField(s) {
  if (!s.startsWith('"')) return s;
  if (!/^"(?:[^"]|"")*"$/.test(s)) throw Error("请检查引号是否成对。");
  return s.slice(1, -1).replaceAll('""', '"');
}
export function toTsv(cards) {
  return "#separator:tab\n#html:false\n" + cards.map((c) => quote(c.front) + "\t" + quote(c.back)).join("\n");
}
export function mergeTsv(cards, raw) {
  if (raw.length > 8000000) throw new Error("请分批导入。");
  const merged = cards.slice();
  const seen = new Set(cards.map((c) => c.front));
  for (const [i, line] of raw
    .replace(/^\uFEFF/, "")
    .split(/\r\n?|\n/)
    .entries()) {
    if (!line.trim() || line.startsWith("#")) continue;
    const fields = line.split("\t");
    if (fields.length !== 2) throw Error("第 " + (i + 1) + " 行需要两列，用制表符分隔。");
    const next = createCard(...fields.map(readField));
    if (seen.has(next.front)) continue;
    if (merged.length >= LIMIT) throw Error("卡片总数不能超过 " + LIMIT + " 张。");
    seen.add(next.front);
    merged.push(next);
  }
  return merged;
}
