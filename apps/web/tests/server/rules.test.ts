import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkChain } from "@/lib/demo/chain";
import { rs } from "@/lib/money";
import { verifyAudit } from "@/lib/server/audit";
import type { Db } from "@/lib/server/db";
import { IDS } from "@/lib/server/db/seed";
import {
  ask,
  changeSpec,
  decide,
  parseCfg,
  raiseDecision,
  raiseDemand,
  raiseSiteWork,
  requestChange,
  undo,
  type Actor,
  type NewDecision,
} from "@/lib/server/rules";
import { VERSIONS, type Cfg } from "@/lib/studio/catalogue";
import { seededDb } from "./open";

const owner: Actor = { id: IDS.owner, name: "S. Kale", role: "owner" };
const neighbour: Actor = { id: IDS.neighbour, name: "A. Joshi", role: "owner" };
const engineer: Actor = { id: IDS.engineer, name: "Vikram", role: "engineer" };
const architect: Actor = { id: IDS.architect, name: "Ananya Rao", role: "architect" };
const admin: Actor = { id: IDS.admin, name: "Admin", role: "admin" };
const method = "OTP (demo)";

let db: Db;
beforeEach(async () => void (db = await seededDb()));
afterEach(() => db.close());

const one = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) =>
  (await db.query<T>(sql, p))[0]!;
const broke = (rule: string, message = /./) =>
  expect.objectContaining({ rule, message: expect.stringMatching(message) });

const socket: NewDecision = {
  flatId: IDS.flat,
  room: "bed3",
  title: "Add a USB socket by the bed",
  reason: "The plan has none on that wall.",
  nowPaise: rs(900),
  laterPaise: rs(4200),
  lockStageId: "s-4",
  lockDate: "2027-01-11",
};
let n = 0;
const photo = async (by = IDS.engineer as string, flat = IDS.flat as string) => {
  const id = `ph-${++n}`;
  await db.query(
    "insert into photo (id, flat_id, storage_key, mime, bytes, uploaded_by) values ($1, $2, $1, 'image/png', 10, $3)",
    [id, flat, by],
  );
  return id;
};
const demand = async () =>
  raiseDemand(db, engineer, { flatId: IDS.flat, photoIds: [await photo()], stageComplete: true });

describe("LH-01: only the flat's owner decides or releases", () => {
  it("refuses everyone else, and changes nothing", async () => {
    const pay = await demand();
    for (const who of [neighbour, engineer, architect, admin])
      for (const decisionId of ["d1", pay])
        for (const ok of [true, false])
          await expect(decide(db, who, { decisionId, ok, method })).rejects.toEqual(
            // Another flat's owner isn't even told the decision exists.
            broke(who === neighbour ? "missing" : "LH-01"),
          );
    expect(await one("select count(*) n from decision where status = 'open'")).toEqual({ n: 5 });
    expect(await one("select count(*) n from signed_record")).toEqual({ n: 5 });
  });

  it("the owner approves: status, event, signed record, and the site team is told", async () => {
    await decide(db, owner, { decisionId: "d2", ok: true, method });
    expect(await one("select status from decision where id = 'd2'")).toEqual({ status: "approved" });
    expect(
      await one("select actor_id, action from decision_event where decision_id = 'd2' order by at desc"),
    ).toEqual({
      actor_id: IDS.owner,
      action: "approved",
    });
    expect(await one("select what, amount_paise, signed_by from signed_record where seq = 6")).toEqual({
      what: "Approved: Add two power points on the TV wall",
      amount_paise: rs(2400),
      signed_by: "S. Kale",
    });
    expect(await one("select text from notification where user_id = $1", [IDS.engineer])).toEqual({
      text: "S. Kale approved “Add two power points on the TV wall”. Signed with OTP.",
    });
    await expect(decide(db, owner, { decisionId: "d2", ok: false, method })).rejects.toEqual(broke("state"));
  });

  it("a decline is signed too, with the cost now", async () => {
    await decide(db, owner, { decisionId: "d3", ok: false, method });
    expect(await one("select what, amount_paise from signed_record where seq = 6")).toEqual({
      what: "Declined: Anti-skid tiles in both bathrooms",
      amount_paise: rs(18_500),
    });
  });

  it("a question is kept on the decision and reaches whoever raised it and the site engineer", async () => {
    await ask(db, owner, { decisionId: "d1", question: "  Does the duct fit?  " });
    expect(await one("select text from decision_event where action = 'asked'")).toEqual({
      text: "Does the duct fit?",
    });
    for (const who of [IDS.architect, IDS.engineer])
      expect(await one("select text from notification where user_id = $1", [who])).toEqual({
        text: "S. Kale asked a question on “Move the hob 30 cm to the left”.",
      });
    await expect(ask(db, owner, { decisionId: "d1", question: " " })).rejects.toEqual(broke("input"));
  });

  it("two answers at the same moment: exactly one counts", async () => {
    const both = await Promise.allSettled(
      [true, false].map((ok) => decide(db, owner, { decisionId: "d1", ok, method })),
    );
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await one("select count(*) n from signed_record where decision_id = 'd1'")).toEqual({ n: 1 });
  });
});

