import { route } from "@/lib/server/api";
import { sessionCookie } from "@/lib/server/session";

export const DELETE = route("DELETE /api/session", async () =>
  Response.json({ ok: true }, { headers: { "set-cookie": sessionCookie("") } }),
);
