import { createHash } from "node:crypto";
import { GENESIS } from "@/lib/demo/chain";
import type { Db } from "./db";

type Entry = {
  flat_id: string;
  seq: number;
  at: Date;
  actor_id: string;
  action: string;
  target: string;
  payload: Record<string, unknown>;
};
type Stored = Entry & { prev_hash: string; hash: string };

/** JSON with sorted keys: the database doesn't keep the order the payload was written in. */
const canonical = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(canonical).join(",")}]`
    : v && typeof v === "object"
      ? `{${Object.entries(v)
          .filter(([, x]) => x !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`)
          .join(",")}}`
      : JSON.stringify(v);

/** LH-04: sha256(prev + event), over everything stored in the entry. */
export const auditHash = (prev: string, e: Entry) =>
  createHash("sha256")
    .update(
      prev +
        canonical({
          flat: e.flat_id,
          seq: e.seq,
          at: e.at.toISOString(),
          actor: e.actor_id,
          action: e.action,
          target: e.target,
          payload: e.payload,
        }),
    )
    .digest("hex");

/** Add an entry to a flat's audit log. The caller holds the flat's row lock, so numbers never clash. */
export async function audit(
  db: Db,
  flatId: string,
  actorId: string,
  action: string,
  target: string,
  payload: Record<string, unknown> = {},
) {
  const [last] = await db.query<{ seq: number; hash: string }>(
    "select seq, hash from audit_event where flat_id = $1 order by seq desc limit 1",
    [flatId],
  );
  const e: Entry = {
    flat_id: flatId,
    seq: (last?.seq ?? 0) + 1,
    at: new Date(),
    actor_id: actorId,
    action,
    target,
    payload,
  };
  const prev = last?.hash ?? GENESIS;
  await db.query(
    `insert into audit_event (flat_id, seq, at, actor_id, action, target, payload, prev_hash, hash)
     values ($1, $2, $3, $4, $5, $6, $7::text::jsonb, $8, $9)`,
    [
      flatId,
      e.seq,
      e.at.toISOString(),
      actorId,
      action,
      target,
      JSON.stringify(payload),
      prev,
      auditHash(prev, e),
    ],
  );
}

export type AuditCheck = { ok: true; n: number } | { ok: false; n: number; at: number };

/** Re-hash a flat's log from the start; `at` is the number of the first entry that doesn't match. */
export async function verifyAudit(db: Db, flatId: string): Promise<AuditCheck> {
  const rows = await db.query<Stored>("select * from audit_event where flat_id = $1 order by seq", [flatId]);
  let prev = GENESIS;
  for (const [i, r] of rows.entries()) {
    if (r.seq !== i + 1 || r.prev_hash !== prev || auditHash(prev, r) !== r.hash)
      return { ok: false, n: rows.length, at: i + 1 };
    prev = r.hash;
  }
  return { ok: true, n: rows.length };
}
