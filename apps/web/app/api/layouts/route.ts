import { fields, route } from "@/lib/server/api";
import { layoutsOf, saveLayout } from "@/lib/server/renders";

export const GET = route("GET /api/layouts", async ({ db, actor }) => ({
  layouts: await layoutsOf(db, actor),
}));

export const POST = route("POST /api/layouts", ({ db, actor, body }) =>
  saveLayout(db, actor, {
    name: fields(body, { name: "string" }).name,
    plan: (body as { plan?: unknown })?.plan,
  }),
);
