import { route, visible } from "@/lib/server/api";
import { addPhoto, MAX_BYTES } from "@/lib/server/photos";
import { RuleError } from "@/lib/server/rules";
import { getStorage } from "@/lib/server/storage";

/** One photo per request: the file itself as the body. */
export const POST = route("POST /api/flats/[id]/photos", async ({ db, actor, id, req }) => {
  await visible(db, actor, id);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES)
    throw new RuleError("input", "A photo can be up to 10 MB.");
  // Count while reading, so a wrong or missing length can't fill the memory.
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of (req.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > MAX_BYTES) throw new RuleError("input", "A photo can be up to 10 MB.");
    parts.push(part);
  }
  return { id: await addPhoto(db, getStorage(), actor, id, Buffer.concat(parts)) };
});
