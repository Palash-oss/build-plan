import { randomUUID } from "node:crypto";
import { openPglite, openPostgres, type Db } from "@/lib/server/db";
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

export async function seededDb(): Promise<Db> {
  const db = await emptyDb();
  await migrate(db);
  await seed(db);
  return db;
}
