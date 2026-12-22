/**
 * Seed data for the demo, transcribed from mockup/app.js and mockup/features.js. Every record is
 * sample data (`sample: true`), replaced by real project data in Phase 3. Money is in paise.
 * Text here (titles, people, notes) is project content, not UI copy, so it isn't in messages.
 */
import type { FlatRoomKey } from "@/lib/plans/flat";
import { GENESIS } from "./chain";
import { rs, type Paise } from "@/lib/money";
import type { Role } from "@/lib/nav";
import type { View } from "@/lib/nav";
import { wk } from "./timeline";

const S = { sample: true } as const;
type Sample<T> = T & { sample: true };

export const TOTAL: Paise = rs(14_800_000);
export const PEOPLE = {
  owner: "S. Kale",
  engineer: "Vikram, site engineer",
  architect: "Ananya Rao, architect",
};
export const DEVELOPER = "Orbit Developers";
/** The owner's home loan (mockup SANCTION): the bank pays the stages after the owner's own share. */
export const LOAN = {
  sample: true as const,
  sanction: rs(11_000_000),
  bank: "Sample Bank",
  branch: "Baner branch",
  account: "4471",
};
/** The demo's sign-in phone, masked, and its fixed one-time code (nothing is sent). */
export const DEMO_PHONE = "+91 98200 •••45";
export const DEMO_CODE = "482913";

/** Build stages: name, first week, last week, state (done, current, coming). */
export type Stage = Sample<{ name: string; from: number; to: number; state: "done" | "current" | "" }>;
export const STAGES: Stage[] = (
  [
    ["Structure and slabs", 1, 5, "done"],
    ["Blockwork", 6, 13, "done"],
    ["Electrical and plumbing", 14, 17, "current"],
    ["Plaster", 18, 21, ""],
    ["Flooring and tiling", 22, 26, ""],
    ["Kitchen and wardrobes", 27, 31, ""],
    ["Paint and fixtures", 32, 36, ""],
    ["Possession", 38, 38, ""],
  ] as const
).map(([name, from, to, state]) => ({ ...S, name, from, to, state }));

/** What locks when a stage starts, keyed by stage index. */
export const LOCKS: Record<number, string> = {
  3: "Socket, switch and pipe positions lock",
  4: "Tile and floor choices lock",
  5: "Kitchen layout locks",
  6: "Paint colours lock",
};

export type DecisionState = "open" | "yes" | "no";
export type Decision = Sample<{
  id: string;
  /** "pay" for a payment demand raised by the developer; otherwise a design or site decision. */
  kind?: "pay";
  from: string;
  room?: FlatRoomKey;
  title: string;
  why?: string;
  now: Paise;
  later: Paise;
  /** Payment demands: amount, proof and the payment stage they release. */
  amt?: Paise;
  proof?: string;
  stage?: string;
  by: string;
  st: DecisionState;
  at?: string;
  q?: string;
  /** Links to the proof photos (they expire). */
  photos?: string[];
}>;

export const DECISIONS: Decision[] = [
  {
    ...S,
    id: "d1",
    from: PEOPLE.architect,
    room: "kitchen",
    title: "Move the hob 30 cm to the left",
    why: "The chimney duct you chose needs a straight run to the shaft. With the hob where it is, the duct turns twice and loses suction.",
    now: 0,
    later: rs(14000),
    by: "Before plaster, " + wk(18),
    st: "open",
  },
  {
    ...S,
    id: "d2",
    from: PEOPLE.engineer,
    room: "living",
    title: "Add two power points on the TV wall",
    why: "The TV unit in your layout needs four sockets; the plan has two. Adding them now is a few metres of conduit. After plaster the wall is cut and repaired.",
    now: rs(2400),
    later: rs(9500),
    by: "Monday, " + wk(15),
    st: "open",
  },
  {
    ...S,
    id: "d3",
    from: PEOPLE.engineer,
    room: "mbath",
    title: "Anti-skid tiles in both bathrooms",
    why: "The glossy tiles in the standard specification are slippery when wet. The anti-skid range costs more per square metre.",
    now: rs(18500),
    later: rs(41000),
    by: "Before flooring, " + wk(22),
    st: "open",
  },
  {
    ...S,
    id: "d4",
    from: PEOPLE.architect,
    room: "master",
    title: "Move the AC point to the east wall",
    why: "Your bed placement puts the AC directly over the headboard. The east wall gives better airflow and no draught on the bed.",
    now: rs(1800),
    later: rs(7000),
    by: "Before plaster, " + wk(18),
    st: "open",
  },
  {
    ...S,
    id: "d0",
    from: PEOPLE.architect,
    room: "foyer",
    title: "Teak main door instead of the flush door",
    why: "Solid teak frame and shutter, fitted in week 33.",
    now: rs(38000),
    later: rs(38000),
    by: wk(9),
    st: "yes",
    at: "Approved by you, " + wk(9),
  },
  {
    ...S,
    id: "dx",
    from: PEOPLE.engineer,
    room: "living",
    title: "False ceiling with cove lighting in the living room",
    why: "Gypsum ceiling with a 10 cm drop and warm cove lights.",
    now: rs(86000),
    later: rs(86000),
    by: wk(7),
    st: "no",
    at: "Declined by you, " + wk(7),
  },
];

