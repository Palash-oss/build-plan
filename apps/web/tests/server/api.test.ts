import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DECISIONS, DEMO_CODE, PAYMENTS, RECORDS, SPECS, UPDATES } from "@/lib/demo/seed";
import twoBed from "@/lib/plans/layouts/2bhk.json";
import threeBed from "@/lib/plans/layouts/3bhk.json";
import { VERSIONS } from "@/lib/studio/catalogue";
import { ACCESS, type RouteKey } from "@/lib/server/api";
import type { Db } from "@/lib/server/db";
import { idsOf, seed } from "@/lib/server/db/seed";
import { makeToken } from "@/lib/server/session";
import type { FlatView } from "@/lib/server/view";
import { seededDb } from "./open";

vi.stubEnv("SESSION_SECRET", "test-only-".repeat(4));
vi.stubEnv("DEMO", "1");
const DATA = mkdtempSync(path.join(tmpdir(), "livehome-api-"));
vi.stubEnv("DATA_DIR", DATA);
const PHOTO = readFileSync(path.join(process.cwd(), "tests/server/fixtures/gps.jpg"));

const API = path.join(process.cwd(), "app/api");
type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
const handlers: Record<string, Handler> = {};

let db: Db;
let copies = 0;
/** This test's own copy of the sample project. */
let ids: ReturnType<typeof idsOf>;

beforeAll(async () => {
  db = await seededDb();
  (globalThis as { __lhDb?: Promise<Db> }).__lhDb = Promise.resolve(db);
  for (const f of readdirSync(API, { recursive: true, encoding: "utf8" })) {
    if (!f.endsWith("route.ts")) continue;
    const url = `/api/${path.dirname(f).replaceAll("\\", "/")}`;
    const mod = (await import(path.join(API, f))) as Record<string, Handler>;
    for (const m of ["GET", "POST", "PUT", "PATCH", "DELETE"]) if (mod[m]) handlers[`${m} ${url}`] = mod[m];
  }
});
afterAll(async () => {
  await db.close();
  rmSync(DATA, { recursive: true });
});
beforeEach(async () => {
  const copy = `c${++copies}-`;
  await seed(db, copy);
  ids = idsOf(copy);
});

type Who = "owner" | "neighbour" | "engineer" | "architect" | "admin" | null;
async function call(who: Who, key: RouteKey, id = "", body?: unknown, headers: Record<string, string> = {}) {
  const [method, url] = key.split(" ") as [string, string];
  const res = await handlers[key]!(
    new Request(`http://localhost${url.replace("[id]", id)}`, {
      method,
      headers: { host: "localhost", ...(who && { cookie: `lh-session=${makeToken(ids[who])}` }), ...headers },
      ...(body !== undefined && {
        body:
          typeof body === "string" || body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body),
      }),
    }),
    (key.includes("[id]") ? { params: Promise.resolve({ id }) } : {}) as never,
  );
  return { status: res.status, body: (await res.json()) as Record<string, never>, headers: res.headers };
}
const seedId = (id: string) => ids.flat.replace("B-1204", id);
const photo = async () => {
  const id = `${ids.flat}-ph${Math.random()}`;
  await db.query(
    "insert into photo (id, flat_id, storage_key, mime, bytes, uploaded_by) values ($1, $2, $1, 'image/png', 9, $3)",
    [id, ids.flat, ids.engineer],
  );
  return id;
};
const spec = async () =>
  (
    await db.query<{ id: string }>("select id from spec_item where flat_id = $1 and slot = 'Walls' limit 1", [
      ids.flat,
    ])
  )[0]!.id;

const NEW = () => ({
  room: "bed3",
  title: "Add a USB socket",
  reason: "None on that wall.",
  nowPaise: 90_000,
  laterPaise: 420_000,
  lockStageId: seedId("s-4"),
});

