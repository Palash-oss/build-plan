/**
 * What the screens show, and what can still happen in this tab only (snags, documents, the design
 * studio, the bank letter). Decisions, payments, updates and signed records come from the server, which
 * alone decides what may change (lib/server/rules.ts); see lib/demo/remote.ts.
 */
import type { Role, View } from "@/lib/nav";
import type { Loaded, Note } from "./remote";
import * as seed from "./seed";
import { lakh } from "@/lib/money";
import { type FlatRoomKey } from "@/lib/plans/flat";
import { checks, pick, VERSIONS, type CatKey, type Cfg, type Version } from "@/lib/studio/catalogue";
import { lockDate, TODAY, TODAY_T } from "./timeline";

export type DemoState = {
  decisions: seed.Decision[];
  payments: seed.Payment[];
  updates: seed.Update[];
  /** Notifications made in this tab, by the screens that aren't on the server yet. */
  notifications: seed.Notification[];
  /** The signed-in person's notifications from the server, newest first. */
  notes: { role: Role; list: Note[] };
  whatsapp: (seed.WhatsApp & { fresh?: boolean })[];
  records: seed.SignedRecord[];
  snags: seed.Snag[];
  /** Documents uploaded in the demo, by either side. */
  uploads: seed.Upload[];
  channels: seed.Channels;
  /** Payment stages whose bank demand letter has been sent. */
  letters: string[];
  /** Design studio: the shared versions, the one the draft started from, and the draft. */
  studio: { versions: Version[]; from: number; draft: Cfg };
};

export const initialState = (): DemoState =>
  structuredClone({
    decisions: seed.DECISIONS,
    payments: seed.PAYMENTS,
    updates: seed.UPDATES,
    notifications: seed.NOTIFICATIONS,
    notes: { role: "owner" as Role, list: [] as Note[] },
    whatsapp: seed.WHATSAPP,
    records: seed.RECORDS,
    snags: seed.SNAGS,
    uploads: [] as seed.Upload[],
    channels: seed.CHANNELS,
    letters: [] as string[],
    studio: { versions: VERSIONS, from: 3, draft: VERSIONS[2]!.cfg },
  });

export type Action =
  /** The flat as the server has it: replaces decisions, payments, updates and records. */
  /** Tell `to` something in the app, and on WhatsApp if they opted in. `time` is the clock for WhatsApp. */
  | { type: "loaded"; from: Loaded }
  | { type: "notify"; to: Role; t: string; link: View; time: string }
  | { type: "read"; index: number }
  | { type: "readAll"; role: Role }
  | { type: "channel"; role: Role; ch: "wa" | "mail"; on: boolean }
  /** The bank demand letter for the next instalment is sent. */
  | { type: "letter"; time: string }
  /** Design studio: change one choice in the draft, or go back to the version it started from. */
  | { type: "studioPick"; k: CatKey; name: string }
  | { type: "studioReset" }
  /** Save the draft as the next version and send it to the other side. */
  | { type: "studioSend"; role: Role; note: string; time: string }
  /** Agree the latest version from the other side; its site work becomes decisions. */
  | { type: "studioAccept"; role: Role; time: string }
  /** Developer sends a notice; the demo owner gets it if their flat is among the recipients. */
  | { type: "notice"; text: string; reachesOwner: boolean; time: string }
  /** Snag list. The owner reports, closes or sends back; the builder assigns and marks fixed. */
  | { type: "snagAdd"; role: Role; s: SnagInput; time: string }
  | { type: "snagAssign"; role: Role; id: number; who: string; due: string; time: string }
  | { type: "snagFixed"; role: Role; id: number; fix: string; time: string }
  | { type: "snagClose"; role: Role; id: number; time: string }
  | { type: "snagBack"; role: Role; id: number; why: string; time: string }
  /** Either side uploads documents to the flat; the other side is told. */
  | { type: "upload"; role: Role; files: { n: string; kb: number }[]; time: string }
  /** Either side shares the material list; the other side is told. */
  | { type: "boqShare"; role: Role; items: number; time: string }
  | { type: "reset" };

export type SnagInput = Pick<seed.Snag, "room" | "t" | "sev" | "x" | "y" | "ph">;

/**
 * Who may do what to a snag, and when. The builder can't close a snag: only the owner can, once it's
 * marked fixed. The reducer checks this too, so a hidden button isn't the only guard.
 */
export function snagActions(role: Role, st: seed.SnagState): ("assign" | "fixed" | "close" | "back")[] {
  if (role === "owner") return st === "fixed" ? ["close", "back"] : [];
  return st === "open" ? ["assign"] : st === "fixing" ? ["fixed"] : [];
}

