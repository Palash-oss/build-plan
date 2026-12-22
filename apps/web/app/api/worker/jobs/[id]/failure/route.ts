import { fields, route } from "@/lib/server/api";
import { failJob } from "@/lib/server/renders";

export const POST = route("POST /api/worker/jobs/[id]/failure", ({ db, id, body }) => {
  const { token, error } = fields(body, { token: "string", error: "string" });
  return failJob(db, id, token ?? "", error ?? "");
});
