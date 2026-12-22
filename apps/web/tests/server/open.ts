import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { openPglite, openPostgres, wrapPglite, type Db } from "@/lib/server/db";
import { migrate } from "@/lib/server/db/migrate";
import { seed } from "@/lib/server/db/seed";

/** An empty database: in memory, or its own schema on a real Postgres when TEST_DATABASE_URL is set (CI). */
export async function emptyDb(): Promise<Db> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return openPglite();
  const schema = `t_${randomUUID().replaceAll("-", "")}`;
  const admin = await openPostgres(url);
  await admin.exec(`create schema ${schema}`);
  await admin.close();
  return openPostgres(url, schema);
}

/** A database with the sample project. In memory it is built once per test file, then copied. */
let snapshot: Promise<Blob> | undefined;
export async function seededDb(): Promise<Db> {
  if (process.env.TEST_DATABASE_URL) {
    const db = await emptyDb();
    await migrate(db);
    await seed(db);
    return db;
  }
  snapshot ??= (async () => {
    const pg = await PGlite.create();
    const db = wrapPglite(pg);
    await migrate(db);
    await seed(db);
    const blob = await pg.dumpDataDir("none");
    await db.close();
    return blob;
  })();
  return openPglite(undefined, await snapshot);
}
