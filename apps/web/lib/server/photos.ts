import { randomUUID } from "node:crypto";
import type { Db } from "./db";
import { BadImage, cleanImage } from "./image";
import { RuleError, type Actor } from "./rules";
import { signature, signatureOk } from "./session";
import type { Storage } from "./storage";

export const MAX_BYTES = 10 * 1024 * 1024;
/** Uploaded but not yet used in a demand or update. */
const MAX_WAITING = 50;
const LINK_MS = 10 * 60_000;

/** Store a photo for a flat, without its metadata. The caller has checked that they may see the flat. */
export async function addPhoto(db: Db, storage: Storage, actor: Actor, flatId: string, raw: Buffer) {
  if (raw.length > MAX_BYTES) throw new RuleError("input", "A photo can be up to 10 MB.");
  let clean;
  try {
    clean = cleanImage(raw);
  } catch (e) {
    if (e instanceof BadImage) throw new RuleError("input", "Use a JPEG, PNG or WebP photo.");
    throw e;
  }
  const [w] = await db.query<{ n: number }>(
    "select count(*) n from photo where uploaded_by = $1 and decision_id is null and update_id is null",
    [actor.id],
  );
  if (w!.n >= MAX_WAITING)
    throw new RuleError("state", "Too many unused photos. Post the ones you have first.");
  const key = randomUUID();
  await storage.put(key, clean.bytes);
  const [row] = await db.query<{ id: string }>(
    "insert into photo (flat_id, storage_key, mime, bytes, uploaded_by) values ($1, $2, $3, $4, $5) returning id",
    [flatId, key, clean.mime, clean.bytes.length, actor.id],
  );
  return row!.id;
}

/** LH-06: a link that opens one photo and stops working after 10 minutes. */
export function photoLink(id: string, now = Date.now()) {
  const until = now + LINK_MS;
  return `/api/photos/${id}?until=${until}&sig=${signature("photo", `${id}.${until}`)}`;
}

export async function openPhoto(db: Db, storage: Storage, id: string, url: URL, now = Date.now()) {
  const until = url.searchParams.get("until") ?? "";
  if (!signatureOk("photo", `${id}.${until}`, url.searchParams.get("sig") ?? "") || !(Number(until) > now))
    throw new RuleError("LH-06", "This link has expired.");
  const [p] = await db.query<{ storage_key: string; mime: string }>(
    "select storage_key, mime from photo where id = $1",
    [id],
  );
  const bytes = p && (await storage.get(p.storage_key));
  if (!bytes) throw new RuleError("missing", "No such photo.");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": p.mime,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
      "cache-control": "private, max-age=600",
    },
  });
}
