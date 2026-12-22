import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Db } from "./index";

export const MIGRATIONS = path.join(process.cwd(), "db/migrations");

/** Apply the .sql files not applied yet, in name order, each one all or nothing. Returns their names. */
export async function migrate(db: Db, dir = MIGRATIONS): Promise<string[]> {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  return db.tx(async (t) => {
    // Two servers starting together: the second waits here, then finds nothing to do.
    await t.query("select pg_advisory_xact_lock(4120451)");
    await t.exec(
      `create table if not exists migration (name text primary key, applied_at timestamptz not null default now());
       alter table migration enable row level security`,
    );
    const done = new Set((await t.query<{ name: string }>("select name from migration")).map((r) => r.name));
    const todo = files.filter((f) => !done.has(f));
    for (const f of todo) {
      await t.exec(readFileSync(path.join(dir, f), "utf8"));
      await t.query("insert into migration (name) values ($1)", [f]);
    }
    return todo;
  });
}