/** Construction-linked instalments: stage, share of the price, status, date paid. */
export type PayState = "paid" | "next" | "req" | "";
export type Payment = Sample<{ n: string; p: number; amt: Paise; s: PayState; d: string }>;
export const PAYMENTS: Payment[] = (
  [
    ["On booking", 10, "paid", "12 Sep"],
    ["On agreement", 10, "paid", "3 Oct"],
    ["Plinth", 15, "paid", "20 Oct"],
    ["Slab of floor 12", 15, "paid", "24 Nov"],
    ["Blockwork", 5, "paid", "12 Dec"],
    ["Plaster", 5, "next", ""],
    ["Flooring", 10, "", ""],
    ["Lift and lobby", 5, "", ""],
    ["Fit-out complete", 15, "", ""],
    ["Possession", 10, "", ""],
  ] as const
).map(([n, p, s, d]) => ({ ...S, n, p, amt: (TOTAL * p) / 100, s, d }));

/** Weekly site updates, newest first. `ver`: the photo stamp matched the site. */
export type Update = Sample<{
  w: number;
  t: string;
  st: string;
  pct: number;
  ph: number;
  /** Stamp: when, and that the photos' location matched the site. */
  ver?: string;
  /** The photos' location didn't match the site. */
  unverified?: boolean;
  /** Links to the photos (they expire). */
  photos?: string[];
}>;
export const UPDATES: Update[] = [
  {
    ...S,
    w: 14,
    ver: "16 Dec, 11:20, location matched the site",
    t: "Electrical conduits laid on the living room and kitchen walls. Plumbing lines for both bathrooms pressure-tested at 10 bar, no leaks. Two socket positions on the TV wall need your decision before Monday.",
    st: "Electrical and plumbing",
    pct: 20,
    ph: 2,
  },
  {
    ...S,
    w: 13,
    t: "Blockwork finished on floor 12, two days behind because of rain. Lintels cast over all windows. Possession date unchanged.",
    st: "Blockwork",
    pct: 100,
    ph: 6,
  },
  {
    ...S,
    w: 12,
    t: "Blockwork 70% done. Door and window openings checked against the drawings, all within 10 mm.",
    st: "Blockwork",
    pct: 70,
    ph: 4,
  },
];

/** Specification per room: [item, what goes in]. */
export const SPECS: Sample<{ rooms: Partial<Record<FlatRoomKey, [string, string][]>> }> = {
  ...S,
  rooms: {
    living: [
      ["Walls", "Emulsion, Chalk white"],
      ["Floor", "Engineered oak, 190 mm planks"],
      ["Windows", "Aluminium, dark grey, double glazed"],
      ["Sockets", "8 points, 2 pending decision"],
    ],
    kitchen: [
      ["Walls", "Emulsion, Chalk white; backsplash ceramic 75 × 150 mm"],
      ["Floor", "Porcelain 600 × 600 mm, warm grey"],
      ["Counter", "Engineered stone, 20 mm"],
      ["Cabinets", "Lacquered white, brass handles"],
    ],
    master: [
      ["Walls", "Emulsion, Chalk white"],
      ["Floor", "Engineered oak"],
      ["Wardrobes", "Walk-in dressing, lacquered white"],
      ["AC", "1 point, position pending decision"],
    ],
    mbath: [
      ["Walls", "Ceramic 300 × 600 mm to 2.1 m"],
      ["Floor", "Porcelain, upgrade to anti-skid pending"],
      ["Fittings", "Wall-hung WC, single basin vanity, glass shower partition"],
    ],
  },
};

