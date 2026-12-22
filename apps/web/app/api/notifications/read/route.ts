import { fields, route } from "@/lib/server/api";

/** Mark the given notifications read, or all of them. Only ever this person's own. */
export const POST = route("POST /api/notifications/read", async ({ db, actor, body }) => {
  const { ids } = fields(body, { ids: "strings" });
  await db.query(
    "update notification set read_at = now() where user_id = $1 and read_at is null and ($2::text[] is null or id = any($2::text[]))",
    [actor.id, ids ?? null],
  );
});
