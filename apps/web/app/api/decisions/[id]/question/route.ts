import { fields, route } from "@/lib/server/api";
import { ask } from "@/lib/server/rules";

export const POST = route("POST /api/decisions/[id]/question", async ({ db, actor, id, body }) =>
  ask(db, actor, { decisionId: id, question: fields(body, { question: "string" }).question ?? "" }),
);
