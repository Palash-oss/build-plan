import { fields, route } from "@/lib/server/api";
import { parseCfg, raiseSiteWork } from "@/lib/server/rules";

export const POST = route("POST /api/flats/[id]/site-work", async ({ db, actor, id, body }) => {
  const { version = 0 } = fields(body, { version: "number" });
  const cfg = parseCfg((body as { cfg?: unknown } | null)?.cfg);
  return { added: await raiseSiteWork(db, actor, { flatId: id, version, cfg }) };
});
