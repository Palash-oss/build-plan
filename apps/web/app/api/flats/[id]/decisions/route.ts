import { fields, route } from "@/lib/server/api";
import { raiseDecision, type NewDecision } from "@/lib/server/rules";

export const POST = route("POST /api/flats/[id]/decisions", async ({ db, actor, id, body }) => {
  const d = fields(body, {
    room: "string",
    title: "string",
    reason: "string",
    nowPaise: "number",
    laterPaise: "number",
    lockStageId: "string",
    lockDate: "string",
    specItemId: "string",
    specValue: "string",
  });
  // Missing parts are refused by LH-02, which says what's missing.
  return { id: await raiseDecision(db, actor, { ...d, flatId: id } as NewDecision) };
});
