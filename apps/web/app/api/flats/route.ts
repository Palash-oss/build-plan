import { route } from "@/lib/server/api";
import { flatsOf } from "@/lib/server/scope";

export const GET = route("GET /api/flats", async ({ db, actor }) => ({ flats: await flatsOf(db, actor) }));
