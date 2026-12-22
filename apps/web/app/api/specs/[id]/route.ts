import { fields, route } from "@/lib/server/api";
import { changeSpec } from "@/lib/server/rules";

export const POST = route("POST /api/specs/[id]", async ({ db, actor, id, body }) => ({
  result: await changeSpec(db, actor, {
    specItemId: id,
    value: fields(body, { value: "string" }).value ?? "",
  }),
}));
