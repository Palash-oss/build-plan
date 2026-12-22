import { describe, expect, it } from "vitest";
import { initialState, notificationsFor, reduce } from "@/lib/demo/state";
import { rs } from "@/lib/money";
import { boq, boqCsv, boqTotal, type BoqRow } from "@/lib/studio/boq";
import { BASE } from "@/lib/studio/catalogue";

describe("material list", () => {
  it("rows and total from the seed design (version 3), worked out by hand with the mockup's rates", () => {
    const r = boq(initialState().studio.draft);
    expect(r).toHaveLength(15);
    expect(r[0]).toEqual({
      item: "Wall paint, living and dining",
      spec: "Sage, 2 coats",
      q: 10.5,
      u: "L",
      rate: rs(420),
      amt: rs(4410),
    });
    // Wall cabinets cost 70% of the base cabinets' rate.
    expect(r.find((x) => x.item === "Kitchen wall cabinets")).toMatchObject({
      rate: rs(11200),
      amt: rs(33600),
    });
    expect(r.find((x) => x.item === "Countertop")).toMatchObject({ spec: "Black granite", amt: rs(11440) });
    expect(r.map((x) => x.item).slice(8)).toEqual([
      "Television",
      "Fridge",
      "Split AC, 1.5 t",
      "Ceiling fan",
      "Floor lamp",
      "Dining pendants",
      "Built-in dishwasher",
    ]);
    // Finishes ₹3,36,080 + appliances ₹2,40,800.
    expect(boqTotal(r)).toBe(rs(576880));
  });

  it("the developer's standard design has no appliances", () => {
    const r = boq(BASE);
    expect(r).toHaveLength(8);
    expect(r.find((x) => x.item === "Floor, living and dining")).toMatchObject({
      rate: rs(3200),
      amt: rs(147200),
    });
  });

  it("CSV: quoted text with doubled quotes, plain numbers in rupees, a total row, BOM for Excel", () => {
    const rows: BoqRow[] = [
      { item: 'Tile "Kota", 2 cm', spec: "Grey, honed", q: 1.5, u: "m²", rate: rs(1000), amt: rs(1500) },
      { item: "Paint", spec: "", q: 2, u: "L", rate: rs(420), amt: rs(840) },
    ];
    const csv = boqCsv(rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Item,Specification,Quantity,Unit,Rate,Amount",
      '"Tile ""Kota"", 2 cm","Grey, honed",1.5,"m²",1000,1500',
      '"Paint","",2,"L",420,840',
      '"Total","","","","",2340',
    ]);
  });

  it("sharing tells the other side how many items", () => {
    const s = reduce(initialState(), { type: "boqShare", role: "owner", items: 15, time: "10:00" });
    expect(notificationsFor(s, "builder")[0]).toMatchObject({
      t: "Material list for flat 1204 shared: 15 items.",
      link: "boq",
    });
  });
});
