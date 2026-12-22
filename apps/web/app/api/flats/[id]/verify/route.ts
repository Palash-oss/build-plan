import { checkChain } from "@/lib/demo/chain";
import { route, visible } from "@/lib/server/api";
import { verifyAudit } from "@/lib/server/audit";
import { recordsOf } from "@/lib/server/view";

/** LH-04: re-hash the flat's audit log and its signed records. */
export const GET = route("GET /api/flats/[id]/verify", async ({ db, actor, id }) => {
  await visible(db, actor, id);
  return { audit: await verifyAudit(db, id), records: await checkChain(await recordsOf(db, id)) };
});
