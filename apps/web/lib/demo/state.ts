/**
 * Demo state and what can happen to it. Pure: the React store (store.tsx) wraps this, and Phase 3
 * replaces both with real data and server-side rules. Each screen ticket adds its own actions.
 */
import type { Role, View } from "@/lib/nav";
import * as seed from "./seed";
import { TODAY, YEAR } from "./timeline";

export type DemoState = {
  decisions: seed.Decision[];
  payments: seed.Payment[];
  updates: seed.Update[];
  notifications: seed.Notification[];
  whatsapp: (seed.WhatsApp & { fresh?: boolean })[];
  records: seed.SignedRecord[];
  snags: seed.Snag[];
  channels: seed.Channels;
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
    channels: seed.CHANNELS,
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
  /** Owner asks a question on an open decision. */
  | { type: "ask"; id: string; q: string; time: string }
  | { type: "reset" };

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

/** The first record without a chain link. Records are sealed in order, so the one before it has one. */
export const nextToSeal = (s: DemoState) => {
  const index = s.records.findIndex((r) => !r.hash);
  return index < 0 ? null : index;
};
