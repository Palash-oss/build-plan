import { fields, route, signingMethod } from "@/lib/server/api";
import { undo } from "@/lib/server/rules";

export const POST = route("POST /api/decisions/[id]/undo", async ({ db, actor, id, body }) =>
  undo(db, actor, { decisionId: id, method: signingMethod(fields(body, { code: "string" }).code) }),
);