/** A call that works for someone allowed to make it: [id, body]. */
const GOOD: Record<RouteKey, () => Promise<[string, unknown?]> | [string, unknown?]> = {
  "GET /api/me": () => [""],
  "POST /api/demo/session": () => ["", { role: "owner" }],
  "DELETE /api/session": () => [""],
  "GET /api/flats": () => [""],
  "GET /api/flats/[id]": () => [ids.flat],
  "GET /api/flats/[id]/records": () => [ids.flat],
  "GET /api/flats/[id]/verify": () => [ids.flat],
  "POST /api/flats/[id]/decisions": () => [ids.flat, NEW()],
  "POST /api/flats/[id]/demands": async () => {
    // Only one demand can be open: settle the one a role before this left behind.
    await db.query("update decision set status = 'declined' where flat_id = $1 and kind = 'demand'", [
      ids.flat,
    ]);
    await db.query("update milestone set status = 'next' where flat_id = $1 and status = 'raised'", [
      ids.flat,
    ]);
    return [ids.flat, { photoIds: [], stageComplete: true }];
  },
  "POST /api/flats/[id]/photos": () => [ids.flat, PHOTO],
  "GET /api/photos/[id]": () => ["nope"],
  "POST /api/flats/[id]/spec-requests": () => [ids.flat, { room: "kitchen" }],
  "POST /api/flats/[id]/site-work": () => [ids.flat, { version: 3, cfg: VERSIONS[2]!.cfg }],
  "POST /api/updates": () => [
    "",
    { flatId: ids.flat, stageId: seedId("s-3"), pct: 40, text: "Wiring done.", photoIds: [] },
  ],
  "POST /api/decisions/[id]/answer": () => [seedId("d1"), { ok: true, code: DEMO_CODE }],
  "POST /api/decisions/[id]/undo": async () => {
    await call("owner", "POST /api/decisions/[id]/answer", seedId("d2"), { ok: false, code: DEMO_CODE });
    return [seedId("d2"), { code: DEMO_CODE }];
  },
  "POST /api/decisions/[id]/question": () => [seedId("d3"), { question: "Which tile?" }],
  "POST /api/specs/[id]": async () => [await spec(), { value: "Sage" }],
  "GET /api/notifications": () => [""],
  "POST /api/notifications/read": () => ["", {}],
  "GET /api/layouts": () => [""],
  "POST /api/layouts": () => ["", { name: "Corner flat", plan: twoBed }],
  "GET /api/layouts/[id]": () => [ids.layout],
  "POST /api/layouts/[id]": () => [ids.layout, { plan: threeBed }],
  "POST /api/layouts/[id]/renders": () => [ids.layout],
  "POST /api/render-jobs/[id]/retry": async () => {
    const [j] = await db.query<{ id: string }>(
      "insert into render_job (layout_id, version, kind, state, status) values ($1, 1, 'cutaway', 'finished', 'failed') returning id",
      [ids.layout],
    );
    return [j!.id];
  },
  "GET /api/renders/[id]": () => ["nope"],
  "POST /api/worker/claim": () => [""],
  "POST /api/worker/jobs/[id]/result": () => ["nope", PHOTO],
  "POST /api/worker/jobs/[id]/failure": () => ["nope", {}],
};

