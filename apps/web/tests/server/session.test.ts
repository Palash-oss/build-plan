import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@/lib/server/db";
import { IDS, idsOf } from "@/lib/server/db/seed";
import { canSee, flatsOf } from "@/lib/server/scope";
import {
  actorOf,
  copyOf,
  demoSignIn,
  makeToken,
  readToken,
  sessionCookie,
  signature,
} from "@/lib/server/session";
import type { ServerRole } from "@/lib/server/rules";
import { seededDb } from "./open";

vi.stubEnv("SESSION_SECRET", "test-only-".repeat(4));
let db: Db;
beforeAll(async () => void (db = await seededDb()));
afterAll(() => db.close());
afterEach(() => vi.stubEnv("DEMO", "1"));

const asking = (token: string) =>
  actorOf(db, new Request("http://x/", { headers: { cookie: `a=b; lh-session=${token}` } }));

describe("session tokens", () => {
  it("name the person until they expire", async () => {
    const t = makeToken(IDS.owner);
    expect(readToken(t)).toBe(IDS.owner);
    expect(readToken(t, Date.now() + 31 * 86_400_000)).toBeNull();
    expect(await asking(t)).toEqual({ id: IDS.owner, name: "S. Kale", role: "owner" });
  });

  it("refuse any change, a signature made for something else, and nonsense", () => {
    const [id, exp, sig] = makeToken(IDS.owner).split(".") as [string, string, string];
    const other = Buffer.from(IDS.admin).toString("base64url");
    for (const bad of [
      `${other}.${exp}.${sig}`,
      `${id}.${Number(exp) + 1}.${sig}`,
      `${id}.${exp}.${sig[0] === "A" ? "B" : "A"}${sig.slice(1)}`,
      `${id}.${exp}.${signature("photo", `${id}.${exp}`)}`,
      `${id}.${exp}`,
      `${id}.${exp}.${sig}.x`,
      "",
      "...",
    ])
      expect(readToken(bad), bad).toBeNull();
  });

  it("no session, an unknown person, or a sample person with DEMO off: signed out", async () => {
    expect(await actorOf(db, new Request("http://x/"))).toBeNull();
    expect(await asking(makeToken("nobody"))).toBeNull();
    vi.stubEnv("DEMO", "0");
    expect(await asking(makeToken(IDS.owner))).toBeNull();
  });

  it("the cookie can't be read by scripts or sent from other sites", () => {
    expect(sessionCookie("x")).toMatch(/HttpOnly; SameSite=Lax/);
    expect(sessionCookie("")).toMatch(/Max-Age=0/);
    vi.stubEnv("DATABASE_URL", "postgres://x");
    expect(sessionCookie("x")).toMatch(/; Secure$/);
    vi.stubEnv("DATABASE_URL", undefined);
  });

  it("a real database needs its own secret; a short one is refused", () => {
    vi.stubEnv("SESSION_SECRET", "short");
    expect(() => makeToken("x")).toThrow(/32 characters/);
    vi.stubEnv("SESSION_SECRET", undefined);
    vi.stubEnv("DATABASE_URL", "postgres://x");
    expect(() => makeToken("x")).toThrow(/Set SESSION_SECRET/);
    vi.stubEnv("DATABASE_URL", undefined);
    vi.stubEnv("SESSION_SECRET", "test-only-".repeat(4));
  });
});

describe("demo sign-in", () => {
  it("gives each visitor their own copy; the other role joins by its code", async () => {
    const a = await demoSignIn(db, "owner");
    const b = await demoSignIn(db, "owner");
    expect(a.copy).not.toBe(b.copy);
    const engineer = await demoSignIn(db, "engineer", a.copy);
    const [ownerA, engineerA] = [(await asking(a.token))!, (await asking(engineer.token))!];
    expect(engineerA).toMatchObject({ role: "engineer", name: "Vikram" });
    expect(await canSee(db, ownerA, idsOf(a.copy).flat)).toBe(true);
    expect(await canSee(db, engineerA, idsOf(a.copy).flat)).toBe(true);
    // Switching role keeps the copy.
    expect([copyOf(ownerA), copyOf(engineerA), copyOf({ id: IDS.owner })]).toEqual([
      a.copy,
      a.copy,
      undefined,
    ]);
    for (const flat of [idsOf(b.copy).flat, IDS.flat])
      for (const who of [ownerA, engineerA]) expect(await canSee(db, who, flat)).toBe(false);
  });

  it("is refused with DEMO off, and for a code that isn't one", async () => {
    await expect(demoSignIn(db, "owner", "")).rejects.toMatchObject({ rule: "input" });
    await expect(demoSignIn(db, "owner", `${"0".repeat(24)}-`)).rejects.toMatchObject({ rule: "missing" });
    vi.stubEnv("DEMO", "0");
    await expect(demoSignIn(db, "owner")).rejects.toMatchObject({ rule: "missing" });
  });
});

describe("what each role sees", () => {
  const sees: [ServerRole, string, string[]][] = [
    ["owner", IDS.owner, [IDS.flat]],
    ["owner", IDS.neighbour, [IDS.otherFlat, IDS.neighbourFlat]],
    ["engineer", IDS.engineer, [IDS.neighbourFlat, IDS.flat]],
    ["architect", IDS.architect, [IDS.otherFlat, IDS.neighbourFlat, IDS.flat]],
    ["admin", IDS.admin, [IDS.otherFlat, IDS.neighbourFlat, IDS.flat]],
  ];
  for (const [role, id, flats] of sees)
    it(`${id}: ${flats.join(", ")}`, async () => {
      expect((await flatsOf(db, { id, role })).map((f) => f.id)).toEqual(flats);
      for (const f of [IDS.flat, IDS.neighbourFlat, IDS.otherFlat])
        expect(await canSee(db, { id, role }, f), f).toBe(flats.includes(f));
    });

  it("an engineer given one floor sees only that floor; an admin only their developer's projects", async () => {
    await db
      .tx(async (t) => {
        await t.query("update assignment set floor_from = 13, floor_to = 14 where user_id = $1", [
          IDS.engineer,
        ]);
        expect(await flatsOf(t, { id: IDS.engineer, role: "engineer" })).toEqual([]);
        await t.query("insert into developer (id, name) values ('other', 'Other')");
        await t.query(
          "insert into app_user (id, name, role, developer_id) values ('o-admin', 'O', 'admin', 'other')",
        );
        expect(await flatsOf(t, { id: "o-admin", role: "admin" })).toEqual([]);
        throw new Error("undo");
      })
      .catch((e: Error) => {
        if (e.message !== "undo") throw e;
      });
  });
});
