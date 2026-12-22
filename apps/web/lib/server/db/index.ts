import type { PGlite } from "@electric-sql/pglite";
import path from "node:path";
import { mkdirSync } from "node:fs";

/** What the server code sees of a database. Rows come back with int8 as number and dates as cast in SQL. */
export type Db = {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Several statements at once, without parameters (migrations). */
  exec(sql: string): Promise<void>;
  /** All or nothing. Inside `fn`, use only the Db it is given. */
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

/** Paise fit a JS number up to ₹90 trillion; refuse anything a number can't hold exactly. */
const int8 = (v: string) => {
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error(`Number too large: ${v}`);
  return n;
};

/** Postgres inside Node: development and tests. No folder means in memory; `snapshot` starts from a copy. */
export async function openPglite(dir?: string, snapshot?: Blob): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) mkdirSync(dir, { recursive: true });
  // 20 is Postgres's type number for int8.
  return wrapPglite(await PGlite.create({ dataDir: dir, loadDataDir: snapshot, parsers: { 20: int8 } }));
}

export function wrapPglite(pg: PGlite): Db {
  type Conn = Pick<PGlite, "query" | "exec">;
  const wrap = (c: Conn, nested: boolean): Db => ({
    query: async <T>(sql: string, params: unknown[] = []) => (await c.query<T>(sql, params)).rows,
    exec: async (sql) => void (await c.exec(sql)),
    tx: (fn) =>
      (nested ? fn(wrap(c, true)) : pg.transaction((t) => fn(wrap(t as unknown as Conn, true)))) as never,
    close: () => pg.close(),
  });
  return wrap(pg, false);
}

/** A Postgres server, such as Supabase. `schema` keeps test runs apart. */
export async function openPostgres(url: string, schema?: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, {
    max: 5,
    // Supabase's pooler doesn't keep prepared statements between queries.
    prepare: false,
    onnotice: () => {},
    types: { bigint: { to: 20, from: [20], serialize: String, parse: int8 } },
    ...(schema && { connection: { search_path: schema } }),
  });
  type Conn = Pick<typeof sql, "unsafe">;
  const wrap = (c: Conn, nested: boolean): Db => ({
    query: async <T>(q: string, params: unknown[] = []) => [...(await c.unsafe(q, params as never[]))] as T[],
    exec: async (q) => void (await c.unsafe(q)),
    tx: (fn) =>
      (nested ? fn(wrap(c, true)) : sql.begin((t) => fn(wrap(t as unknown as Conn, true)))) as never,
    close: () => sql.end(),
  });
  return wrap(sql, false);
}

/** The app's database, opened once per server: DATABASE_URL if set, otherwise a local folder. */
const g = globalThis as { __lhDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  g.__lhDb ??= (async () => {
    const url = process.env.DATABASE_URL;
    const db = url
      ? await openPostgres(url)
      : await openPglite(path.join(process.env.DATA_DIR ?? path.join(process.cwd(), ".data"), "db"));
    const { migrate } = await import("./migrate");
    await migrate(db);
    // The sample project is only ever written to the local database, never to a real one.
    if (!url) await (await import("./seed")).seed(db);
    return db;
  })().catch((e) => {
    g.__lhDb = undefined;
    throw e;
  });
  return g.__lhDb;
}
