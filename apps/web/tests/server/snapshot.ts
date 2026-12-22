import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { TestProject } from "vitest/node";
import { wrapPglite } from "@/lib/server/db";
import { migrate } from "@/lib/server/db/migrate";
import { seed } from "@/lib/server/db/seed";

declare module "vitest" {
  export interface ProvidedContext {
    snapshot: string;
  }
}

/** Build the sample database once per run; every test that needs it starts from its own copy. */
export default async function setup(project: TestProject) {
  if (process.env.TEST_DATABASE_URL) return project.provide("snapshot", "");
  const pg = await PGlite.create();
  const db = wrapPglite(pg);
  await migrate(db);
  await seed(db);
  const dir = mkdtempSync(path.join(tmpdir(), "livehome-test-"));
  const file = path.join(dir, "db.tar");
  writeFileSync(file, Buffer.from(await (await pg.dumpDataDir("none")).arrayBuffer()));
  await db.close();
  project.provide("snapshot", file);
  return () => rmSync(dir, { recursive: true });
}