/** What section 2 allows, written out again here so a change to ACCESS alone fails. */
const EVERYONE = ["owner", "neighbour", "engineer", "architect", "admin"];
const EXPECTED: Record<RouteKey, string[]> = {
  "GET /api/me": [...EVERYONE, "signed out"],
  "POST /api/demo/session": [...EVERYONE, "signed out"],
  "DELETE /api/session": [...EVERYONE, "signed out"],
  "GET /api/flats": EVERYONE,
  "GET /api/flats/[id]": ["owner", "engineer", "architect", "admin"],
  "GET /api/flats/[id]/records": ["owner", "engineer", "architect", "admin"],
  "GET /api/flats/[id]/verify": ["owner", "engineer", "architect", "admin"],
  "POST /api/flats/[id]/decisions": ["engineer", "architect"],
  "POST /api/flats/[id]/demands": ["engineer", "architect"],
  "POST /api/flats/[id]/photos": ["engineer", "architect"],
  // Nobody without a signed link; opening one is tested in photos.test.ts and below.
  "GET /api/photos/[id]": [],
  "POST /api/flats/[id]/spec-requests": ["owner"],
  "POST /api/flats/[id]/site-work": ["owner", "engineer"],
  "POST /api/updates": ["engineer"],
  "POST /api/decisions/[id]/answer": ["owner"],
  "POST /api/decisions/[id]/undo": ["owner"],
  "POST /api/decisions/[id]/question": ["owner"],
  "POST /api/specs/[id]": ["owner"],
  "GET /api/notifications": EVERYONE,
  "POST /api/notifications/read": EVERYONE,
  "GET /api/layouts": ["admin"],
  "POST /api/layouts": ["admin"],
  "GET /api/layouts/[id]": ["admin"],
  "POST /api/layouts/[id]": ["admin"],
  "POST /api/layouts/[id]/renders": ["admin"],
  "POST /api/render-jobs/[id]/retry": ["admin"],
  "GET /api/renders/[id]": [],
  // The render worker's own routes: no person can use them. Tested with the secret in renders.test.ts.
  "POST /api/worker/claim": [],
  "POST /api/worker/jobs/[id]/result": [],
  "POST /api/worker/jobs/[id]/failure": [],
};

describe("every route and role", () => {
  it("every route file is in the access table, and the other way round", () => {
    expect(Object.keys(handlers).sort()).toEqual(Object.keys(ACCESS).sort());
  });

  for (const key of Object.keys(EXPECTED) as RouteKey[])
    it(key, async () => {
      // Those who may not come first, so nothing they did could have made it work for the others.
      const people = [...EVERYONE, "signed out"].sort(
        (a, b) => Number(EXPECTED[key].includes(a)) - Number(EXPECTED[key].includes(b)),
      );
      for (const p of people) {
        const who = p === "signed out" ? null : (p as Who);
        const [id, body] = await GOOD[key]();
        if (key.endsWith("demands") && who === "engineer")
          (body as { photoIds: string[] }).photoIds.push(await photo());
        const r = await call(who, key, id, body);
        const why = `${key} as ${p}: ${JSON.stringify(r.body)}`;
        if (!EXPECTED[key].includes(p)) {
          // Signed out 401; the wrong role 403; right role, someone else's flat 404.
          const asOwner =
            p === "neighbour" && ACCESS[key] !== "open" && (ACCESS[key] as string[]).includes("owner");
          const unknown = ACCESS[key] === "worker" || (who === null && ACCESS[key] !== "open");
          expect(r.status, why).toBe(unknown ? 401 : asOwner ? 404 : 403);
        } else if (key.endsWith("demands") && who === "architect") {
          // Allowed to ask, but has uploaded no proof.
          expect(r.status, why).toBe(422);
          expect(r.body.rule).toBe("LH-03");
        } else expect(r.status, why).toBe(200);
      }
    });
});