/** The mockup's snag reducer, with the role rule enforced. */
function snag(s: DemoState, a: Extract<Action, { type: `snag${string}` }>): DemoState {
  const owner = seed.PEOPLE.owner;
  if (a.type === "snagAdd") {
    const t = a.s.t.trim();
    if (a.role !== "owner" || !t) return s;
    const id = Math.max(0, ...s.snags.map((x) => x.id)) + 1;
    const x: seed.Snag = { sample: true, ...a.s, t, id, st: "open", at: TODAY, ph: Math.max(1, a.s.ph) };
    return notify(
      { ...s, snags: [x, ...s.snags] },
      "builder",
      `${owner} reported snag ${id}: ${t}.`,
      "snags",
      a.time,
    );
  }
  const x = s.snags.find((z) => z.id === a.id);
  const may = (k: ReturnType<typeof snagActions>[number]) => x && snagActions(a.role, x.st).includes(k);
  const set = (patch: Partial<seed.Snag>, drop: ("fix" | "who" | "due" | "back")[] = []) =>
    s.snags.map((z) => {
      if (z.id !== a.id) return z;
      const n = { ...z, ...patch };
      for (const k of drop) delete n[k];
      return n;
    });
  switch (a.type) {
    case "snagAssign": {
      if (!may("assign")) return s;
      const who = a.who.trim() || "Site team";
      const due = a.due.trim() || "Soon";
      return notify(
        { ...s, snags: set({ st: "fixing", who, due }, ["back"]) },
        "owner",
        `Snag ${a.id} (${x!.t}) is being fixed by ${who}, due ${due}.`,
        "snags",
        a.time,
      );
    }
    case "snagFixed":
      if (!may("fixed")) return s;
      return notify(
        { ...s, snags: set({ st: "fixed", fix: a.fix.trim() || "Fixed." }) },
        "owner",
        `Snag ${a.id} marked fixed: ${x!.t}. Please check it.`,
        "snags",
        a.time,
      );
    case "snagClose":
      if (!may("close")) return s;
      return notify(
        { ...s, snags: set({ st: "closed" }) },
        "builder",
        `${owner} confirmed snag ${a.id} is fixed.`,
        "snags",
        a.time,
      );
    case "snagBack": {
      if (!may("back")) return s;
      const why = a.why.trim();
      // Back to open: the last fix and who had it are cleared, so the builder assigns it again.
      return notify(
        {
          ...s,
          snags: set({ st: "open", ...(why && { back: why }) }, [
            "fix",
            "who",
            "due",
            ...(why ? [] : ["back" as const]),
          ]),
        },
        "builder",
        `${owner} reopened snag ${a.id}${why ? `: ${why}` : "."}`,
        "snags",
        a.time,
      );
    }
  }
}

function notify(s: DemoState, to: Role, t: string, link: View, time: string): DemoState {
  const n: seed.Notification = { sample: true, to, t, at: "Just now", link, un: true };
  const wa = s.channels[to].wa
    ? [{ sample: true as const, to, t, at: time, link, fresh: true }, ...s.whatsapp]
    : s.whatsapp;
  return { ...s, notifications: [n, ...s.notifications], whatsapp: wa };
}

