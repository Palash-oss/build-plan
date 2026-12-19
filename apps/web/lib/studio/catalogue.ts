/**
 * Design studio catalogue and rules (port of mockup/studio.js): views, categories and options with
 * prices, the site work some choices need, and the seed versions. Prices are in rupees in the
 * mockup and in paise here. The real catalogue and compositor are Phase 4b.
 */
import { inr, rs, type Paise } from "@/lib/money";

export const W = 1600;
export const H = 1000;

export type ViewKey = "liv_sofa" | "liv_tv" | "kitchen";
export const VIEWS: { k: ViewKey; n: string }[] = [
  { k: "liv_sofa", n: "Living, seating" },
  { k: "liv_tv", n: "Living, TV wall" },
  { k: "kitchen", n: "Kitchen" },
];
/** Per view: the material variants rendered for it and the items that can be added. */
export const VMETA: Record<ViewKey, { vars: string[]; items: string[] }> = {
  liv_sofa: {
    vars: ["var_oak_walnut", "var_oak_marble", "var_oak_kota", "var_oak_tile"],
    items: ["floorlamp", "pendants"],
  },
  liv_tv: {
    vars: ["var_oak_walnut", "var_oak_marble", "var_oak_kota", "var_oak_tile"],
    items: ["tv55", "tv65", "tv75", "soundbar", "ac", "fan", "floorlamp"],
  },
  kitchen: {
    vars: ["var_mrb_granite", "var_mrb_quartz", "var_ftile_white", "var_ftile_terrazzo"],
    items: ["fridge_single", "fridge_double", "fridge_sbs", "microwave", "dishwasher"],
  },
};
/** Mask grey level (÷16) → the category that recolours it. */
export const GMAP: Record<number, CatKey> = {
  1: "wall",
  2: "slat",
  3: "floor",
  4: "sofa",
  5: "rug",
  7: "wood",
  9: "cab",
  10: "counter",
  11: "splash",
  12: "kfloor",
};

export type CatKey =
  | "wall"
  | "slat"
  | "floor"
  | "wood"
  | "sofa"
  | "rug"
  | "cab"
  | "counter"
  | "splash"
  | "kfloor"
  | "tv"
  | "air"
  | "light"
  | "fridge"
  | "kapp";
/** [name, colour / variant / item (null: as rendered), price over standard, swatch]. */
export type Opt = [string, string | null, Paise, string?];
export type Cat = {
  k: CatKey;
  n: string;
  g: "Finishes" | "Furniture" | "Kitchen" | "Appliances";
  views: ViewKey[];
  /** color: recolour; var: swap a rendered variant; one: one item of a set; toggle: items on or off. */
  type: "color" | "var" | "one" | "toggle";
  note?: string;
  opts: Opt[];
};

const LIV: ViewKey[] = ["liv_sofa", "liv_tv"];
const o = (n: string, v: string | null, rupees: number, sw?: string): Opt => [n, v, rs(rupees), sw];

