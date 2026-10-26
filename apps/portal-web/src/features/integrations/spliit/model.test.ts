import { describe, it, expect } from "vitest";
import {
  getBalances,
  getExpenseShares,
  getSuggestedReimbursements,
  initialSplitDocument,
  splitDocumentSchema,
  yuanToCents,
  type Expense,
} from "./model";
describe("Spliit port: financial invariants", () => {
  it("parses decimal currency without binary-float rounding and rejects unsupported precision", () => {
    expect(yuanToCents("0.29")).toBe(29);
    expect(yuanToCents("123.4")).toBe(12340);
    for (const input of ["0", "-1", "1.234", "1e4", "Infinity", "abc"]) expect(() => yuanToCents(input)).toThrow();
  });
  it("conserves every minor unit across 1000 uneven allocations", () => {
    for (let n = 1; n <= 1000; n++) {
      const expense: Expense = {
        id: String(n),
        title: "test",
        amount: n * 7 + 1,
        paidBy: "a",
        splitMode: n % 2 ? "EVENLY" : "BY_SHARES",
        paidFor: [
          { participantId: "a", shares: 1 },
          { participantId: "b", shares: 3 },
          { participantId: "c", shares: 7 },
        ],
      };
      const shares = [...getExpenseShares(expense).values()];
      expect(shares.every(Number.isInteger)).toBe(true);
      expect(shares.reduce((a, b) => a + b, 0)).toBe(expense.amount);
      expect(getExpenseShares({ ...expense, paidFor: [...expense.paidFor].reverse() })).toEqual(
        getExpenseShares(expense),
      );
    }
  });
  it("suggested transfers settle the ledger exactly", () => {
    const expense: Expense = {
      id: "x",
      title: "饭钱",
      amount: 10001,
      paidBy: "p1",
      splitMode: "EVENLY",
      paidFor: initialSplitDocument.participants.map((p) => ({ participantId: p.id, shares: 1 })),
    };
    const balances = getBalances({ ...initialSplitDocument, expenses: [expense] });
    expect(Object.values(balances).reduce((a, b) => a + b, 0)).toBe(0);
    for (const r of getSuggestedReimbursements(balances)) {
      balances[r.from] = (balances[r.from] ?? 0) + r.amount;
      balances[r.to] = (balances[r.to] ?? 0) - r.amount;
    }
    expect(Object.values(balances).every((v) => v === 0)).toBe(true);
  });
  it("rejects a backup with missing, repeated or invalid participants", () => {
    const base = {
      id: "x",
      title: "test",
      amount: 101,
      paidBy: "p1",
      splitMode: "EVENLY",
      paidFor: [{ participantId: "unknown", shares: 1 }],
    };
    expect(splitDocumentSchema.safeParse({ ...initialSplitDocument, expenses: [base] }).success).toBe(false);
    expect(
      splitDocumentSchema.safeParse({
        ...initialSplitDocument,
        participants: [...initialSplitDocument.participants, initialSplitDocument.participants[0]],
      }).success,
    ).toBe(false);
  });
});
