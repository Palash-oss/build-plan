import { fields, route } from "@/lib/server/api";
import { requestChange } from "@/lib/server/rules";

export const POST = route("POST /api/flats/[id]/spec-requests", async ({ db, actor, id, body }) =>
  requestChange(db, actor, { flatId: id, room: fields(body, { room: "string" }).room ?? "" }),
);