export const CATS: Cat[] = [
  {
    k: "wall",
    n: "Walls",
    g: "Finishes",
    views: LIV,
    type: "color",
    opts: [
      o("Chalk white", null, 0, "#EFEDE9"),
      o("Linen", "#E2D6C2", 0),
      o("Sage", "#A3B198", 0),
      o("Monsoon grey", "#A5AAAD", 0),
      o("Terracotta", "#B8653F", 0),
      o("Deep teal", "#2F5D5B", 0),
      o("Ink blue", "#33415A", 0),
    ],
  },
  {
    k: "slat",
    n: "Feature wall",
    g: "Finishes",
    views: ["liv_tv"],
    type: "color",
    opts: [
      o("Walnut slats", null, 0, "#6E4E36"),
      o("Oak slats", "#B58C62", 0),
      o("Charcoal slats", "#2E2E2F", 0),
      o("Ivory slats", "#E6E0D4", 0),
    ],
  },
  {
    k: "floor",
    n: "Floor",
    g: "Finishes",
    views: LIV,
    type: "var",
    note: "Living and dining, 42.6 m²",
    opts: [
      o("Engineered oak", null, 0, "#B48A62"),
      o("Walnut", "var_oak_walnut", 29800, "#6B4A33"),
      o("Italian marble", "var_oak_marble", 76700, "#E6E2DB"),
      o("Kota stone", "var_oak_kota", -74500, "#74837A"),
      o("Vitrified tile", "var_oak_tile", -55400, "#CFCBC4"),
    ],
  },
  {
    k: "wood",
    n: "Woodwork",
    g: "Finishes",
    views: ["liv_tv", "liv_sofa"],
    type: "color",
    note: "TV unit, dining table, sideboard",
    opts: [
      o("Walnut", null, 0, "#5C4130"),
      o("Natural oak", "#B08A63", 0),
      o("White lacquer", "#ECEAE5", 12000),
      o("Matte black", "#2B2B2C", 8000),
    ],
  },
  {
    k: "sofa",
    n: "Sofa",
    g: "Furniture",
    views: ["liv_sofa"],
    type: "color",
    note: "Your own furniture, to judge the look",
    opts: [
      o("Linen grey", null, 0, "#8F8A82"),
      o("Oat", "#CDBFA8", 0),
      o("Forest", "#4E6650", 0),
      o("Rust", "#A0522D", 0),
      o("Navy", "#2E3A52", 0),
      o("Charcoal", "#3B3B3D", 0),
    ],
  },
  {
    k: "rug",
    n: "Rug",
    g: "Furniture",
    views: LIV,
    type: "color",
    opts: [
      o("Ivory", null, 0, "#CFC6B6"),
      o("Jute", "#B79E78", 0),
      o("Slate", "#6F7378", 0),
      o("Terracotta", "#A8603F", 0),
    ],
  },
  {
    k: "cab",
    n: "Cabinets",
    g: "Kitchen",
    views: ["kitchen"],
    type: "color",
    opts: [
      o("White lacquer", null, 0, "#F1EFEA"),
      o("Sage", "#9DAA94", 9000),
      o("Navy", "#2F3D55", 9000),
      o("Graphite", "#3E4043", 9000),
      o("Walnut veneer", "#6B4A33", 38000),
    ],
  },
  {
    k: "counter",
    n: "Countertop",
    g: "Kitchen",
    views: ["kitchen"],
    type: "var",
    opts: [
      o("White marble", null, 0, "#ECE9E3"),
      o("Black granite", "var_mrb_granite", -9000, "#232427"),
      o("Beige quartz", "var_mrb_quartz", 22000, "#E3D9C8"),
    ],
  },
  {
    k: "splash",
    n: "Backsplash",
    g: "Kitchen",
    views: ["kitchen"],
    type: "color",
    opts: [
      o("Ivory tile", null, 0, "#E9E4DA"),
      o("Sage tile", "#8FA08A", 4500),
      o("Terracotta tile", "#B4683F", 4500),
      o("Charcoal tile", "#3A3B3D", 4500),
    ],
  },
  {
    k: "kfloor",
    n: "Kitchen floor",
    g: "Kitchen",
    views: ["kitchen"],
    type: "var",
    opts: [
      o("Warm grey tile", null, 0, "#D6D3CD"),
      o("White tile", "var_ftile_white", 0, "#EEEDEA"),
      o("Terrazzo", "var_ftile_terrazzo", 14500, "#CFC7BA"),
    ],
  },
  {
    k: "tv",
    n: "Television",
    g: "Appliances",
    views: ["liv_tv"],
    type: "one",
    opts: [
      o("None", null, 0),
      o("55-inch", "tv55", 62000),
      o("65-inch", "tv65", 98000),
      o("75-inch", "tv75", 165000),
    ],
  },
  {
    k: "air",
    n: "Sound and air",
    g: "Appliances",
    views: ["liv_tv"],
    type: "toggle",
    opts: [
      o("Soundbar", "soundbar", 24000),
      o("Split AC, 1.5 t", "ac", 46000),
      o("Ceiling fan", "fan", 6800),
    ],
  },
  {
    k: "light",
    n: "Lighting",
    g: "Appliances",
    views: ["liv_sofa", "liv_tv"],
    type: "toggle",
    opts: [o("Floor lamp", "floorlamp", 14000), o("Dining pendants", "pendants", 18000)],
  },
  {
    k: "fridge",
    n: "Fridge",
    g: "Appliances",
    views: ["kitchen"],
    type: "one",
    opts: [
      o("None", null, 0),
      o("Single door", "fridge_single", 24000),
      o("Double door", "fridge_double", 48000),
      o("Side-by-side", "fridge_sbs", 112000),
    ],
  },
  {
    k: "kapp",
    n: "Kitchen appliances",
    g: "Appliances",
    views: ["kitchen"],
    type: "toggle",
    opts: [o("Microwave", "microwave", 14000), o("Built-in dishwasher", "dishwasher", 46000)],
  },
];
export const CAT = Object.fromEntries(CATS.map((c) => [c.k, c])) as Record<CatKey, Cat>;

/** A set of choices: an option name per single-choice category, and the toggled items. */
export type Cfg = Partial<Record<CatKey, string>> & { items: string[] };

export const BASE: Cfg = {
  wall: "Chalk white",
  slat: "Walnut slats",
  floor: "Engineered oak",
  wood: "Walnut",
  sofa: "Linen grey",
  rug: "Ivory",
  cab: "White lacquer",
  counter: "White marble",
  splash: "Ivory tile",
  kfloor: "Warm grey tile",
  tv: "None",
  fridge: "None",
  items: [],
};
const V2: Cfg = {
  ...BASE,
  wall: "Sage",
  floor: "Walnut",
  sofa: "Forest",
  rug: "Jute",
  tv: "55-inch",
  fridge: "Double door",
  items: ["ac", "fan", "floorlamp", "pendants"],
};
const V3: Cfg = { ...V2, counter: "Black granite", items: [...V2.items, "dishwasher"] };