describe("what routes return", () => {
  const view = async (who: Who = "owner") =>
    (await call(who, "GET /api/flats/[id]", ids.flat)).body as unknown as FlatView;

  it("the seeded flat reads the same as the demo's own data", async () => {
    const v = await view();
    const byId = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1));
    expect(byId(v.decisions)).toEqual(
      byId(
        DECISIONS.map((d) => ({
          ...d,
          id: seedId(d.id),
          ...(d.st !== "open" && { by: expect.any(String) }),
        })),
      ),
    );
    // The mockup writes "12 Sep"; every other date in it, and here, is "12 Sept".
    expect(v.payments).toEqual(PAYMENTS.map((p) => ({ ...p, d: p.d.replace("Sep", "Sept") })));
    expect(v.updates).toEqual(
      UPDATES.map((u) => ({
        ...u,
      })),
    );
    expect(v.specs).toHaveLength(Object.values(SPECS.rooms).flat().length);
    const r = await call("owner", "GET /api/flats/[id]/records", ids.flat);
    expect(r.body.records).toEqual(RECORDS);
  });

  it("a whole-floor update reaches both owners, and nobody in the other tower", async () => {
    const r = await call("engineer", "POST /api/updates", "", {
      towerId: ids.tower,
      floor: 12,
      stageId: seedId("s-3"),
      pct: 45,
      text: "Conduits done on the floor.",
      onSite: false,
    });
    expect(r.body).toMatchObject({ owners: 2 });
    expect((await view()).updates[0]).toMatchObject({ w: 14, pct: 45, unverified: true });
    expect((await call("neighbour", "GET /api/flats/[id]", ids.otherFlat)).body.updates).toEqual([]);
    const wrong = await call("engineer", "POST /api/updates", "", {
      towerId: ids.otherTower,
      stageId: seedId("s-3"),
      pct: 45,
      text: "x",
    });
    expect(wrong.status).toBe(404);
  });

  it("the location check shows on the update: stamped, or not verified", async () => {
    const post = (onSite?: boolean) =>
      call("engineer", "POST /api/updates", "", {
        flatId: ids.flat,
        stageId: seedId("s-3"),
        pct: 50,
        text: "  Conduits closed. ",
        onSite,
      });
    await post(true);
    const u = (await view()).updates[0]!;
    expect(u).toMatchObject({
      t: "Conduits closed.",
      ver: expect.stringMatching(/^16 Dec, \d\d:\d\d, location matched/),
    });
    await post(undefined);
    const plain = (await view()).updates.find((x) => x.pct === 50 && !x.ver)!;
    expect(plain.unverified).toBeUndefined();
    expect((await call("owner", "GET /api/notifications")).body.notifications[0]).toMatchObject({
      text: "Week 14 site update: Electrical and plumbing, 50% with no photos.",
      link: "overview",
    });
  });

  it("raise → approve → everyone sees it, signed, and both chains verify", async () => {
    const { id } = (await call("engineer", "POST /api/flats/[id]/decisions", ids.flat, NEW())).body;
    expect((await call("owner", "GET /api/notifications")).body.notifications[0]).toMatchObject({
      text: "Decision raised: Add a USB socket. Decide by 11 Jan.",
      unread: true,
    });
    expect((await view()).decisions.find((d) => d.id === id)).toMatchObject({
      st: "open",
      by: "Before plaster",
    });
    await call("owner", "POST /api/decisions/[id]/answer", id, { ok: true, code: DEMO_CODE });
    expect((await view("engineer")).decisions.find((d) => d.id === id)).toMatchObject({
      st: "yes",
      at: "Approved by you, 16 Dec",
    });
    expect((await call("admin", "GET /api/flats/[id]/verify", ids.flat)).body).toEqual({
      audit: { ok: true, n: 2 },
      records: { ok: true, n: 6 },
    });
  });

  it("photos: upload, use as proof, and the owner's link opens it over the API", async () => {
    const up = await call("engineer", "POST /api/flats/[id]/photos", ids.flat, PHOTO);
    const demand = { photoIds: [up.body.id], stageComplete: true };
    expect((await call("engineer", "POST /api/flats/[id]/demands", ids.flat, demand)).status).toBe(200);
    const link = (await view()).decisions.find((d) => d.kind === "pay")!.photos![0]!;
    const open = (url: string) =>
      handlers["GET /api/photos/[id]"]!(new Request(`http://localhost${url}`), {
        params: Promise.resolve({ id: up.body.id }),
      });
    expect([(await open(link)).status, (await open(link.replace("sig=", "sig=x"))).status]).toEqual([
      200, 403,
    ]);
    const text = await call("engineer", "POST /api/flats/[id]/photos", ids.flat, "not a photo");
    expect([text.status, text.body.message]).toEqual([400, "Use a JPEG, PNG or WebP photo."]);
    const far = await call("engineer", "POST /api/flats/[id]/photos", ids.otherFlat, PHOTO);
    expect(far.status).toBe(404);
  });

  it("marks only this person's notifications read", async () => {
    await call("engineer", "POST /api/flats/[id]/decisions", ids.flat, NEW());
    await call("owner", "POST /api/decisions/[id]/question", seedId("d2"), { question: "Why?" });
    await call("engineer", "POST /api/notifications/read", "", {});
    const unread = async (who: Who) =>
      ((await call(who, "GET /api/notifications")).body.notifications as { unread: boolean }[]).filter(
        (n) => n.unread,
      ).length;
    expect([await unread("owner"), await unread("engineer")]).toEqual([1, 0]);
  });
});

