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
    const s1 = reduce(s0, { type: "read", index: first.index });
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
  it("approving signs a record, notifies the builder and drops the open count", () => {
    const s = reduce(initialState(), { type: "decide", id: "d2", ok: true, time: "11:05" });
    const d = s.decisions.find((x) => x.id === "d2")!;
    expect(d).toMatchObject({ st: "yes", at: "Approved by you, 16 Dec" });
    expect(openDecisions(s)).toHaveLength(3);
    expect(inr(saving(s))).toBe("₹41,700");
    expect(s.records.at(-1)).toMatchObject({
      what: "Approved: Add two power points on the TV wall",
      amount: rs(2400),
      by: "S. Kale",
      method: "OTP to +91 98200 •••45",
      at: "16 Dec 2026, 11:05",
      sample: true,
    });
    expect(notificationsFor(s, "builder")[0].t).toBe(
      "S. Kale approved “Add two power points on the TV wall”. Signed with OTP.",
    );
  });

  it("declining records it as declined, with the cost now", () => {
    const s = reduce(initialState(), { type: "decide", id: "d3", ok: false, time: "09:00" });
    expect(s.decisions.find((x) => x.id === "d3")!.st).toBe("no");
    expect(s.records.at(-1)).toMatchObject({
      what: "Declined: Anti-skid tiles in both bathrooms",
      amount: rs(18500),
    });
  });

  it("a decided item can't be decided again", () => {
    const s1 = reduce(initialState(), { type: "decide", id: "d1", ok: true, time: "09:00" });
    const s2 = reduce(s1, { type: "decide", id: "d1", ok: false, time: "09:01" });
    expect(s2).toBe(s1);
  });

  it("releasing a payment demand marks its stage paid and opens the next stage", () => {
    const demand = {
      sample: true as const,
      id: "p1",
      kind: "pay" as const,
      from: "Orbit Developers",
      title: "Plaster instalment, 5%",
      now: 0,
      later: 0,
      amt: seed.PAYMENTS[5].amt,
      proof: "2 site photos",
      stage: "Plaster",
      by: "Due in 14 days",
      st: "open" as const,
    };
    const s0 = { ...initialState(), decisions: [demand, ...initialState().decisions] };
    expect(navCount(s0, "owner", "decisions")).toBe(5);
    const s = reduce(s0, { type: "decide", id: "p1", ok: true, time: "12:00" });
    expect(s.payments.find((p) => p.n === "Plaster")).toMatchObject({ s: "paid", d: "16 Dec" });
    expect(s.payments.find((p) => p.n === "Flooring")!.s).toBe("next");
    expect(inr(paidAmount(s))).toBe("₹88,80,000");
    expect(s.records.at(-1)!.what).toBe("Released: Plaster instalment, 5%");
    expect(notificationsFor(s, "builder")[0].t).toContain("released");
  });

  it("asking a question keeps it on the decision and tells the builder", () => {
    const s = reduce(initialState(), { type: "ask", id: "d1", q: "  Does the duct fit?  ", time: "10:00" });
    expect(s.decisions.find((x) => x.id === "d1")!.q).toBe("Does the duct fit?");
    expect(notificationsFor(s, "builder")[0].t).toBe(
      "S. Kale asked a question on “Move the hob 30 cm to the left”.",
    );
    expect(
      reduce(initialState(), { type: "ask", id: "d1", q: "  ", time: "10:00" }).decisions[0].q,
    ).toBeUndefined();
  });

  it("only the owner can decide, and only open items", () => {
    const [open, done] = [seed.DECISIONS[0], seed.DECISIONS[4]];
    expect(canDecide("owner", open)).toBe(true);
    expect(canDecide("builder", open)).toBe(false);
    expect(canDecide("owner", done)).toBe(false);
  });
});