export type VersionRole = "owner" | "builder" | "architect";
export type Version = {
  sample: true;
  n: number;
  by: string;
  role: VersionRole;
  at: string;
  note: string;
  cfg: Cfg;
  st: "agreed" | "sent" | "saved";
};
export const VERSIONS: Version[] = [
  {
    sample: true,
    n: 1,
    by: "Ananya Rao, architect",
    role: "architect",
    at: "2 Sep",
    note: "Standard specification from the developer.",
    cfg: BASE,
    st: "agreed",
  },
  {
    sample: true,
    n: 2,
    by: "S. Kale",
    role: "owner",
    at: "12 Dec",
    note: "Sage walls, walnut floor, forest-green sofa, appliances.",
    cfg: V2,
    st: "sent",
  },
  {
    sample: true,
    n: 3,
    by: "Vikram, site engineer",
    role: "builder",
    at: "Today, 10:42",
    note: "Black granite instead of marble: marble stains with turmeric and oil. Added the dishwasher so its water point goes in before plaster.",
    cfg: V3,
    st: "sent",
  },
];

export const optOf = (k: CatKey, cfg: Cfg) => CAT[k].opts.find((x) => x[0] === cfg[k]);

/** Finishes and appliances over the standard specification. */
export function price(cfg: Cfg) {
  let fin = 0;
  let app = 0;
  for (const c of CATS) {
    if (c.type === "toggle") {
      for (const x of c.opts) if (cfg.items.includes(x[1]!)) app += x[2];
    } else {
      const x = optOf(c.k, cfg);
      if (!x) continue;
      if (c.g === "Appliances") app += x[2];
      else fin += x[2];
    }
  }
  return { fin, app };
}

/** Site work the choices need: what it is, its cost before plaster, and after. */
export function checks(cfg: Cfg): [string, Paise, Paise][] {
  const r: [string, number, number][] = [];
  if (cfg.fridge === "Side-by-side")
    r.push([
      "Side-by-side fridge needs a 0.9 m niche; the plan has 0.8 m. Widen it before plaster.",
      6500,
      22000,
    ]);
  if (cfg.items.includes("dishwasher"))
    r.push(["Dishwasher needs a water inlet and drain under the counter.", 3800, 15000]);
  if (cfg.items.includes("ac"))
    r.push(["Split AC needs a 16 A point and a drain pipe in the wall.", 2900, 11000]);
  if (cfg.items.includes("fan")) r.push(["Ceiling fan needs a hook box cast into the slab.", 900, 4500]);
  if (cfg.tv === "65-inch" || cfg.tv === "75-inch")
    r.push([`A ${cfg.tv} TV with soundbar needs 4 sockets on the TV wall; the plan has 2.`, 2400, 9500]);
  if (cfg.items.includes("pendants"))
    r.push(["Dining pendants need two ceiling points over the table.", 1600, 6000]);
  return r.map(([t, now, later]) => [t, rs(now), rs(later)]);
}

/** What changed from `a` to `b`, as [category, change]. */
export function diff(a: Cfg, b: Cfg): [string, string][] {
  const out: [string, string][] = [];
  for (const c of CATS) {
    if (c.type === "toggle") {
      for (const x of c.opts) {
        const was = a.items.includes(x[1]!);
        const is = b.items.includes(x[1]!);
        if (was !== is) out.push([c.n, `${is ? "Add" : "Remove"} ${x[0].toLowerCase()}`]);
      }
    } else if (a[c.k] !== b[c.k]) out.push([c.n, `${a[c.k]} → ${b[c.k]}`]);
  }
  return out;
}

/** A choice applied to a set of choices: a single option, or an item toggled. */
export function pick(cfg: Cfg, k: CatKey, name: string): Cfg {
  const c = CAT[k];
  if (c.type !== "toggle") return { ...cfg, [k]: name };
  const it = c.opts.find((x) => x[0] === name)![1]!;
  return { ...cfg, items: cfg.items.includes(it) ? cfg.items.filter((x) => x !== it) : [...cfg.items, it] };
}

/** Is this rendered item shown with these choices? */
export function itemOn(cfg: Cfg, it: string) {
  if (cfg.items.includes(it)) return true;
  for (const c of CATS)
    if (c.type === "one") {
      const x = c.opts.find((y) => y[1] === it);
      if (x) return cfg[c.k] === x[0];
    }
  return false;
}

/** Signed amount, as the mockup shows a difference: "+₹29,800", "−₹9,000". */
export const signed = (p: Paise) => (p < 0 ? "−" : p > 0 ? "+" : "") + inr(Math.abs(p));
