import { route } from "@/lib/server/api";
import { renderAgain } from "@/lib/server/renders";

export const POST = route("POST /api/layouts/[id]/renders", ({ db, actor, id }) =>
  renderAgain(db, actor, id),
);
