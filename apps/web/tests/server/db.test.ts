import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/lib/server/db";
import { migrate } from "@/lib/server/db/migrate";
import { IDS, seed } from "@/lib/server/db/seed";
import { rs } from "@/lib/money";
import { emptyDb, seededDb } from "./open";

const one = async <T>(db: Db, sql: string, p: unknown[] = []) => (await db.query<T>(sql, p))[0]!;

describe("migrations", () => {
  it("run from empty, once each; a second run and a second seed change nothing", async () => {
    const db = await emptyDb();
    expect(await migrate(db)).toEqual([
      "001_init.sql",
      "002_append_only.sql",
      "003_decision_source.sql",
      "004_render_queue.sql",
    ]);
    expect(await migrate(db)).toEqual([]);
    expect(await seed(db)).toBe(true);
    expect(await seed(db)).toBe(false);
    expect(await one(db, "select count(*) n from flat")).toEqual({ n: 3 });
    await db.close();
  });
});

describe("the seeded database", () => {
  let db: Db;
  beforeAll(async () => void (db = await seededDb()));
  afterAll(() => db.close());

  it("has the demo's figures: ₹148 L price, ₹81.4 L paid, plaster next, 4 open decisions", async () => {
    const f = [IDS.flat];
    expect(await one(db, "select price_paise p from flat where id=$1", f)).toEqual({ p: rs(14_800_000) });
    expect(
      await one(
        db,
        "select sum(amount_paise)::bigint n, sum(pct)::int pct from milestone where flat_id=$1",
        f,
      ),
    ).toEqual({ n: rs(14_800_000), pct: 100 });
    expect(
      await one(
        db,
        "select sum(amount_paise)::bigint n from milestone where flat_id=$1 and status='paid'",
        f,
      ),
    ).toEqual({ n: rs(8_140_000) });
    expect(await one(db, "select name from milestone where flat_id=$1 and status='next'", f)).toEqual({
      name: "Plaster",
    });
    expect(
      await one(
        db,
        "select count(*) n, sum(later_paise - now_paise)::bigint saved from decision where flat_id=$1 and status='open'",
        f,
      ),
    ).toEqual({ n: 4, saved: rs(48_800) });
  });

  it("marks every seeded row as sample data", async () => {
    const tables = await db.query<{ t: string }>(
      "select table_name t from information_schema.columns where table_schema=current_schema() and column_name='sample'",
    );
    expect(tables.length).toBeGreaterThan(15);
    for (const { t } of tables)
      expect(await one(db, `select count(*) n from ${t} where not sample`), t).toEqual({ n: 0 });
  });

  it("LH-07: every money column is a whole number of paise", async () => {
    const cols = await db.query<{ c: string; type: string }>(
      `select table_name || '.' || column_name c, data_type type from information_schema.columns
       where table_schema=current_schema() and (column_name like '%paise%' or column_name ~ 'amount|price|cost')`,
    );
    expect(cols.length).toBeGreaterThanOrEqual(6);
    for (const { c, type } of cols) expect([c, type]).toEqual([expect.stringMatching(/_paise$/), "bigint"]);
  });

  it("has row security on for every table, so Supabase's public API shows nothing", async () => {
    const open = await db.query(
      "select relname from pg_class c join pg_namespace n on n.oid=relnamespace where nspname=current_schema() and relkind='r' and not relrowsecurity",
    );
    expect(open).toEqual([]);
  });

  const bad: [string, string, string][] = [
    ["an unknown role", "insert into app_user (name, role) values ('X', 'boss')", "app_user_role_check"],
    ["an unknown status", "update decision set status='maybe' where id='d1'", "decision_status_check"],
    [
      "a negative cost",
      `insert into decision (flat_id, kind, title, reason, room, lock_date, later_paise, created_by)
       values ('${IDS.flat}', 'change', 'T', 'why', 'living', '2027-01-11', -1, '${IDS.engineer}')`,
      "decision_later_paise_check",
    ],
    [
      "a paid instalment without a date",
      "update milestone set paid_on=null where status='paid'",
      "milestone_check",
    ],
    [
      "an update for a flat and a tower at once",
      `update site_update set tower_id='${IDS.tower}'`,
      "site_update_check",
    ],
  ];
  for (const [what, sql, constraint] of bad)
    it(`refuses ${what}`, async () => {
      await expect(db.query(sql)).rejects.toThrow(constraint);
    });

  it("LH-03: refuses a second open demand for a flat", async () => {
    const add = (id: string) =>
      db.query(
        `insert into decision (id, flat_id, kind, title, amount_paise, milestone_id, created_by, sample)
         values ($1, $2, 'demand', 'Plaster', 100, $3, $4, true)`,
        [id, IDS.flat, `${IDS.flat}-m6`, IDS.engineer],
      );
    await add("x1");
    await expect(add("x2")).rejects.toThrow(/one_open_demand/);
  });

  it("undoes everything in a transaction that fails", async () => {
    await expect(
      db.tx(async (t) => {
        await t.query("update flat set number='9999' where id=$1", [IDS.flat]);
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    expect(await one(db, "select number from flat where id=$1", [IDS.flat])).toEqual({ number: "1204" });
  });
});
