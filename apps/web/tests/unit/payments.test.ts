import { describe, expect, it } from "vitest";
import { LOAN, TOTAL } from "@/lib/demo/seed";
import {
  approvedChanges,
  bankPaid,
  initialState,
  loanShares,
  nextInstalment,
  notificationsFor,
  openDemands,
  receipts,
  reduce,
} from "@/lib/demo/state";
import { lakh, rs } from "@/lib/money";

const raise = (s = initialState(), photos = 3) =>
  reduce(s, { type: "demand", photos, time: "10:00", id: "p1" });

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

describe("payment demands", () => {
  it("the developer raises the next instalment with its photo proof, and the owner is told", () => {
    const s = raise();
    const d = openDemands(s)[0]!;
    expect(d).toMatchObject({
      kind: "pay",
      title: "Plaster instalment, 5%",
      amt: rs(740_000),
      proof: "3 site photos",
      stage: "Plaster",
      sample: true,
    });
    expect(s.payments.find((p) => p.n === "Plaster")!.s).toBe("req");
    expect(notificationsFor(s, "owner")[0]).toMatchObject({
      t: "Orbit Developers raised the plaster instalment, ₹7.4 L, with 3 site photos.",
      link: "payments",
    });
    expect(openDemands(raise(initialState(), 1))[0]!.proof).toBe("1 site photo");
  });

  it("no photo, no demand; and a demand without proof can't be released", () => {
    const s0 = initialState();
    expect(raise(s0, 0)).toBe(s0);
    const s = raise();
    for (const proof of [undefined, "", "No photos attached", "0 site photos"]) {
      const bare = { ...s, decisions: s.decisions.map((d) => (d.id === "p1" ? { ...d, proof } : d)) };
      expect(reduce(bare, { type: "decide", id: "p1", ok: true, time: "10:05" })).toBe(bare);
      // The owner can still turn it down.
      expect(openDemands(reduce(bare, { type: "decide", id: "p1", ok: false, time: "10:05" }))).toEqual([]);
    }
  });

  it("releasing it marks the stage paid, adds a receipt and a signed record", () => {
    let s = raise();
    expect(receipts(s)).toHaveLength(5);
    s = reduce(s, { type: "decide", id: "p1", ok: true, time: "10:05" });
    expect(s.payments.find((p) => p.n === "Plaster")).toMatchObject({ s: "paid", d: "16 Dec" });
    expect(receipts(s).at(-1)).toEqual({
      n: "Receipt: Plaster",
      cat: "Receipts",
      meta: "₹7.4 L, paid 16 Dec",
      st: "ok",
    });
    expect(s.records.at(-1)).toMatchObject({ what: "Released: Plaster instalment, 5%", amount: rs(740_000) });
    expect(nextInstalment(s)!.n).toBe("Flooring");
  });

  it("approved changes count design changes, not payments", () => {
    let s = raise();
    s = reduce(s, { type: "decide", id: "p1", ok: true, time: "10:05" });
    const before = approvedChanges(s);
    s = reduce(s, { type: "decide", id: "d2", ok: true, time: "10:06" });
    expect(approvedChanges(s) - before).toBe(rs(2400));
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

describe("specification change requests", () => {
  it("asking for a change tells the builder, linking to Raise a decision", () => {
    const s = reduce(initialState(), { type: "change", room: "kitchen", time: "12:00" });
    expect(notificationsFor(s, "builder")[0]).toMatchObject({
      t: "S. Kale asked for a change to the kitchen specification. Reply with the cost now and later.",
      link: "site-req",
      un: true,
    });
  });
});
