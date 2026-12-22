import { route } from "@/lib/server/api";
import { retryJob } from "@/lib/server/renders";

export const POST = route("POST /api/render-jobs/[id]/retry", ({ db, actor, id }) => retryJob(db, actor, id));
