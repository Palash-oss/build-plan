import { fields, route } from "@/lib/server/api";
import { postUpdate } from "@/lib/server/rules";

export const POST = route("POST /api/updates", async ({ db, actor, body }) => {
  const u = fields(body, {
    flatId: "string",
    towerId: "string",
    floor: "number",
    stageId: "string",
    pct: "number",
    text: "string",
    photoIds: "strings",
    onSite: "boolean",
  });
  return postUpdate(db, actor, {
    ...u,
    stageId: u.stageId ?? "",
    pct: u.pct ?? NaN,
    text: u.text ?? "",
    photoIds: u.photoIds ?? [],
  });
});