export type Notification = Sample<{ to: Role; t: string; at: string; link: View; un: boolean }>;
export const NOTIFICATIONS: Notification[] = [
  {
    ...S,
    to: "owner",
    t: "Vikram proposed version 3 of your design: black granite counter and a dishwasher point.",
    at: "Today, 10:42",
    link: "studio",
    un: true,
  },
  {
    ...S,
    to: "owner",
    t: "Decision raised: add two power points on the TV wall. Decide by Monday.",
    at: "Yesterday",
    link: "decisions",
    un: true,
  },
  {
    ...S,
    to: "owner",
    t: "Week 13 site update posted with 6 photos.",
    at: "7 Dec",
    link: "schedule",
    un: false,
  },
  {
    ...S,
    to: "builder",
    t: "S. Kale sent version 2: sage walls, walnut floor, double-door fridge.",
    at: "12 Dec",
    link: "studio",
    un: false,
  },
  {
    ...S,
    to: "builder",
    t: "S. Kale asked a question on “Move the hob 30 cm to the left”.",
    at: "Yesterday",
    link: "site-week",
    un: true,
  },
];

/** Extra channels per role; the app itself always notifies. */
export type Channels = Record<Role, { wa: boolean; mail: boolean }>;
export const CHANNELS: Channels = { owner: { wa: true, mail: false }, builder: { wa: true, mail: true } };

/** WhatsApp alerts as sent (simulated): template text and a link back into the app. */
export type WhatsApp = Sample<{ to: Role; t: string; at: string; link: View }>;
export const WHATSAPP: WhatsApp[] = [
  {
    ...S,
    to: "owner",
    t: "Vikram proposed version 3 of your design: black granite counter and a dishwasher point.",
    at: "10:42",
    link: "studio",
  },
  {
    ...S,
    to: "owner",
    t: "Decision needed by Monday: add two power points on the TV wall. Cost now ₹2,400, after plaster ₹9,500.",
    at: "Yesterday",
    link: "decisions",
  },
  {
    ...S,
    to: "builder",
    t: "S. Kale asked a question on “Move the hob 30 cm to the left”.",
    at: "Yesterday",
    link: "site-week",
  },
];

/**
 * Signed actions, oldest first, each linked to the one before (lib/demo/chain.ts). The seed's links
 * are stored as signed, like real records; a unit test re-hashes them. New records are sealed by the
 * store right after they're added, so `prev` and `hash` are briefly missing.
 */
export type SignedRecord = Sample<{
  what: string;
  amount: Paise;
  by: string;
  method: string;
  at: string;
  prev?: string;
  hash?: string;
}>;
const OTP = `OTP to ${DEMO_PHONE}`;
export const RECORDS: SignedRecord[] = [
  {
    ...S,
    what: "Agreement for sale signed",
    amount: TOTAL,
    by: PEOPLE.owner,
    method: "Aadhaar e-sign",
    at: "3 Oct 2026, 11:04",
    prev: GENESIS,
    hash: "3a7b76d05386c8f8e0f40a488dbda6a2fd841812ff3175b8b74551752004b119",
  },
  {
    ...S,
    what: "Approved: teak main door instead of the flush door",
    amount: rs(38000),
    by: PEOPLE.owner,
    method: OTP,
    at: "9 Nov 2026, 18:21",
    prev: "3a7b76d05386c8f8e0f40a488dbda6a2fd841812ff3175b8b74551752004b119",
    hash: "efed04e4c7a1be323f9d4a65765678dfa12993c7a2964e0212eebbdfaac44bb7",
  },
  {
    ...S,
    what: "Declined: false ceiling with cove lighting",
    amount: rs(86000),
    by: PEOPLE.owner,
    method: OTP,
    at: "26 Oct 2026, 09:47",
    prev: "efed04e4c7a1be323f9d4a65765678dfa12993c7a2964e0212eebbdfaac44bb7",
    hash: "a8eaade530a4c4485be13585142cd10fbc8e4ec5c003e56ffcd49a84badd87f2",
  },
  {
    ...S,
    what: "Released: slab of floor 12 instalment, 15%",
    amount: rs(2220000),
    by: PEOPLE.owner,
    method: OTP,
    at: "24 Nov 2026, 12:30",
    prev: "a8eaade530a4c4485be13585142cd10fbc8e4ec5c003e56ffcd49a84badd87f2",
    hash: "5b97ef61fa4def0b90c6f2a5290714fd8e232c336557baeb8e693c4cdbc3e025",
  },
  {
    ...S,
    what: "Released: blockwork instalment, 5%",
    amount: rs(740000),
    by: PEOPLE.owner,
    method: OTP,
    at: "12 Dec 2026, 16:05",
    prev: "5b97ef61fa4def0b90c6f2a5290714fd8e232c336557baeb8e693c4cdbc3e025",
    hash: "79b1ca254759ef593a96ce07baab59078cb55574471d5a341dc5aab6955c588f",
  },
];

