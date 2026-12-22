import { route } from "@/lib/server/api";
import { openRender } from "@/lib/server/renders";
import { getStorage } from "@/lib/server/storage";

/** LH-06: opens only with a signed link that hasn't expired. */
export const GET = route("GET /api/renders/[id]", ({ db, id, req }) =>
  openRender(db, getStorage(), id, new URL(req.url)),
);
