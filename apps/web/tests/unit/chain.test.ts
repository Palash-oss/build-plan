import { describe, expect, it } from "vitest";
import { checkChain, GENESIS, recordBody, seal, sha256 } from "@/lib/demo/chain";
import { RECORDS, type SignedRecord } from "@/lib/demo/seed";
import { initialState, nextToSeal, reduce } from "@/lib/demo/state";

const copy = () => structuredClone(RECORDS);

describe("signed records chain", () => {
  it("hashes with SHA-256", async () => {
    expect(await sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("the seed's stored links are each record's hash, linked to the one before", async () => {
    let prev = GENESIS;
    for (const r of RECORDS) {
      expect(r.prev).toBe(prev);
      expect(r.hash).toBe(await sha256(recordBody(r, prev)));
      prev = r.hash!;
    }
    // Amounts are hashed in whole rupees, as the mockup does, so fingerprints match it.
    expect(recordBody(RECORDS[1]!, "p")).toBe(
      "Approved: teak main door instead of the flush door|38000|S. Kale|OTP to +91 98200 •••45|9 Nov 2026, 18:21|p",
    );
    expect(RECORDS[0]!.hash!.slice(0, 10)).toBe("3a7b76d053");
  });

  it("an untouched chain is intact", async () => {
    expect(await checkChain(copy())).toEqual({ ok: true, n: 5 });
  });

  it.each([
    ["what", (r: SignedRecord) => (r.what = "Approved: teak main door, free")],
    ["amount", (r: SignedRecord) => (r.amount += 100)],
    ["who", (r: SignedRecord) => (r.by = "Someone else")],
    ["method", (r: SignedRecord) => (r.method = "Phone call")],
    ["time", (r: SignedRecord) => (r.at = "10 Nov 2026, 18:21")],
  ])("changing a record's %s is caught at that record", async (_, edit) => {
    const recs = copy();
    edit(recs[1]!);
    expect(await checkChain(recs)).toEqual({ ok: false, n: 5, at: 1 });
  });

  it("re-hashing a changed record still breaks the next one's link", async () => {
    const recs = copy();
    recs[2]!.amount = 0;
    recs[2]!.hash = await sha256(recordBody(recs[2]!, recs[2]!.prev!));
    expect(await checkChain(recs)).toEqual({ ok: false, n: 5, at: 3 });
  });

  it("deleting a record is caught at the one after it", async () => {
    const recs = copy();
    recs.splice(2, 1);
    expect(await checkChain(recs)).toEqual({ ok: false, n: 4, at: 2 });
  });

  it("a record without a link is not intact", async () => {
    const recs = copy();
    delete recs[4]!.hash;
    expect(await checkChain(recs)).toEqual({ ok: false, n: 5, at: 4 });
  });

  it("a newly signed record is sealed onto the end of the chain", async () => {
    let s = reduce(initialState(), { type: "decide", id: "d2", ok: true, time: "10:15" });
    expect(nextToSeal(s)).toBe(5);
    const link = await seal(s.records[5]!, s.records[4]);
    expect(link.prev).toBe(RECORDS[4]!.hash);
    s = reduce(s, { type: "seal", index: 5, ...link });
    expect(nextToSeal(s)).toBeNull();
    expect(await checkChain(s.records)).toEqual({ ok: true, n: 6 });
    // A second seal for the same record, or one with the wrong link, changes nothing.
    expect(reduce(s, { type: "seal", index: 5, prev: link.prev, hash: "x" })).toBe(s);
    const t = reduce(initialState(), { type: "decide", id: "d2", ok: true, time: "10:15" });
    expect(reduce(t, { type: "seal", index: 5, prev: "wrong", hash: "x" })).toBe(t);
  });
});