export function reduce(s: DemoState, a: Action): DemoState {
  switch (a.type) {
    case "loaded":
      return {
        ...s,
        ...a.from.view,
        records: a.from.records,
        notes: { role: a.from.role, list: a.from.notes },
      };
    case "notify":
      return notify(s, a.to, a.t, a.link, a.time);
    case "letter": {
      const nx = nextInstalment(s);
      if (!nx || s.letters.includes(nx.n)) return s;
      return notify(
        { ...s, letters: [...s.letters, nx.n] },
        "owner",
        `Demand letter for ${nx.n.toLowerCase()} sent to ${seed.LOAN.bank}. Disbursement usually takes 5 to 7 working days.`,
        "loan",
        a.time,
      );
    }
    case "studioPick":
      return { ...s, studio: { ...s.studio, draft: pick(s.studio.draft, a.k, a.name) } };
    case "studioReset":
      return { ...s, studio: { ...s.studio, draft: versionOf(s, s.studio.from).cfg } };
    case "studioSend": {
      const n = s.studio.versions.length + 1;
      const owner = a.role === "owner";
      const v: Version = {
        sample: true,
        n,
        by: owner ? seed.PEOPLE.owner : seed.PEOPLE.engineer,
        role: a.role,
        at: `Today, ${a.time}`,
        note: a.note.trim() || "Updated choices.",
        cfg: s.studio.draft,
        st: "sent",
      };
      return notify(
        { ...s, studio: { ...s.studio, versions: [...s.studio.versions, v], from: n } },
        owner ? "builder" : "owner",
        `${firstName(v.by)} sent version ${n} of the design: ${v.note}`,
        "studio",
        a.time,
      );
    }
    case "studioAccept": {
      const last = incomingVersion(s, a.role);
      if (!last) return s;
      const versions = s.studio.versions.map((v) =>
        v.n === last.n
          ? { ...v, st: "agreed" as const }
          : v.st === "sent"
            ? { ...v, st: "saved" as const }
            : v,
      );
      const next = {
        ...s,
        studio: { versions, from: last.n, draft: last.cfg },
      };
      const by = a.role === "owner" ? seed.PEOPLE.owner : firstName(seed.PEOPLE.engineer);
      return last.role === "architect"
        ? next
        : notify(next, last.role, `${by} accepted version ${last.n}.`, "studio", a.time);
    }
    case "notice":
      return a.reachesOwner && a.text.trim()
        ? notify(s, "owner", `Notice from ${seed.DEVELOPER}: ${a.text.trim()}`, "messages", a.time)
        : s;
    case "snagAdd":
    case "snagAssign":
    case "snagFixed":
    case "snagClose":
    case "snagBack":
      return snag(s, a);
    case "upload": {
      if (!a.files.length) return s;
      const ups = a.files.map((f) => ({ sample: true as const, n: f.n, kb: f.kb, at: TODAY, by: a.role }));
      const who = a.role === "owner" ? seed.PEOPLE.owner : firstName(seed.PEOPLE.engineer);
      const n = a.files.length;
      return notify(
        { ...s, uploads: [...s.uploads, ...ups] },
        a.role === "owner" ? "builder" : "owner",
        `${who} added ${n} document${n > 1 ? "s" : ""} to flat 1204.`,
        "docs",
        a.time,
      );
    }
    case "boqShare":
      return notify(
        s,
        a.role === "owner" ? "builder" : "owner",
        `Material list for flat 1204 shared: ${a.items} items.`,
        "boq",
        a.time,
      );
    case "read":
      return {
        ...s,
        notifications: s.notifications.map((n, i) => (i === a.index ? { ...n, un: false } : n)),
      };
    case "readAll":
      return { ...s, notifications: s.notifications.map((n) => (n.to === a.role ? { ...n, un: false } : n)) };
    case "channel":
      return { ...s, channels: { ...s.channels, [a.role]: { ...s.channels[a.role], [a.ch]: a.on } } };
    case "reset":
      return initialState();
  }
}

/* ---------- selectors (the mockup's openD, openPay, paidAmt, saving, navCount) ---------- */

export const openDecisions = (s: DemoState) => s.decisions.filter((d) => d.st === "open" && d.kind !== "pay");
export const openDemands = (s: DemoState) => s.decisions.filter((d) => d.st === "open" && d.kind === "pay");
export const paidAmount = (s: DemoState) =>
  s.payments.filter((p) => p.s === "paid").reduce((t, p) => t + p.amt, 0);
/** What deciding the open items now saves against deciding after their dates. */
export const saving = (s: DemoState) =>
  openDecisions(s).reduce((t, d) => t + Math.max(0, d.later - d.now), 0);

const notesOf = (s: DemoState, role: Role) => (s.notes.role === role ? s.notes.list : []);
export const notificationsFor = (s: DemoState, role: Role) => [
  ...notesOf(s, role).map((n) => ({ ...n, to: role, index: null })),
  ...s.notifications.map((n, index) => ({ ...n, id: `local-${index}`, index })).filter((n) => n.to === role),
];
/** WhatsApp messages for a role, newest first: the server's notifications, then this tab's. */
export const whatsappFor = (s: DemoState, role: Role) => [
  ...(s.channels[role].wa
    ? notesOf(s, role).map((n) => ({ t: n.t, link: n.link, at: n.at, fresh: true }))
    : []),
  ...s.whatsapp.filter((w) => w.to === role),
];
export const unread = (s: DemoState, role: Role) => notificationsFor(s, role).filter((n) => n.un).length;

/** The number badge on a menu item, or 0 for none. */
export function navCount(s: DemoState, role: Role, view: View): number {
  switch (view) {
    case "decisions":
      return openDecisions(s).length + openDemands(s).length;
    case "snags":
      // Owner: fixed snags waiting for their check. Builder: snags still to fix.
      return s.snags.filter((x) =>
        role === "owner" ? x.st === "fixed" : x.st === "open" || x.st === "fixing",
      ).length;
    case "messages":
      return whatsappFor(s, role).filter((w) => w.fresh).length;
    default:
      return 0;
  }
}

/** Who may approve, decline or release: only the owner, and only while it's open. */
export const canDecide = (role: Role, d: seed.Decision) => role === "owner" && d.st === "open";

/** A demand is never released without proof: it must carry at least one site photo. */
export const hasProof = (d: seed.Decision) => Number.parseInt(d.proof ?? "", 10) >= 1;

