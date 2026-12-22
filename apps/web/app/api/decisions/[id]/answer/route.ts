import { fields, route, signingMethod } from "@/lib/server/api";
import { decide, RuleError } from "@/lib/server/rules";

export const POST = route("POST /api/decisions/[id]/answer", async ({ db, actor, id, body }) => {
  const { ok, code } = fields(body, { ok: "boolean", code: "string" });
  if (ok === undefined) throw new RuleError("input", "Say yes or no.");
  await decide(db, actor, { decisionId: id, ok, method: signingMethod(code) });
});