describe("bad requests get a reason, never a 500", () => {
  const cases: [string, Who, RouteKey, () => string, unknown, number, RegExp][] = [
    ["broken JSON", "owner", "POST /api/decisions/[id]/answer", () => seedId("d1"), "{", 400, /JSON/],
    ["a list as the body", "engineer", "POST /api/flats/[id]/decisions", () => ids.flat, [], 422, /deciding/],
    ["no answer", "owner", "POST /api/decisions/[id]/answer", () => seedId("d1"), {}, 400, /yes or no/],
    [
      "a wrong code",
      "owner",
      "POST /api/decisions/[id]/answer",
      () => seedId("d1"),
      { ok: true, code: "000000" },
      400,
      /code/,
    ],
    [
      "a number as text",
      "engineer",
      "POST /api/flats/[id]/decisions",
      () => ids.flat,
      { title: "x", nowPaise: "5" },
      400,
      /nowPaise/,
    ],
    [
      "a date that isn't one",
      "engineer",
      "POST /api/flats/[id]/decisions",
      () => ids.flat,
      { lockDate: "2027-02-31" },
      422,
      /lock/,
    ],
    [
      "a very long text",
      "owner",
      "POST /api/decisions/[id]/question",
      () => seedId("d1"),
      { question: "x".repeat(2001) },
      400,
      /question/,
    ],
    [
      "an empty question",
      "owner",
      "POST /api/decisions/[id]/question",
      () => seedId("d1"),
      {},
      400,
      /question/,
    ],
    [
      "progress over 100",
      "engineer",
      "POST /api/updates",
      () => "",
      { flatId: "x", pct: 101, text: "x" },
      400,
      /100/,
    ],
    [
      "an unknown id",
      "owner",
      "POST /api/decisions/[id]/answer",
      () => "nope",
      { ok: true, code: DEMO_CODE },
      404,
      /No such/,
    ],
    [
      "a floor that is no number of floors",
      "engineer",
      "POST /api/updates",
      () => "",
      { towerId: "x", floor: 1e12, pct: 1, text: "x" },
      400,
      /valid/,
    ],
    [
      "a NUL character",
      "owner",
      "POST /api/decisions/[id]/question",
      () => seedId("d1"),
      { question: "a\u0000b" },
      400,
      /valid/,
    ],
    ["an unknown demo role", null, "POST /api/demo/session", () => "", { role: "boss" }, 400, /role/],
  ];
  for (const [what, who, key, id, body, status, message] of cases)
    it(what, async () => {
      const full =
        what === "a date that isn't one" ? { ...NEW(), lockStageId: undefined, ...(body as object) } : body;
      const r = await call(who, key, id(), full);
      expect([r.status, r.body.message]).toEqual([status, expect.stringMatching(message)]);
    });

  it("a write started from another site is refused; the app's own page is not", async () => {
    const send = (origin: string) =>
      call("owner", "POST /api/decisions/[id]/question", seedId("d1"), { question: "Why?" }, { origin });
    expect((await send("https://evil.example")).status).toBe(403);
    expect((await send("null")).status).toBe(403);
    expect((await send("http://localhost")).status).toBe(200);
  });

  it("with DEMO off, nothing can be signed with the demo code", async () => {
    vi.stubEnv("DEMO", "0");
    // A real person, not a sample one: sample people are signed out.
    await db.query("update app_user set sample = false where id = $1", [ids.owner]);
    const r = await call("owner", "POST /api/decisions/[id]/answer", seedId("d1"), {
      ok: true,
      code: DEMO_CODE,
    });
    vi.stubEnv("DEMO", "1");
    expect([r.status, r.body.message]).toEqual([409, "Signing codes aren't available yet."]);
  });
});
