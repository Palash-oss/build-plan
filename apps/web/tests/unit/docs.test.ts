import { describe, expect, it } from "vitest";
import { docList, initialState, notificationsFor, reduce, searchDocs } from "@/lib/demo/state";

describe("documents", () => {
  it("lists the papers, receipts for paid instalments, design versions and signed records", () => {
    const s = initialState();
    const d = docList(s, "owner");
    const cats = [...new Set(d.map((x) => x.cat))];
    expect(cats).toEqual(["Legal", "Approvals", "Loan", "Handover", "Receipts", "Design", "Signed records"]);
    expect(d.filter((x) => x.cat === "Receipts")).toHaveLength(
      s.payments.filter((p) => p.s === "paid").length,
    );
    expect(d.filter((x) => x.cat === "Signed records")).toHaveLength(s.records.length);
    expect(d.find((x) => x.n === "Design version 1")!.st).toBe("signed");
  });

  it("a release adds its receipt", () => {
    let s = reduce(initialState(), { type: "demand", photos: 3, time: "10:00", id: "p1" });
    s = reduce(s, { type: "decide", id: "p1", ok: true, time: "10:05" });
    expect(docList(s, "owner").find((x) => x.n === "Receipt: Plaster")).toMatchObject({
      cat: "Receipts",
      meta: "₹7.4 L, paid 16 Dec",
    });
  });

  it("search matches name, group or detail, ignoring case", () => {
    const d = docList(initialState(), "owner");
    expect(searchDocs(d, "RERA").map((x) => x.n)).toEqual(["RERA registration, Skyline Residences Tower B"]);
    expect(searchDocs(d, "sample bank").map((x) => x.n)).toContain("Home loan sanction letter");
    expect(searchDocs(d, "  ")).toHaveLength(d.length);
  });

  it("an upload is named by who sent it and tells the other side", () => {
    const s = reduce(initialState(), {
      type: "upload",
      role: "builder",
      files: [
        { n: "Plaster test.pdf", kb: 120 },
        { n: "Cube test.pdf", kb: 80 },
      ],
      time: "11:00",
    });
    expect(docList(s, "builder").filter((x) => x.cat === "Uploaded by you")).toHaveLength(2);
    expect(docList(s, "owner").filter((x) => x.cat === "Uploaded by Vikram")).toHaveLength(2);
    expect(notificationsFor(s, "owner")[0]!.t).toBe("Vikram added 2 documents to flat 1204.");
    expect(reduce(s, { type: "upload", role: "owner", files: [], time: "11:01" })).toBe(s);
  });
});
