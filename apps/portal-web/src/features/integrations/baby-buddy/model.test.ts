import { describe, it, expect } from "vitest";
import {
  babyDocumentSchema,
  babySummary,
  babyEventsOnDay,
  fromShanghaiInput,
  initialBabyDocument,
  type BabyEvent,
} from "./model";
const sleep: BabyEvent = {
  id: "s",
  kind: "sleep",
  start: "2026-10-25T15:00:00.000Z",
  end: "2026-10-25T17:00:00.000Z",
  notes: "",
};
describe("Baby Buddy port: time boundaries and backup validation", () => {
  it("splits a cross-midnight sleep between Beijing calendar days", () => {
    expect(babySummary([sleep], "2026-10-25").sleepMinutes).toBe(60);
    expect(babySummary([sleep], "2026-10-26").sleepMinutes).toBe(60);
    expect(babyEventsOnDay([sleep], "2026-10-26")).toEqual([sleep]);
    expect(babyEventsOnDay([sleep], "2026-10-27")).toEqual([]);
  });
  it("uses explicit Beijing time independently of the computer timezone", () => {
    expect(fromShanghaiInput("2026-10-26T00:30")).toBe("2026-10-25T16:30:00.000Z");
    expect(() => fromShanghaiInput("2026-02-30T00:00")).toThrow();
  });
  it("rejects reversed, overlong, overlapping and duplicate sleep entries on import", () => {
    for (const events of [
      [{ ...sleep, end: sleep.start }],
      [{ ...sleep, end: "2026-10-27T17:00:00.000Z" }],
      [sleep, { ...sleep, id: "s2" }],
      [sleep, sleep],
    ])
      expect(babyDocumentSchema.safeParse({ ...initialBabyDocument, events }).success).toBe(false);
  });
  it("counts only the chosen day and does not invent nursing milk quantities", () => {
    const events: BabyEvent[] = [
      { id: "f1", kind: "feeding", start: "2026-10-26T00:00:00.000Z", notes: "" },
      { id: "f2", kind: "feeding", start: "2026-10-26T01:00:00.000Z", amountMl: 90, notes: "" },
    ];
    expect(babySummary(events, "2026-10-26")).toMatchObject({ feedings: 2, milkMl: 90 });
    expect(babySummary(events, "2026-10-25").feedings).toBe(0);
  });
});
