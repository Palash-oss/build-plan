import { route, visible } from "@/lib/server/api";
import { recordsOf } from "@/lib/server/view";

export const GET = route("GET /api/flats/[id]/records", async ({ db, actor, id }) => ({
  records: await recordsOf(db, await visible(db, actor, id)),
}));
