// OneNova Lab 2026-12-12, AGPL-3.0. Mealie-inspired recipe and shopping models.
import { initialRecipes } from "./recipes.js";
export const units = [
  "克",
  "千克",
  "毫升",
  "升",
  "斤",
  "个",
  "根",
  "片",
  "颗",
  "块",
  "朵",
  "条",
  "瓣",
  "把",
  "盒",
  "袋",
  "瓶",
  "包",
  "份",
  "勺",
  "只",
  "张",
  "棵",
  "枚",
  "罐",
  "碗",
];
export const meals = ["早餐", "午餐", "晚餐"];
export const weekdays = Array.from("一二三四五六日", (c) => "周" + c);
export function addDays(day, offset) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function monday(day) {
  return addDays(day, -((new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7));
}
export function today(date = new Date()) {
  return new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}
export function initial() {
  return { format: "onenova-mealie-v1", recipes: initialRecipes(), weeks: [] };
}
export function weekOf(doc, start) {
  return doc.weeks.find((w) => w.start === start) ?? { start, people: 2, meals: [], extras: [], checks: [] };
}
const text = (value, max) =>
  typeof value === "string" && value.trim() !== "" && value.length <= max && !/[\x00-\x1f]/.test(value);
const count = (n) => Number.isInteger(n) && n > 0 && n <= 20;
const unique = (values) => new Set(values).size === values.length;
const keyName = (name) => name.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
export function validateItem(item) {
  if (
    !text(item.name, 40) ||
    !units.includes(item.unit) ||
    !Number.isFinite(item.qty) ||
    item.qty <= 0 ||
    item.qty > 100000 ||
    Number(item.qty.toFixed(2)) !== item.qty
  )
    throw Error("请填写食材名、单位和用量。用量应在 0.01 到 100000 之间，最多两位小数。");
}
export function validate(doc) {
  if (doc?.format !== "onenova-mealie-v1" || !Array.isArray(doc.recipes) || !Array.isArray(doc.weeks))
    throw Error("请选择本站的菜单备份。");
  const { recipes, weeks } = doc;
  if (recipes.length > 300 || weeks.length > 156) throw Error("最多保存 300 道菜和 156 周记录。");
  if (!unique(recipes.map((r) => r.id)) || !unique(weeks.map((w) => w.start))) throw Error("重复的食谱编号或周记录。");
  const ids = new Set();
  for (const r of recipes) {
    if (
      !text(r.id, 64) ||
      !text(r.name, 40) ||
      typeof r.steps !== "string" ||
      r.steps.length > 1600 ||
      !count(r.base) ||
      typeof r.favorite !== "boolean" ||
      typeof r.breakfast !== "boolean" ||
      !Array.isArray(r.items) ||
      !r.items.length ||
      r.items.length > 30
    )
      throw Error("请填写菜名、1 至 20 人份、1 至 30 种食材，做法最多 1600 字。");
    r.items.forEach(validateItem);
    ids.add(r.id);
  }
  if (!unique(recipes.map((r) => keyName(r.name)))) throw Error("菜名已存在，请换个名称或编辑原菜谱。");
  for (const w of weeks) {
    if (
      !text(w.start, 10) ||
      !/^\d{4}-\d\d-\d\d$/.test(w.start) ||
      monday(w.start) !== w.start ||
      !count(w.people) ||
      !Array.isArray(w.meals) ||
      w.meals.length > 126 ||
      !Array.isArray(w.extras) ||
      w.extras.length > 100 ||
      !Array.isArray(w.checks) ||
      w.checks.length > 3880 ||
      !w.checks.every((k) => text(k, 1024))
    )
      throw Error("周记录有误或已超过每周 100 项额外采购上限。");
    w.extras.forEach(validateItem);
    const slots = Array.from({ length: 21 }, () => new Set());
    for (const dish of w.meals) {
      const group = slots[dish.slot];
      if (
        !Number.isInteger(dish.slot) ||
        !group ||
        !ids.has(dish.id) ||
        !count(dish.people) ||
        group.has(dish.id) ||
        group.size >= 6
      )
        throw Error("每餐最多 6 道不同的菜，每道菜可选 1 至 20 人份。");
      group.add(dish.id);
    }
  }
  return doc;
}
export function fillEmpty(doc, week, random = Math.random) {
  const used = new Set(week.meals.map((m) => m.id));
  for (let slot = 0; slot < 21; slot++) {
    if (week.meals.some((m) => m.slot === slot)) continue;
    const group = doc.recipes.filter((r) => r.breakfast === (slot % 3 === 0));
    if (!group.length) continue;
    const fresh = group.filter((r) => !used.has(r.id));
    const pool = fresh.length ? fresh : group;
    const recipe = pool[Math.floor(random() * pool.length)];
    week.meals.push({ slot, id: recipe.id, people: week.people });
    used.add(recipe.id);
  }
}
export function quantity(n) {
  if (n > 0 && n < 0.01) return "<0.01";
  return String(Number(n.toFixed(2)));
}
export function shopping(doc, week) {
  const rows = new Map();
  // Sum scaled quantities before rounding. Never infer weights from counts.
  function add(item, scale, source) {
    const { name, qty, unit } = item;
    const [u, factor] =
      unit === "千克" ? ["克", 1000] : unit === "斤" ? ["克", 500] : unit === "升" ? ["毫升", 1000] : [unit, 1];
    const key = JSON.stringify([keyName(name), u]);
    const row = rows.get(key) ?? { name: name.trim(), unit: u, qty: 0, sources: new Set() };
    row.qty += qty * factor * scale;
    row.sources.add(source);
    rows.set(key, row);
  }
  const recipes = new Map(doc.recipes.map((r) => [r.id, r]));
  for (const meal of week.meals) {
    const r = recipes.get(meal.id);
    for (const item of r.items) add(item, meal.people / r.base, r.name);
  }
  for (const extra of week.extras) add(extra, 1, "额外采购");
  const checked = new Set(week.checks);
  return Array.from(rows, ([key, row]) => {
    const token = key + "@" + row.qty.toFixed(6);
    return { ...row, token, checked: checked.has(token), amount: quantity(row.qty) + " " + row.unit };
  });
}
export function pruneChecks(doc) {
  for (const w of doc.weeks) {
    if (w.checks.length)
      w.checks = shopping(doc, w)
        .filter((row) => row.checked)
        .map((row) => row.token);
  }
}
