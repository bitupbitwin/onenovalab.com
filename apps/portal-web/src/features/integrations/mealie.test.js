import { describe, expect, it } from "vitest";
import {
  monday,
  today,
  addDays,
  initial,
  weekOf,
  validate,
  shopping,
  pruneChecks,
  fillEmpty,
} from "../../../public/tools-static/mealie/model.js";
import { allEntries, entryScenes, productAction } from "../product/catalog";

function fixture() {
  const doc = initial();
  const week = weekOf(doc, "2026-12-07");
  doc.weeks.push(week);
  week.meals.push({ slot: 0, id: doc.recipes[0].id, people: 3 });
  return { doc, week };
}
describe("Mealie 中文本地版", () => {
  it("uses one live public entry even with the independent service off", () => {
    const results = allEntries().filter((e) => e.item.slug === "mealie");
    expect(results).toHaveLength(1);
    expect(entryScenes(results[0])).toEqual(["life", "family"]);
    expect(productAction(results[0].item)).toEqual({ kind: "tool", href: "/tools/mealie" });
  });
  it("uses Monday in Beijing including Sunday and year boundaries", () => {
    expect(monday(today(new Date("2026-12-13T15:59:59Z")))).toBe("2026-12-07");
    expect(monday(today(new Date("2026-12-13T16:00:00Z")))).toBe("2026-12-14");
    expect(monday("2027-01-01")).toBe("2026-12-28");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
  it("fills 21 slots once while preserving manual portions and other weeks", () => {
    const { doc, week } = fixture();
    fillEmpty(doc, week, () => 0);
    fillEmpty(doc, week, () => 0);
    expect(week.meals).toHaveLength(21);
    expect(week.meals[0].people).toBe(3);
    expect(new Set(week.meals.map((m) => m.id)).size).toBe(21);
    expect(weekOf(doc, "2026-12-14").meals).toHaveLength(0);
    expect(validate(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });
  it("scales portions, normalizes equivalent units and separates count from weight", () => {
    const { doc, week } = fixture();
    week.extras.push(
      { name: "牛奶", qty: 0.5, unit: "升" },
      { name: "燕麦片", qty: 1, unit: "斤" },
      { name: "香蕉", qty: 0.25, unit: "千克" },
    );
    expect(shopping(doc, week).map((r) => r.amount)).toEqual(["1100 毫升", "620 克", "1.5 根", "250 克"]);
  });
  it("merges identical ingredients across dishes before rounding", () => {
    const { doc, week } = fixture();
    doc.recipes[0].base = 3;
    for (const slot of [0, 1, 2]) week.meals[slot] = { id: doc.recipes[0].id, slot, people: 1 };
    expect(shopping(doc, week).map((r) => r.amount)).toEqual(["400 毫升", "80 克", "1 根"]);
  });
  it("resets only checks whose required amount changed", () => {
    const { doc, week } = fixture();
    week.checks = shopping(doc, week).map((row) => row.token);
    doc.recipes[0].items[0].qty = 50;
    pruneChecks(doc);
    expect(shopping(doc, week).map((row) => row.checked)).toEqual([false, true, true]);
    week.meals = [];
    pruneChecks(doc);
    expect(week.checks).toHaveLength(0);
  });
  it("rejects broken references, duplicates, invalid dates and invalid amounts", () => {
    for (const change of [
      (d, w) => (w.meals[0].id = "unknown"),
      (d, w) => w.meals.push(w.meals[0]),
      (d, w) => (w.start = "2025-02-29"),
      (d, w) => (w.people = 0),
      (d) => (d.recipes[0].items[0].qty = -1),
      (d) => (d.recipes[0].items[0].qty = NaN),
      (d) => (d.recipes[0].items[0].qty = 1.123),
      (d) => (d.recipes[0].items[0].unit = "unknown"),
      (d) => (d.recipes[0].name = d.recipes[1].name),
    ]) {
      const { doc, week } = fixture();
      change(doc, week);
      expect(() => validate(doc)).toThrow();
    }
  });
});
