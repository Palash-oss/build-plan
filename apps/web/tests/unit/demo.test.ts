import { describe, expect, it } from "vitest";
import { inr, lakh, rs } from "@/lib/money";
import * as seed from "@/lib/demo/seed";
import {
  initialState,
  navCount,
  notificationsFor,
  openDecisions,
  openDemands,
  paidAmount,
  canDecide,
  reduce,
  saving,
  unread,
  whatsappFor,
} from "@/lib/demo/state";
import { wk } from "@/lib/demo/timeline";

describe("money", () => {
  it("formats paise as the mockup shows rupees", () => {
    expect(inr(rs(48800))).toBe("₹48,800");
    expect(inr(rs(14_800_000))).toBe("₹1,48,00,000");
    expect(lakh(rs(14_800_000))).toBe("₹148 L");
    expect(lakh(rs(740_000))).toBe("₹7.4 L");
  });
});

describe("sample timeline", () => {
  it("week 1 starts 14 Sept 2026; plaster (week 18) starts 11 Jan", () => {
    expect(wk(1)).toBe("14 Sept");
    expect(wk(14)).toBe("14 Dec");
    expect(wk(18)).toBe("11 Jan");
  });
});

describe("seed data", () => {
  const collections = {
    STAGES: seed.STAGES,
    DECISIONS: seed.DECISIONS,
    PAYMENTS: seed.PAYMENTS,
    UPDATES: seed.UPDATES,
    NOTIFICATIONS: seed.NOTIFICATIONS,
    WHATSAPP: seed.WHATSAPP,
    RECORDS: seed.RECORDS,
    SNAGS: seed.SNAGS,
  };

  it("marks every record as sample data", () => {
    for (const [name, list] of Object.entries(collections))
      for (const r of list) expect(r.sample, `${name}`).toBe(true);
    expect(seed.SPECS.sample).toBe(true);
  });

  it("holds money as whole paise", () => {
    const amounts = [
      ...seed.DECISIONS.flatMap((d) => [d.now, d.later]),
      ...seed.PAYMENTS.map((p) => p.amt),
      ...seed.RECORDS.map((r) => r.amount),
    ];
    for (const a of amounts) expect(Number.isInteger(a)).toBe(true);
  });

  it("instalments add up to 100% of the price", () => {
    expect(seed.PAYMENTS.reduce((t, p) => t + p.p, 0)).toBe(100);
    expect(seed.PAYMENTS.reduce((t, p) => t + p.amt, 0)).toBe(seed.TOTAL);
  });
});

describe("demo state: the mockup's figures", () => {
  const s = initialState();

  it("4 open decisions saving ₹48,800 (the landing page's figure), no demands yet", () => {
    expect(openDecisions(s)).toHaveLength(4);
    expect(openDemands(s)).toHaveLength(0);
    expect(inr(saving(s))).toBe("₹48,800");
  });

  it("₹81,40,000 paid: five instalments, 55%", () => {
    expect(inr(paidAmount(s))).toBe("₹81,40,000");
  });

  it("menu badges: owner 4 decisions and 1 fixed snag; builder 2 snags to fix; no new messages", () => {
    expect(navCount(s, "owner", "decisions")).toBe(4);
    expect(navCount(s, "owner", "snags")).toBe(1);
    expect(navCount(s, "builder", "snags")).toBe(2);
    expect(navCount(s, "owner", "messages")).toBe(0);
    expect(navCount(s, "owner", "payments")).toBe(0);
  });

  it("unread: owner 2, builder 1", () => {
    expect(unread(s, "owner")).toBe(2);
    expect(unread(s, "builder")).toBe(1);
  });

  it("each call starts from a fresh copy of the seed", () => {
    initialState().decisions[0].st = "yes";
    expect(initialState().decisions[0].st).toBe("open");
  });
});

describe("demo state: actions", () => {
  it("notify adds an unread notification, and a WhatsApp message when opted in", () => {
    const s = reduce(initialState(), {
      type: "notify",
      to: "builder",
      t: "Hello",
      link: "records",
      time: "10:00",
    });
    expect(notificationsFor(s, "builder")[0]).toMatchObject({
      t: "Hello",
      un: true,
      at: "Just now",
      sample: true,
    });
    expect(unread(s, "builder")).toBe(2);
    expect(s.whatsapp[0]).toMatchObject({ to: "builder", t: "Hello", at: "10:00", fresh: true });
    expect(navCount(s, "builder", "messages")).toBe(1);
  });

  it("no WhatsApp message when that channel is off", () => {
    let s = reduce(initialState(), { type: "channel", role: "owner", ch: "wa", on: false });
    s = reduce(s, { type: "notify", to: "owner", t: "Hi", link: "decisions", time: "10:00" });
    expect(s.whatsapp).toHaveLength(seed.WHATSAPP.length);
    expect(unread(s, "owner")).toBe(3);
  });

  it("read marks one; readAll marks only that role's", () => {
    const s0 = initialState();
    const first = notificationsFor(s0, "owner")[0];
    const s1 = reduce(s0, { type: "read", index: first.index! });
    expect(unread(s1, "owner")).toBe(1);
    const s2 = reduce(s1, { type: "readAll", role: "owner" });
    expect(unread(s2, "owner")).toBe(0);
    expect(unread(s2, "builder")).toBe(1);
  });

  it("reset goes back to the seed", () => {
    const s = reduce(reduce(initialState(), { type: "readAll", role: "owner" }), { type: "reset" });
    expect(unread(s, "owner")).toBe(2);
  });
});

describe("demo state: decisions", () => {
  it("what the server sends replaces the flat's records; other screens' data stays", () => {
    const s0 = reduce(initialState(), { type: "letter", time: "10:00" });
    const decisions = s0.decisions.map((d) => (d.id === "d2" ? { ...d, st: "yes" as const } : d));
    const note = { id: "n1", t: "From the server", link: "records" as const, un: true, at: "Just now" };
    const from = {
      role: "builder" as const,
      flat: { id: "f", towerId: "t", floor: 12, stages: [] },
      view: { decisions, payments: s0.payments, updates: [] },
      records: s0.records.slice(0, 1),
      notes: [note],
    };
    const s = reduce(s0, { type: "loaded", from });
    expect(openDecisions(s)).toHaveLength(3);
    expect(inr(saving(s))).toBe("₹41,700");
    expect([s.updates, s.records.length, s.letters]).toEqual([[], 1, ["Plaster"]]);
    // The builder's own notifications come first, in the bell and on WhatsApp; the owner never sees them.
    expect(notificationsFor(s, "builder")[0]).toMatchObject({ t: "From the server", index: null });
    expect(unread(s, "builder")).toBe(2);
    expect(whatsappFor(s, "builder")[0]).toMatchObject({ t: "From the server", fresh: true });
    expect(notificationsFor(s, "owner").map((n) => n.t)).not.toContain("From the server");
    const off = reduce(s, { type: "channel", role: "builder", ch: "wa", on: false });
    expect(whatsappFor(off, "builder")[0]!.t).not.toBe("From the server");
  });

  it("only the owner can decide, and only open items", () => {
    const [open, done] = [seed.DECISIONS[0], seed.DECISIONS[4]];
    expect(canDecide("owner", open)).toBe(true);
    expect(canDecide("builder", open)).toBe(false);
    expect(canDecide("owner", done)).toBe(false);
  });
});
