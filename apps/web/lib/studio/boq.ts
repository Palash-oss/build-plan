/**
 * Material list from a studio design (port of the mockup's boq()). Quantities are the sample flat's,
 * estimated from its plan; rates are per project, here sample rates in rupees. Amounts are in paise.
 */
import { rs, type Paise } from "@/lib/money";
import { CATS, type CatKey, type Cfg } from "./catalogue";

/** Sample rates per unit, in rupees (mockup RATE). */
const RATE: Partial<Record<CatKey, Record<string, number>>> = {
  floor: {
    "Engineered oak": 3200,
    Walnut: 3900,
    "Italian marble": 5000,
    "Kota stone": 1450,
    "Vitrified tile": 1900,
  },
  counter: { "White marble": 9000, "Black granite": 5200, "Beige quartz": 14000 },
  kfloor: { "Warm grey tile": 1500, "White tile": 1500, Terrazzo: 2600 },
  slat: { "Walnut slats": 2800, "Oak slats": 2400, "Charcoal slats": 2200, "Ivory slats": 2200 },
  cab: { "White lacquer": 16000, Sage: 17500, Navy: 17500, Graphite: 17500, "Walnut veneer": 24000 },
};
const rate = (k: CatKey, v: string | undefined, fallback: number) => (v && RATE[k]?.[v]) || fallback;

export type BoqRow = { item: string; spec: string; q: number; u: string; rate: Paise; amt: Paise };

export function boq(d: Cfg): BoqRow[] {
  const cat = (k: CatKey) => CATS.find((c) => c.k === k)!;
  const priceOf = (k: CatKey, v: string | undefined) => (cat(k).opts.find((o) => o[0] === v)?.[2] ?? 0) / 100;
  const cab = rate("cab", d.cab, 16000);
  const r: [string, string, number, string, number][] = [
    ["Wall paint, living and dining", `${d.wall}, 2 coats`, 10.5, "L", 420],
    ["Feature wall panelling", d.slat ?? "", 9, "m²", rate("slat", d.slat, 2400)],
    ["Floor, living and dining", `${d.floor}, 8% extra for cutting`, 46, "m²", rate("floor", d.floor, 3000)],
    ["Kitchen base cabinets", d.cab ?? "", 3.6, "running m", cab],
    ["Kitchen wall cabinets", d.cab ?? "", 3, "running m", cab * 0.7],
    ["Countertop", d.counter ?? "", 2.2, "m²", rate("counter", d.counter, 9000)],
    ["Backsplash tiles", d.splash ?? "", 3.2, "m²", 1400],
    ["Kitchen floor tiles", `${d.kfloor}, 8% extra`, 13.3, "m²", rate("kfloor", d.kfloor, 1500)],
  ];
  if (d.tv && d.tv !== "None") r.push(["Television", d.tv, 1, "unit", priceOf("tv", d.tv)]);
  if (d.fridge && d.fridge !== "None") r.push(["Fridge", d.fridge, 1, "unit", priceOf("fridge", d.fridge)]);
  for (const it of d.items)
    for (const c of CATS) for (const o of c.opts) if (o[1] === it) r.push([o[0], c.n, 1, "unit", o[2] / 100]);
  // Rounded to the rupee as the mockup does, then held in paise like every other amount.
  return r.map(([item, spec, q, u, x]) => ({
    item,
    spec,
    q,
    u,
    rate: rs(Math.round(x)),
    amt: rs(Math.round(q * x)),
  }));
}

export const boqTotal = (rows: BoqRow[]) => rows.reduce((t, x) => t + x.amt, 0);

/**
 * CSV in rupees: every field quoted and inner quotes doubled, a total row, and a byte-order mark so
 * Excel reads "m²" as UTF-8. Numbers stay plain so Excel can add them up.
 */
export function boqCsv(rows: BoqRow[]): string {
  const cell = (v: string | number) => (typeof v === "number" ? String(v) : `"${v.replace(/"/g, '""')}"`);
  const line = (vs: (string | number)[]) => vs.map(cell).join(",");
  return (
    "\uFEFF" +
    [
      "Item,Specification,Quantity,Unit,Rate,Amount",
      ...rows.map((x) => line([x.item, x.spec, x.q, x.u, x.rate / 100, x.amt / 100])),
      line(["Total", "", "", "", "", boqTotal(rows) / 100]),
    ].join("\r\n")
  );
}
