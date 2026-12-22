import { fileFrom, route, visible } from "@/lib/server/api";
import { addPhoto, MAX_BYTES } from "@/lib/server/photos";
import { getStorage } from "@/lib/server/storage";

/** One photo per request: the file itself as the body. */
export const POST = route("POST /api/flats/[id]/photos", async ({ db, actor, id, req }) => {
  await visible(db, actor, id);
  const file = await fileFrom(req, MAX_BYTES, "A photo can be up to 10 MB.");
  return { id: await addPhoto(db, getStorage(), actor, id, file) };
});