/** The instalment due next: raised as a demand, or the next stage to finish. */
export const nextInstalment = (s: DemoState) => s.payments.find((p) => p.s === "next" || p.s === "req");

/** Changes the owner approved (not payments): the sum of their costs now. */
export const approvedChanges = (s: DemoState) =>
  s.decisions.filter((d) => d.st === "yes" && d.kind !== "pay").reduce((t, d) => t + d.now, 0);

/**
 * Each instalment split between the owner's own money and the loan (mockup V.loan): own money pays
 * the first instalments until it runs out, then the bank pays the rest.
 */
export function loanShares(s: DemoState, sanction = seed.LOAN.sanction) {
  const own = seed.TOTAL - sanction;
  let before = 0;
  return s.payments.map((p) => {
    const fromOwn = Math.max(0, Math.min(p.amt, own - before));
    before += p.amt;
    return { ...p, fromOwn, fromBank: p.amt - fromOwn };
  });
}

/** What the bank has paid so far: its share of the paid instalments. */
export const bankPaid = (s: DemoState) =>
  loanShares(s)
    .filter((p) => p.s === "paid")
    .reduce((t, p) => t + p.fromBank, 0);

/** A receipt in Documents for each paid instalment (mockup docList). */
export const receipts = (s: DemoState) =>
  s.payments
    .filter((p) => p.s === "paid")
    .map((p) => ({
      n: `Receipt: ${p.n}`,
      cat: "Receipts",
      meta: `${lakh(p.amt)}, paid ${p.d}`,
      st: "ok" as const,
    }));

/* ---------- design studio ---------- */

const firstName = (by: string) => by.split(",")[0]!;
export const versionOf = (s: DemoState, n: number) => s.studio.versions.find((v) => v.n === n)!;
/** The latest version, if the other side sent it and it's waiting for `role`. */
export function incomingVersion(s: DemoState, role: Role) {
  const last = s.studio.versions.at(-1)!;
  return last.role !== role && last.role !== "architect" && last.st === "sent" ? last : null;
}
/** Site work in a version that isn't a decision yet: [title, cost now, cost later]. */
export const siteWorkFrom = (s: DemoState, v: Version) =>
  checks(v.cfg)
    .map(([t, now, later]) => [t.replace(/\.$/, ""), now, later] as const)
    .filter(([t]) => !s.decisions.some((d) => d.title === t));

/* ---------- site engineer ---------- */

export type RaiseInput = {
  title: string;
  why: string;
  /** Paise; NaN when the field is empty or not a number. */
  now: number;
  later: number;
  by: string;
  room: FlatRoomKey;
};
export type RaiseProblem = "title" | "why" | "now" | "later" | "by" | "past";
/** What's wrong with a decision before it can go to the owner: a reason, both costs, and a lock date still ahead. */
export function raiseProblems(d: RaiseInput): RaiseProblem[] {
  const out: RaiseProblem[] = [];
  if (!d.title.trim()) out.push("title");
  if (!d.why.trim()) out.push("why");
  if (!Number.isFinite(d.now) || d.now < 0) out.push("now");
  if (!Number.isFinite(d.later) || d.later < 0) out.push("later");
  const t = lockDate(d.by);
  if (t === null) out.push("by");
  else if (t <= TODAY_T) out.push("past");
  return out;
}

export type DocRow = { n: string; cat: string; meta: string; st: seed.DocState };

/**
 * Documents for the flat (the mockup's docList): the papers, uploads, receipts for every paid
 * instalment, every design version and every signed record, so nothing has to be filed by hand.
 */
export function docList(s: DemoState, role: Role): DocRow[] {
  const by = (r: Role) =>
    r === role
      ? "Uploaded by you"
      : `Uploaded by ${r === "owner" ? seed.PEOPLE.owner : firstName(seed.PEOPLE.engineer)}`;
  return [
    ...seed.DOCS.map(({ n, cat, meta, st }) => ({ n, cat, meta, st })),
    ...s.uploads.map((u) => ({ n: u.n, cat: by(u.by), meta: `${u.at}, ${u.kb} KB`, st: "ok" as const })),
    ...receipts(s),
    ...s.studio.versions.map((v) => ({
      n: `Design version ${v.n}`,
      cat: "Design",
      meta: `${v.by}, ${v.at}`,
      st: v.st === "agreed" ? ("signed" as const) : ("ok" as const),
    })),
    ...s.records.map((r) => ({ n: r.what, cat: "Signed records", meta: r.at, st: "signed" as const })),
  ];
}

/** Search across name, group and detail, as the mockup does. */
export const searchDocs = (docs: DocRow[], q: string) => {
  const k = q.trim().toLowerCase();
  return k ? docs.filter((d) => (d.n + d.cat + d.meta).toLowerCase().includes(k)) : docs;
};
