import { describe, expect, it } from "vitest";
import { convertBase, createIds, transcode } from "../../../public/tools-static/it-tools/model.js";
import {
  DAY,
  LIMIT,
  createCard,
  choices,
  dueCards,
  restore,
  backup,
  mergeTsv,
  toTsv,
} from "../../../public/tools-static/anki/model.js";
import { allEntries, entryScenes, searchEntries, productAction } from "../product/catalog";

describe("local tools", () => {
  it.each([
    ["it-tools", "work", "Base64"],
    ["anki", "learning", "闪卡"],
  ])("one searchable entry for %s", (slug, scene, term) => {
    const matches = allEntries().filter((e) => e.item.slug === slug);
    expect(matches).toHaveLength(1);
    expect(searchEntries(allEntries(), term)).toContainEqual(matches[0]);
    expect(entryScenes(matches[0])).toEqual([scene]);
    expect(productAction(matches[0].item)).toEqual({ kind: "tool", href: "/tools/" + slug });
  });
  it("converts large signed values and checks digits", () => {
    expect(convertBase("-0xFFFFFFFFFFFFFFFF", 16, 10)).toBe("-18446744073709551615");
    expect(convertBase("0B1011", 2, 16)).toBe("B");
    expect(convertBase("-0", 8, 10)).toBe("0");
    for (const value of ["", "0x", "1g", "8".repeat(2049)]) expect(() => convertBase(value, 16, 2)).toThrow();
  });
  it.each(["base64", "safe", "url", "entity", "binary"])("round trips UTF-8 using %s", (mode) => {
    const text = "\uFEFF测试 ☁️🙂 + / = ?\n";
    expect(transcode(transcode(text, mode, false), mode, true)).toBe(text);
  });
  it("rejects malformed text and invalid byte sequences", () => {
    for (const [kind, value] of [
      ["binary", "01x"],
      ["binary", "11111111"],
      ["base64", "!!!"],
      ["url", "%xx"],
      ["entity", "&#55296;"],
    ])
      expect(() => transcode(value, kind, true)).toThrow();
  });
  it("bounds UUID batches and sets version/variant", () => {
    const ids = createIds(100).split("\n");
    expect(new Set(ids).size).toBe(100);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    for (const count of [0, 1.5, 101, NaN]) expect(() => createIds(count)).toThrow();
  });
});
describe("classic Anki scheduling and data boundaries", () => {
  const card = createCard("问题", "答案");
  const now = 1700000000000;
  it("learns, graduates, lapses, and relearns", () => {
    const first = choices(card, now);
    expect(first.map((c) => c.due - now)).toEqual([60000, 330000, 600000, 4 * DAY]);
    const graduated = choices(first[2], first[2].due)[2];
    expect(graduated.days).toBe(1);
    const [again, ...passed] = choices(graduated, graduated.due);
    expect(passed.map((c) => c.days)).toEqual([2, 3, 4]);
    expect(again.ease).toBe(2.3);
    expect(choices(again, again.due)[2].stage).toBe("review");
  });
  it("respects due times, overdue bonuses and interval bounds", () => {
    const review = choices(card, now)[3];
    expect(dueCards([review], review.due - 1)).toEqual([]);
    expect(dueCards([card, review], review.due)).toEqual([review, card]);
    expect(choices(review, review.due + 2 * DAY).map((c) => c.days)).toEqual([1, 5, 13, 20]);
    expect(choices({ ...review, ease: 1.3 }, review.due)[0].ease).toBe(1.3);
    expect(choices({ ...review, days: 36500 }, review.due)[3].days).toBe(36500);
  });
  it("exchanges quoted plain text, skips duplicates and rejects partial batches", () => {
    const cards = [card, createCard('#"a"', "<b>原文</b>")];
    expect(mergeTsv([], toTsv(cards))).toEqual(cards);
    expect(mergeTsv(cards, "问题\t另一答案")).toEqual(cards);
    expect(() => mergeTsv(cards, "a\tb\n坏行")).toThrow();
    expect(cards.length).toBe(2);
    expect(() => mergeTsv(Array(LIMIT).fill(card), "a\tb")).toThrow();
  });
  it("restores progress and rejects invalid backups", () => {
    const rated = choices(card, now)[1];
    expect(restore(backup([rated]))).toEqual([rated]);
    for (const rows of [
      [rated, rated],
      [{ ...rated, due: -1 }],
      [{ ...rated, ease: 0 }],
      [{ ...rated, stage: "review" }],
      [{}],
    ])
      expect(() => restore(backup(rows))).toThrow();
  });
});
