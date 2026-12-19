/**
 * Tamper-evident chain of signed records (mockup features.js: sha, body, addRec, #recV).
 *
 * Each record stores the hash of the one before it (`prev`) and its own SHA-256 `hash` over
 * what | amount | by | method | at | prev. Changing a record changes its hash; deleting one breaks
 * the next record's `prev`. Amounts are hashed in whole rupees, as the mockup does, so the
 * fingerprints match it. Phase 3 moves sealing to the server; checking stays the same.
 */
import type { SignedRecord } from "./seed";

export const GENESIS = "0".repeat(64);

type Fields = Pick<SignedRecord, "what" | "amount" | "by" | "method" | "at">;

export const recordBody = (r: Fields, prev: string) =>
  [r.what, Math.round(r.amount / 100) || 0, r.by, r.method, r.at, prev].join("|");

/** SHA-256 hex digest by Web Crypto. */
export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** The link for a record that follows `before` (undefined for the first record). */
export async function seal(r: Fields, before?: { hash?: string }) {
  const prev = before ? before.hash! : GENESIS;
  return { prev, hash: await sha256(recordBody(r, prev)) };
}

export type Check = { ok: true; n: number } | { ok: false; n: number; at: number };

/**
 * Re-hash the chain from the start. `at` is the index of the first record that doesn't match:
 * its own fields were changed, or its link to the record before was broken.
 */
export async function checkChain(records: SignedRecord[]): Promise<Check> {
  let prev = GENESIS;
  for (const [at, r] of records.entries()) {
    if (!r.hash || r.prev !== prev || (await sha256(recordBody(r, prev))) !== r.hash)
      return { ok: false, n: records.length, at };
    prev = r.hash;
  }
  return { ok: true, n: records.length };
}