describe("LH-02: a decision needs a reason, both costs, a lock and a room", () => {
  const cases: [string, Partial<NewDecision>, RegExp][] = [
    ["title", { title: " " }, /what needs deciding/],
    ["reason", { reason: " " }, /reason/],
    ["room", { room: "" }, /room/],
    ["cost now", { nowPaise: undefined as never }, /cost now/],
    ["cost later", { laterPaise: undefined as never }, /cost later/],
    ["whole paise", { laterPaise: 10.5 }, /cost later/],
    ["cost not negative", { nowPaise: -1 }, /cost now/],
    ["lock", { lockStageId: null, lockDate: null }, /locks/],
    ["lock date after today", { lockDate: "2026-12-16" }, /after today/],
    ["lock stage not started", { lockStageId: "s-3" }, /already started/],
    ["lock stage of this project", { lockStageId: "nope" }, /isn't part/],
  ];
  it("refuses each missing part with a reason", async () => {
    for (const [what, patch, message] of cases)
      await expect(raiseDecision(db, engineer, { ...socket, ...patch }), what).rejects.toEqual(
        broke("LH-02", message),
      );
    expect(await one("select count(*) n from decision")).toEqual({ n: 6 });
  });

  it("raises a complete one, with 0 allowed now, a stage or a date; the owner is told", async () => {
    await raiseDecision(db, engineer, { ...socket, nowPaise: 0, lockStageId: null });
    await raiseDecision(db, architect, { ...socket, lockDate: null });
    expect(await one("select text from notification where user_id = $1", [IDS.owner])).toEqual({
      text: "Decision raised: Add a USB socket by the bed. Decide by 11 Jan.",
    });
    for (const who of [owner, admin])
      await expect(raiseDecision(db, who, socket)).rejects.toEqual(broke("role"));
  });

  it("the database refuses an incomplete one too", async () => {
    const add = (reason: string | null, room: string | null, date: string | null) =>
      db.query(
        `insert into decision (flat_id, kind, title, reason, room, lock_date, created_by)
         values ($1, 'change', 'T', $2, $3, $4, $5)`,
        [IDS.flat, reason, room, date, IDS.engineer],
      );
    await add("why", "living", "2027-01-11");
    for (const [a, b, c] of [
      [" ", "living", "2027-01-11"],
      ["why", null, "2027-01-11"],
      ["why", "living", null],
    ] as const)
      await expect(add(a, b, c)).rejects.toThrow(/violates check/);
  });
});

describe("LH-03: a demand needs proof, a complete stage, and no other open demand", () => {
  it("refuses no photo, an unconfirmed stage, and photos that aren't this person's for this flat", async () => {
    const good = await photo();
    const ask = (photoIds: string[], stageComplete = true) =>
      raiseDemand(db, engineer, { flatId: IDS.flat, photoIds, stageComplete });
    await expect(ask([])).rejects.toEqual(broke("LH-03", /photo/));
    await expect(ask([good], false)).rejects.toEqual(broke("LH-03", /complete/));
    for (const bad of ["nope", await photo(IDS.owner), await photo(IDS.engineer, IDS.neighbourFlat)])
      await expect(ask([good, bad])).rejects.toEqual(broke("LH-03", /can't be used/));
    expect(
      await one("select status from milestone where name = 'Plaster' and flat_id = $1", [IDS.flat]),
    ).toEqual({
      status: "next",
    });
  });

  it("two demands at the same moment: exactly one wins", async () => {
    const both = await Promise.allSettled([demand(), demand()]);
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(both.find((r) => r.status === "rejected")).toMatchObject({
      reason: broke("LH-03", /Only one demand/),
    });
  });

  it("release: paid today, the next stage opens; its photos can't prove another stage", async () => {
    const id = await demand();
    const { photo_id } = await one<{ photo_id: string }>(
      "select id photo_id from photo where decision_id = $1",
      [id],
    );
    await decide(db, owner, { decisionId: id, ok: true, method });
    expect(
      await db.query(
        "select name, status, paid_on::text d from milestone where flat_id = $1 and ord in (6, 7) order by ord",
        [IDS.flat],
      ),
    ).toEqual([
      { name: "Plaster", status: "paid", d: "2026-12-16" },
      { name: "Flooring", status: "next", d: null },
    ]);
    await expect(
      raiseDemand(db, engineer, { flatId: IDS.flat, photoIds: [photo_id], stageComplete: true }),
    ).rejects.toEqual(broke("LH-03", /can't be used/));
  });

  it("not yet: the stage can be raised again with new proof", async () => {
    await decide(db, owner, { decisionId: await demand(), ok: false, method });
    await expect(demand()).resolves.toBeTruthy();
  });

  it("a demand whose proof is gone can't be released", async () => {
    const id = await demand();
    await db.query("delete from photo where decision_id = $1", [id]);
    await expect(decide(db, owner, { decisionId: id, ok: true, method })).rejects.toEqual(
      broke("LH-03", /proof/),
    );
  });
});

describe("LH-04: history is append-only and tamper-evident", () => {
  it("undo is a new event; the decision opens again and can be answered again", async () => {
    await decide(db, owner, { decisionId: "d1", ok: true, method });
    await expect(undo(db, engineer, { decisionId: "d1", method })).rejects.toEqual(broke("LH-01"));
    await undo(db, owner, { decisionId: "d1", method });
    await decide(db, owner, { decisionId: "d1", ok: false, method });
    expect(
      (
        await db.query(
          "select action from decision_event where decision_id = 'd1' and actor_id = $1 order by at",
          [IDS.owner],
        )
      ).map((r) => r.action),
    ).toEqual(["approved", "undone", "declined"]);
    expect(await verifyAudit(db, IDS.flat)).toEqual({ ok: true, n: 3 });
  });

  it("can't undo a payment, an open decision, or one that has locked", async () => {
    const pay = await demand();
    await decide(db, owner, { decisionId: pay, ok: true, method });
    await expect(undo(db, owner, { decisionId: pay, method })).rejects.toEqual(broke("state", /payment/));
    await expect(undo(db, owner, { decisionId: "d1", method })).rejects.toEqual(broke("state", /hasn't/));
    await expect(undo(db, owner, { decisionId: "d0", method })).rejects.toEqual(broke("LH-05", /locked/));
  });

  it("the database refuses to change or delete history, or a decision's terms", async () => {
    await decide(db, owner, { decisionId: "d1", ok: true, method });
    for (const t of ["decision_event", "audit_event", "signed_record"])
      for (const sql of [`update ${t} set sample = false`, `delete from ${t}`, `truncate ${t} cascade`])
        await expect(db.query(sql), sql).rejects.toThrow(/LH-04/);
    for (const sql of [
      "update decision set later_paise = 1 where id = 'd2'",
      "delete from decision where id = 'd2'",
      "truncate decision cascade",
    ])
      await expect(db.query(sql), sql).rejects.toThrow(/LH-04/);
  });

  it("verify names the entry that was edited, removed or re-hashed behind the app's back", async () => {
    await decide(db, owner, { decisionId: "d1", ok: true, method });
    await ask(db, owner, { decisionId: "d2", question: "Which side?" });
    await decide(db, owner, { decisionId: "d3", ok: true, method });
    expect(await verifyAudit(db, IDS.flat)).toEqual({ ok: true, n: 3 });
    // Someone with full access to the database switches the protection off.
    await db.exec("alter table audit_event disable trigger all");
    const tamper = async (sql: string) => {
      const saved = new Error("undo");
      let found: unknown;
      await db
        .tx(async (t) => {
          await t.exec(sql);
          found = await verifyAudit(t, IDS.flat);
          throw saved;
        })
        .catch((e) => expect(e).toBe(saved));
      return found;
    };
    const edits = [
      `payload = '{"question": "Other"}'`,
      `actor_id = '${IDS.neighbour}'`,
      "at = at + interval '1 minute'",
      "action = 'x'",
      "target = 'd9'",
    ];
    for (const set of edits)
      expect(await tamper(`update audit_event set ${set} where seq = 2`), set).toEqual({
        ok: false,
        n: 3,
        at: 2,
      });
    expect(await tamper("delete from audit_event where seq = 1")).toEqual({ ok: false, n: 2, at: 1 });
    expect(await verifyAudit(db, IDS.flat)).toEqual({ ok: true, n: 3 });
  });

  it("new signed records continue the seeded chain", async () => {
    await decide(db, owner, { decisionId: "d1", ok: true, method });
    const rows = await db.query<Record<string, never>>("select * from signed_record order by seq");
    const chain = rows.map((r) => ({
      sample: true as const,
      what: r.what,
      amount: r.amount_paise,
      by: r.signed_by,
      method: r.method,
      at: r.at_text,
      prev: r.prev_hash,
      hash: r.hash,
    }));
    expect(await checkChain(chain)).toEqual({ ok: true, n: 6 });
  });
});

describe("LH-05: a specification locks when its stage starts", () => {
  const spec = (slot: string) =>
    one<{ id: string; value: string }>(
      "select id, value from spec_item where room = 'living' and slot = $1",
      [slot],
    );
  const week = (w: number) => db.query("update project set fixed_today = week_one + $1::int", [(w - 1) * 7]);

  // [slot, the week its stage starts]: sockets at plaster, floor at flooring, walls at paint.
  for (const [slot, start] of [
    ["Sockets", 18],
    ["Floor", 22],
    ["Walls", 32],
  ] as const)
    it(`${slot}: open until week ${start}, then it needs a decision`, async () => {
      const { id, value } = await spec(slot);
      await week(start - 1);
      expect(await changeSpec(db, owner, { specItemId: id, value: "New" })).toBe("changed");
      await week(start);
      expect(await changeSpec(db, owner, { specItemId: id, value: "Newer" })).toBe("needs-decision");
      expect((await spec(slot)).value).toBe("New");
      expect(value).not.toBe("New");
    });

  it("the kitchen locks at the kitchen stage", async () => {
    const { id } = await one<{ id: string }>("select id from spec_item where slot = 'Cabinets'");
    await week(26);
    expect(await changeSpec(db, owner, { specItemId: id, value: "Oak" })).toBe("changed");
    await week(27);
    expect(await changeSpec(db, owner, { specItemId: id, value: "Walnut" })).toBe("needs-decision");
  });

  it("after the lock: the engineer's decision carries both costs, and approving it changes the specification", async () => {
    await week(18);
    const { id } = await spec("Sockets");
    const req = {
      ...socket,
      room: "living",
      lockStageId: "s-5",
      lockDate: null,
      specItemId: id,
      specValue: "10 points",
    };
    await expect(raiseDecision(db, engineer, { ...req, laterPaise: undefined as never })).rejects.toEqual(
      broke("LH-02"),
    );
    const d = await raiseDecision(db, engineer, req);
    expect((await spec("Sockets")).value).not.toBe("10 points");
    await decide(db, owner, { decisionId: d, ok: true, method });
    expect((await spec("Sockets")).value).toBe("10 points");
  });

  it("only the flat's owner can ask", async () => {
    const { id } = await spec("Walls");
    for (const who of [neighbour, engineer, architect, admin])
      await expect(changeSpec(db, who, { specItemId: id, value: "Red" })).rejects.toEqual(
        broke(who === neighbour ? "missing" : "LH-01"),
      );
  });
});

describe("LH-09: an agreed design's site work becomes decisions, once", () => {
  const { cfg } = VERSIONS[2]!;
  const agree = (who = owner, c: Cfg = cfg) =>
    raiseSiteWork(db, who, { flatId: IDS.flat, version: 3, cfg: c });

  it("adds each item with the catalogue's costs, and none that already exists", async () => {
    expect(await agree()).toBe(4);
    expect(await agree(engineer)).toBe(0);
    const added = await db.query(
      "select title, source, room, now_paise, later_paise from decision where source is not null",
    );
    expect(added).toHaveLength(4);
    expect(added).toContainEqual({
      title: "Dishwasher needs a water inlet and drain under the counter",
      source: "Design studio, version 3",
      room: "kitchen",
      now_paise: rs(3800),
      later_paise: rs(15_000),
    });
  });

  it("two people agreeing at the same moment add each item once", async () => {
    expect((await Promise.all([agree(), agree(engineer)])).sort()).toEqual([0, 4]);
  });

  it("refuses other roles, other flats' owners, and designs the catalogue doesn't offer", async () => {
    await expect(agree(architect)).rejects.toEqual(broke("role"));
    await expect(agree(neighbour)).rejects.toEqual(broke("missing"));
    expect(parseCfg(cfg)).toEqual(cfg);
    for (const bad of [
      null,
      [],
      {},
      { ...cfg, tv: "200-inch" },
      { ...cfg, x: "y" },
      { ...cfg, items: ["moat"] },
    ])
      expect(() => parseCfg(bad), JSON.stringify(bad)).toThrow(/isn't valid/);
  });
});

describe("asking for a change to a room", () => {
  it("tells the site engineer; only for a room that has a specification", async () => {
    await requestChange(db, owner, { flatId: IDS.flat, room: "kitchen" });
    expect(await one("select text, link from notification where user_id = $1", [IDS.engineer])).toEqual({
      text: "S. Kale asked for a change to the kitchen specification. Reply with the cost now and later.",
      link: "site-req",
    });
    await expect(requestChange(db, owner, { flatId: IDS.flat, room: "moat" })).rejects.toEqual(
      broke("input"),
    );
    await expect(requestChange(db, engineer, { flatId: IDS.flat, room: "kitchen" })).rejects.toEqual(
      broke("LH-01"),
    );
  });
});
