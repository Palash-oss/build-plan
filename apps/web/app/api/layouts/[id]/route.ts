import { route } from "@/lib/server/api";
import { layoutView, saveLayout } from "@/lib/server/renders";

export const GET = route("GET /api/layouts/[id]", ({ db, actor, id }) => layoutView(db, actor, id));

/** A new plan for this layout; its images are rendered again. */
export const POST = route("POST /api/layouts/[id]", ({ db, actor, id, body }) =>
  saveLayout(db, actor, { id, plan: (body as { plan?: unknown })?.plan }),
);
