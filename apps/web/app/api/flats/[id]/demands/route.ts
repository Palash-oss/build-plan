import { fields, route } from "@/lib/server/api";
import { raiseDemand } from "@/lib/server/rules";

export const POST = route("POST /api/flats/[id]/demands", async ({ db, actor, id, body }) => {
  const { photoIds = [], stageComplete = false } = fields(body, {
    photoIds: "strings",
    stageComplete: "boolean",
  });
  return { id: await raiseDemand(db, actor, { flatId: id, photoIds, stageComplete }) };
});
