import { fields, route } from "@/lib/server/api";
import { RuleError, type ServerRole } from "@/lib/server/rules";
import { copyOf, demoSignIn, sessionCookie } from "@/lib/server/session";

const ROLES = ["owner", "engineer", "architect", "admin"];

export const POST = route("POST /api/demo/session", async ({ db, actor, body }) => {
  const { role, copy } = fields(body, { role: "string", copy: "string" });
  if (!role || !ROLES.includes(role)) throw new RuleError("input", "Pick a role.");
  const s = await demoSignIn(db, role as ServerRole, copy ?? copyOf(actor));
  return Response.json(
    { copy: s.copy },
    { headers: { "set-cookie": sessionCookie(s.token), "cache-control": "no-store" } },
  );
});
