/**
 * Demo state and what can happen to it. Pure: the React store (store.tsx) wraps this, and Phase 3
 * replaces both with real data and server-side rules. Each screen ticket adds its own actions.
 */
import type { Role, View } from "@/lib/nav";
import * as seed from "./seed";
import { lakh } from "@/lib/money";
import { roomName, type FlatRoomKey } from "@/lib/plans/flat";
import { checks, pick, VERSIONS, type CatKey, type Cfg, type Version } from "@/lib/studio/catalogue";
import { dayMonth, lockDate, TODAY, TODAY_T, WEEK, wk, YEAR } from "./timeline";

export type DemoState = {
  decisions: seed.Decision[];
  payments: seed.Payment[];
  updates: seed.Update[];
  notifications: seed.Notification[];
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
    whatsapp: seed.WHATSAPP,
    records: seed.RECORDS,
    snags: seed.SNAGS,
    uploads: [] as seed.Upload[],
    channels: seed.CHANNELS,
    letters: [] as string[],
    studio: { versions: VERSIONS, from: 3, draft: VERSIONS[2]!.cfg },
  });

export type Action =
  /** Tell `to` something in the app, and on WhatsApp if they opted in. `time` is the clock for WhatsApp. */
  | { type: "notify"; to: Role; t: string; link: View; time: string }
  | { type: "read"; index: number }
  | { type: "readAll"; role: Role }
  | { type: "channel"; role: Role; ch: "wa" | "mail"; on: boolean }
  /** Owner signs an approval, decline or payment release (after the code check in the sign step). */
  | { type: "decide"; id: string; ok: boolean; time: string }
  /** Store the chain link for a new record (the store hashes it right after it's added). */
  | { type: "seal"; index: number; prev: string; hash: string }
  /** Developer raises the demand for the next instalment, with this many site photos as proof (at least 1). */
  | { type: "demand"; photos: number; time: string; id: string }
  /** The bank demand letter for the next instalment is sent. */
  | { type: "letter"; time: string }
  /** Owner asks for a change to a room's specification; the builder is asked for the costs. */
  | { type: "change"; room: FlatRoomKey; time: string }
  /** Design studio: change one choice in the draft, or go back to the version it started from. */
  | { type: "studioPick"; k: CatKey; name: string }
  | { type: "studioReset" }
  /** Save the draft as the next version and send it to the other side. */
  | { type: "studioSend"; role: Role; note: string; time: string }
  /** Agree the latest version from the other side; its site work becomes decisions. */
  | { type: "studioAccept"; role: Role; time: string }
  /** Site engineer posts this week's update (This week). */
  | {
      type: "post";
      stage: string;
      pct: number;
      text: string;
      photos: number;
      time: string;
      /** Post from phone: the photos' location check. */
      stamp?: "matched" | "off-site";
    }
  /** Site engineer raises a decision for the owner (Raise a decision). Checked with raiseProblems. */
  | { type: "raise"; d: RaiseInput; id: string; time: string }
  /** Developer sends a notice; the demo owner gets it if their flat is among the recipients. */
  | { type: "notice"; text: string; reachesOwner: boolean; time: string }
  /** Owner asks a question on an open decision. */
  | { type: "ask"; id: string; q: string; time: string }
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

/** The mockup's decide(): the decision, its payment stage, the signed record and the builder's alert. */
function decide(s: DemoState, id: string, ok: boolean, time: string): DemoState {
  const x = s.decisions.find((d) => d.id === id);
  if (!x || x.st !== "open") return s;
  const pay = x.kind === "pay";
  if (pay && ok && !hasProof(x)) return s;
  const decisions = s.decisions.map((d) =>
    d.id === id
      ? {
          ...d,
          st: ok ? ("yes" as const) : ("no" as const),
          at: `${ok ? "Approved" : "Declined"} by you, ${TODAY}`,
        }
      : d,
  );
  let payments = s.payments;
  if (pay) {
    const i = payments.findIndex((p) => p.n === x.stage);
    payments = payments.map((p, j) => {
      if (j === i) return ok ? { ...p, s: "paid" as const, d: TODAY } : { ...p, s: "next" as const };
      if (ok && j === i + 1 && !p.s) return { ...p, s: "next" as const };
      return p;
    });
  }
  const verb = ok ? (pay ? "Released" : "Approved") : "Declined";
  const record: seed.SignedRecord = {
    sample: true,
    what: `${verb}: ${x.title}`,
    amount: pay ? (x.amt ?? 0) : x.now,
    by: seed.PEOPLE.owner,
    method: `OTP to ${seed.DEMO_PHONE}`,
    at: `${TODAY} ${YEAR}, ${time}`,
  };
  const said = ok ? (pay ? "released" : "approved") : "declined";
  return notify(
    { ...s, decisions, payments, records: [...s.records, record] },
    "builder",
    `${seed.PEOPLE.owner} ${said} “${x.title}”. Signed with OTP.`,
    "records",
    time,
  );
}

