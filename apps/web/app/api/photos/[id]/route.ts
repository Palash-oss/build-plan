import { route } from "@/lib/server/api";
import { openPhoto } from "@/lib/server/photos";
import { getStorage } from "@/lib/server/storage";

/** LH-06: opens only with a signed link that hasn't expired (made by the flat's own routes). */
export const GET = route("GET /api/photos/[id]", async ({ db, id, req }) =>
  openPhoto(db, getStorage(), id, new URL(req.url)),
);
