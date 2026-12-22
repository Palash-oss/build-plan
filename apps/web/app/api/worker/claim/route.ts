import { route } from "@/lib/server/api";
import { claimJob } from "@/lib/server/renders";

export const POST = route("POST /api/worker/claim", async ({ db }) => ({ job: await claimJob(db) }));
