import { route, visible } from "@/lib/server/api";
import { flatView } from "@/lib/server/view";

export const GET = route("GET /api/flats/[id]", async ({ db, actor, id }) =>
  flatView(db, await visible(db, actor, id)),
);