export type SnagState = "open" | "fixing" | "fixed" | "closed";
export type Snag = Sample<{
  id: number;
  room: FlatRoomKey;
  t: string;
  sev: "Major" | "Minor" | "Cosmetic";
  st: SnagState;
  /** Spot on the cutaway render, as fractions of its width and height. */
  x: number;
  y: number;
  at: string;
  ph: number;
  who?: string;
  due?: string;
  fix?: string;
  /** Why the owner sent it back, if they did. */
  back?: string;
}>;
export const SNAGS: Snag[] = [
  {
    ...S,
    id: 1,
    room: "mbath",
    t: "Grout cracked near the shower drain",
    sev: "Major",
    st: "open",
    x: 0.335,
    y: 0.47,
    at: "15 Dec",
    ph: 2,
  },
  {
    ...S,
    id: 2,
    room: "master",
    t: "Wardrobe shutter doesn’t close flush",
    sev: "Minor",
    st: "fixing",
    x: 0.24,
    y: 0.6,
    at: "14 Dec",
    ph: 1,
    who: "Ravi, carpenter",
    due: "20 Dec",
  },
  {
    ...S,
    id: 3,
    room: "living",
    t: "Paint patch showing on the TV wall",
    sev: "Cosmetic",
    st: "fixed",
    x: 0.47,
    y: 0.69,
    at: "10 Dec",
    ph: 1,
    fix: "Sanded and repainted, two coats.",
  },
  {
    ...S,
    id: 4,
    room: "kitchen",
    t: "Sink tap leaking at the base",
    sev: "Major",
    st: "closed",
    x: 0.64,
    y: 0.6,
    at: "2 Dec",
    ph: 1,
    fix: "Washer replaced, tested for 24 hours.",
  },
];

/** Possession: the date registered with RERA, and the forecast from real progress. */
export const POSSESSION = {
  sample: true,
  promised: Date.UTC(2027, 5, 30),
  forecast: Date.UTC(2027, 6, 14),
  /** Positions on the progress bar, as in the mockup. */
  promisedAt: 88,
  forecastAt: 94,
} as const;

/** Documents for flat 1204 that exist before anything is signed in the app (mockup DOCS). */
export type DocState = "ok" | "signed" | "wait";
export type Doc = Sample<{ n: string; cat: string; meta: string; st: DocState }>;
export const DOCS: Doc[] = (
  [
    ["Agreement for sale", "Legal", "Signed 3 Oct 2026", "signed"],
    ["Allotment letter", "Legal", "12 Sep 2026", "ok"],
    ["RERA registration, Skyline Residences Tower B", "Approvals", "P52100000000 (sample)", "ok"],
    ["Approved building plan", "Approvals", "Municipal approval, Jun 2026", "ok"],
    ["Commencement certificate", "Approvals", "Jul 2026", "ok"],
    ["Home loan sanction letter", "Loan", "Sample Bank, 28 Sep 2026", "ok"],
    ["Occupancy certificate", "Approvals", "Expected at possession", "wait"],
    ["Possession letter", "Handover", "At possession", "wait"],
  ] as const
).map(([n, cat, meta, st]) => ({ ...S, n, cat, meta, st }));

/** A document uploaded in the demo: its name and size only (real uploads come with storage, Phase 3). */
export type Upload = Sample<{ n: string; kb: number; at: string; by: Role }>;

/** Interior studios that quote after possession (mockup STUDIOS). k: share of a full interior they cover. */
export type Studio = Sample<{ n: string; d: string; k: number; w: string }>;
export const STUDIOS: Studio[] = [
  {
    ...S,
    n: "Grain and Grid Interiors",
    d: "Full interiors, modular kitchen and wardrobes",
    k: 1,
    w: "8 to 10 weeks",
  },
  { ...S, n: "Northlight Modular", d: "Modular kitchen and wardrobes only", k: 0.55, w: "5 weeks" },
  { ...S, n: "Casa Baner Studio", d: "Furniture, lighting and soft furnishings", k: 0.38, w: "4 weeks" },
];