export function reduce(s: DemoState, a: Action): DemoState {
  switch (a.type) {
    case "notify":
      return notify(s, a.to, a.t, a.link, a.time);
    case "decide":
      return decide(s, a.id, a.ok, a.time);
    case "seal": {
      const r = s.records[a.index];
      // Only the next unsealed record, linked to the last sealed one; anything else is stale.
      if (!r || r.hash || s.records[a.index - 1]?.hash !== (a.index ? a.prev : undefined)) return s;
      return {
        ...s,
        records: s.records.map((x, i) => (i === a.index ? { ...x, prev: a.prev, hash: a.hash } : x)),
      };
    }
    case "demand": {
      const nx = s.payments.find((p) => p.s === "next");
      if (!nx || a.photos < 1) return s;
      const proof = `${a.photos} site photo${a.photos > 1 ? "s" : ""}`;
      const d: seed.Decision = {
        sample: true,
        id: a.id,
        kind: "pay",
        from: seed.DEVELOPER,
        title: `${nx.n} instalment, ${nx.p}%`,
        now: 0,
        later: 0,
        amt: nx.amt,
        proof,
        by: "Due in 14 days",
        st: "open",
        stage: nx.n,
      };
      const next = {
        ...s,
        decisions: [d, ...s.decisions],
        payments: s.payments.map((p) => (p === nx ? { ...p, s: "req" as const } : p)),
      };
      // The mockup's toast says the owner is told; here they are.
      return notify(
        next,
        "owner",
        `${seed.DEVELOPER} raised the ${nx.n.toLowerCase()} instalment, ${lakh(nx.amt)}, with ${proof.toLowerCase()}.`,
        "payments",
        a.time,
      );
    }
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
    case "change":
      return notify(
        s,
        "builder",
        `${seed.PEOPLE.owner} asked for a change to the ${roomName(a.room).toLowerCase()} specification. Reply with the cost now and later.`,
        "site-req",
        a.time,
      );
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
      const added: seed.Decision[] = siteWorkFrom(s, last).map(([title, now, later], i) => ({
        sample: true,
        id: `s${last.n}-${i}`,
        from: `Design studio, version ${last.n}`,
        room: /fridge|Dishwasher/.test(title) ? "kitchen" : "living",
        title,
        why: "Comes from the agreed design. The site team needs this before plaster.",
        now,
        later,
        by: `Before plaster, ${wk(18)}`,
        st: "open",
      }));
      const next = {
        ...s,
        decisions: [...s.decisions, ...added],
        studio: { versions, from: last.n, draft: last.cfg },
      };
      const by = a.role === "owner" ? seed.PEOPLE.owner : firstName(seed.PEOPLE.engineer);
      return last.role === "architect"
        ? next
        : notify(next, last.role, `${by} accepted version ${last.n}.`, "studio", a.time);
    }
    case "post": {
      const u: seed.Update = {
        sample: true,
        w: WEEK,
        t: a.text.trim() || "Work continued on site.",
        st: a.stage,
        pct: Math.max(0, Math.min(100, Math.round(a.pct))),
        ph: a.photos,
        ...(a.stamp === "matched" && { ver: `${TODAY}, ${a.time}, location matched the site` }),
        ...(a.stamp === "off-site" && { unverified: true }),
      };
      const photos = a.photos ? `${a.photos} photo${a.photos > 1 ? "s" : ""}` : "no photos";
      return notify(
        { ...s, updates: [u, ...s.updates] },
        "owner",
        `Week ${WEEK} site update: ${u.st}, ${u.pct}% with ${photos}.`,
        "overview",
        a.time,
      );
    }
    case "raise": {
      if (raiseProblems(a.d).length) return s;
      const d: seed.Decision = {
        sample: true,
        id: a.id,
        from: seed.PEOPLE.engineer,
        room: a.d.room,
        title: a.d.title.trim(),
        why: a.d.why.trim() || undefined,
        now: a.d.now,
        later: a.d.later,
        by: a.d.by.trim(),
        st: "open",
      };
      return notify(
        { ...s, decisions: [d, ...s.decisions] },
        "owner",
        `Decision raised: ${d.title}. Decide by ${dayMonth(lockDate(d.by)!)}.`,
        "decisions",
        a.time,
      );
    }
    case "notice":
      return a.reachesOwner && a.text.trim()
        ? notify(s, "owner", `Notice from ${seed.DEVELOPER}: ${a.text.trim()}`, "messages", a.time)
        : s;
    case "ask": {
      const x = s.decisions.find((d) => d.id === a.id);
      if (!x || !a.q.trim()) return s;
      const next = { ...s, decisions: s.decisions.map((d) => (d.id === a.id ? { ...d, q: a.q.trim() } : d)) };
      return notify(
        next,
        "builder",
        `${seed.PEOPLE.owner} asked a question on “${x.title}”.`,
        "site-week",
        a.time,
      );
    }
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

export const notificationsFor = (s: DemoState, role: Role) =>
  s.notifications.map((n, index) => ({ ...n, index })).filter((n) => n.to === role);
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
      return s.whatsapp.filter((w) => w.to === role && w.fresh).length;
    default:
      return 0;
  }
}

/** Who may approve, decline or release: only the owner, and only while it's open. */
export const canDecide = (role: Role, d: seed.Decision) => role === "owner" && d.st === "open";

/** A demand is never released without proof: it must carry at least one site photo. */
export const hasProof = (d: seed.Decision) => Number.parseInt(d.proof ?? "", 10) >= 1;

/** The first record without a chain link. Records are sealed in order, so the one before it has one. */
export const nextToSeal = (s: DemoState) => {
  const index = s.records.findIndex((r) => !r.hash);
  return index < 0 ? null : index;
};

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
export type RaiseProblem = "title" | "now" | "later" | "by" | "past";
/** What's wrong with a decision before it can go to the owner: both costs, and a lock date still ahead. */
export function raiseProblems(d: RaiseInput): RaiseProblem[] {
  const out: RaiseProblem[] = [];
  if (!d.title.trim()) out.push("title");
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
