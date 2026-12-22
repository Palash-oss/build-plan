import { describe, expect, it } from "vitest";
import { LOAN, TOTAL } from "@/lib/demo/seed";
import {
  approvedChanges,
  bankPaid,
  hasProof,
  initialState,
  loanShares,
  nextInstalment,
  notificationsFor,
  receipts,
  reduce,
} from "@/lib/demo/state";
import { lakh, rs } from "@/lib/money";

describe("home loan shares", () => {
  const rows = loanShares(initialState());

  it("own and bank shares add up to each instalment", () => {
    for (const p of rows) expect(p.fromOwn + p.fromBank).toBe(p.amt);
  });

  it("add up to the total, the owner's contribution and the sanction", () => {
    expect(rows.reduce((t, p) => t + p.amt, 0)).toBe(TOTAL);
    expect(rows.reduce((t, p) => t + p.fromOwn, 0)).toBe(TOTAL - LOAN.sanction);
    expect(rows.reduce((t, p) => t + p.fromBank, 0)).toBe(LOAN.sanction);
  });

  it("own money pays first, then the bank: plinth is split", () => {
    expect(rows.map((p) => [p.n, lakh(p.fromOwn), lakh(p.fromBank)]).slice(0, 4)).toEqual([
      ["On booking", "₹14.8 L", "₹0 L"],
      ["On agreement", "₹14.8 L", "₹0 L"],
      ["Plinth", "₹8.4 L", "₹13.8 L"],
      ["Slab of floor 12", "₹0 L", "₹22.2 L"],
    ]);
    // Paid so far from the bank: plinth 13.8 + slab 22.2 + blockwork 7.4.
    expect(bankPaid(initialState())).toBe(rs(4_340_000));
  });

  it("never asks the owner for more than their contribution, for any sanction", () => {
    for (const sanction of [0, rs(1_000_000), rs(13_000_000), TOTAL]) {
      const r = loanShares(initialState(), sanction);
      expect(r.reduce((t, p) => t + p.fromOwn, 0)).toBe(TOTAL - sanction);
      expect(r.every((p) => p.fromOwn >= 0 && p.fromBank >= 0)).toBe(true);
    }
  });
});

describe("payments on screen", () => {
  const released = () => {
    const s = initialState();
    s.payments = s.payments.map((p) =>
      p.n === "Plaster" ? { ...p, s: "paid", d: "16 Dec" } : p.n === "Flooring" ? { ...p, s: "next" } : p,
    );
    return s;
  };

  it("a paid instalment has a receipt, and the next one is due", () => {
    expect(receipts(initialState())).toHaveLength(5);
    expect(receipts(released()).at(-1)).toEqual({
      n: "Receipt: Plaster",
      cat: "Receipts",
      meta: "₹7.4 L, paid 16 Dec",
      st: "ok",
    });
    expect(nextInstalment(released())!.n).toBe("Flooring");
  });

  it("approved changes count design changes, not payments", () => {
    const s = initialState();
    const [d] = s.decisions;
    const before = approvedChanges(s);
    s.decisions.push({ ...d!, id: "x", kind: "pay", st: "yes", now: 0, amt: rs(740_000) });
    expect(approvedChanges(s)).toBe(before);
    s.decisions.push({ ...d!, id: "y", st: "yes", now: rs(2400) });
    expect(approvedChanges(s) - before).toBe(rs(2400));
  });

  it("only a demand with a photo counts as proven", () => {
    const [d] = initialState().decisions;
    for (const [proof, ok] of [
      [undefined, false],
      ["", false],
      ["0 site photos", false],
      ["1 site photo", true],
    ] as const)
      expect(hasProof({ ...d!, kind: "pay", proof })).toBe(ok);
  });
});

describe("bank demand letters", () => {
  it("sending marks the next stage and tells the owner; sending twice changes nothing", () => {
    const s = reduce(initialState(), { type: "letter", time: "11:00" });
    expect(s.letters).toEqual(["Plaster"]);
    expect(notificationsFor(s, "owner")[0]).toMatchObject({
      t: "Demand letter for plaster sent to Sample Bank. Disbursement usually takes 5 to 7 working days.",
      link: "loan",
    });
    expect(reduce(s, { type: "letter", time: "11:01" })).toBe(s);
  });
});
