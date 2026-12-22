/**
 * Open the local database as the server starts: doing it takes a few seconds, and otherwise the first
 * visitor waits for it, along with everyone else asking for a page meanwhile. A hosted database has
 * nothing to build, so it is connected to when first needed.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DATABASE_URL) return;
  const { getDb } = await import("@/lib/server/db");
  // If it can't open, pages that don't need it still work, and the next request tries again.
  await getDb().catch((e) => console.error("The local database didn't open:", e));
}
