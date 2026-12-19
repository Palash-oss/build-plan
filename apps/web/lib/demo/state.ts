/**
 * Demo state and what can happen to it. Pure: the React store (store.tsx) wraps this, and Phase 3
 * replaces both with real data and server-side rules. Each screen ticket adds its own actions.
 */
import type { Role, View } from "@/lib/nav";
import * as seed from "./seed";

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
  | { type: "reset" };

export function reduce(s: DemoState, a: Action): DemoState {
  switch (a.type) {
    case "notify": {
      const n: seed.Notification = { sample: true, to: a.to, t: a.t, at: "Just now", link: a.link, un: true };
      const wa = s.channels[a.to].wa
        ? [{ sample: true as const, to: a.to, t: a.t, at: a.time, link: a.link, fresh: true }, ...s.whatsapp]
        : s.whatsapp;
      return { ...s, notifications: [n, ...s.notifications], whatsapp: wa };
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
