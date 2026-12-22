import { fileFrom, route } from "@/lib/server/api";
import { finishJob, MAX_RENDER } from "@/lib/server/renders";
import { RuleError } from "@/lib/server/rules";
import { getStorage } from "@/lib/server/storage";

/** The image as the body; the job's token and the image's meta (JSON) in headers. */
export const POST = route("POST /api/worker/jobs/[id]/result", async ({ db, id, req }) => {
  let meta: unknown;
  try {
    meta = JSON.parse(req.headers.get("x-render-meta") ?? "");
  } catch {
    throw new RuleError("input", "The image's details aren't valid.");
  }
  const image = await fileFrom(req, MAX_RENDER, "That image is too large.");
  await finishJob(db, getStorage(), id, req.headers.get("x-render-token") ?? "", meta, image);
});
