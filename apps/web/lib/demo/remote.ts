import type { FlatView } from "@/lib/server/view";
import type { Cfg } from "@/lib/studio/catalogue";
import type { FlatRoomKey } from "@/lib/plans/flat";
import type { Role, View } from "@/lib/nav";
import type { SignedRecord } from "./seed";
import { lockDate } from "./timeline";

/** The browser's side of the API: signing in to the demo, reading the flat, and every change to it. */

export type Refusal = { rule: string; message: string };
class Refused extends Error {
  constructor(readonly why: Refusal) {
    super(why.message);
  }
}

export type Note = { id: string; t: string; link: View; un: boolean; at: string };
export type Loaded = {
  role: Role;
  flat: Pick<FlatView, "id" | "towerId" | "floor" | "stages">;
  view: Pick<FlatView, "decisions" | "payments" | "updates">;
  records: SignedRecord[];
  notes: Note[];
};

/** Where an update goes: the flat, its floor, or its whole tower. */
export type Reach = "flat" | "floor" | "common";
export type Command =
  | { type: "decide"; id: string; ok: boolean; code: string }
  | { type: "ask"; id: string; q: string }
  | { type: "raise"; title: string; why: string; now: number; later: number; by: string; room: FlatRoomKey }
  | { type: "demand"; files: File[]; complete: boolean }
  | { type: "post"; stage: string; pct: number; text: string; files: File[]; to: Reach; onSite?: boolean }
  | { type: "change"; room: FlatRoomKey }
  | { type: "siteWork"; version: number; cfg: Cfg }
  | { type: "read"; ids?: string[] };

async function call<T>(path: string, body?: object | File): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      ...(body && {
        method: "POST",
        body: body instanceof File ? body : JSON.stringify(body),
        headers: { "content-type": body instanceof File ? "application/octet-stream" : "application/json" },
      }),
    });
  } catch {
    throw new Refused({ rule: "offline", message: "" });
  }
  const out = (await res.json().catch(() => null)) as (T & Partial<Refusal>) | null;
  if (!res.ok || !out) throw new Refused({ rule: out?.rule ?? "error", message: out?.message ?? "" });
  return out;
}

/**
 * A demo copy's seeded ids start with its code. The screens use them without it, so they are the same
 * before and after the flat has loaded, and nothing on screen is rebuilt when it does.
 */
const codeOf = (flatId: string) => flatId.replace(/B-1204$/, "");
const full = (id: string, flat: Loaded["flat"]) => (/^d\w$/.test(id) ? codeOf(flat.id) + id : id);

const SERVER_ROLE = { owner: "owner", builder: "engineer" } as const;
const minutes = (iso: string) => (Date.now() - Date.parse(iso)) / 60_000;

/** Sign in as this role (in the same demo copy, if there is one) unless that's who is signed in already. */
export async function signIn(role: Role) {
  const { me } = await call<{ me: { role: string } | null }>("me");
  if (me?.role !== SERVER_ROLE[role]) await call("demo/session", { role: SERVER_ROLE[role] });
}

export async function load(role: Role): Promise<Loaded> {
  const { flats } = await call<{ flats: { id: string; number: string }[] }>("flats");
  const id = flats.find((f) => f.number === "1204")?.id ?? "none";
  const [v, r, n] = await Promise.all([
    call<FlatView>(`flats/${id}`),
    call<{ records: SignedRecord[] }>(`flats/${id}/records`),
    call<{ notifications: { id: string; text: string; link: string; unread: boolean; at: string }[] }>(
      "notifications",
    ),
  ]);
  return {
    role,
    flat: { id: v.id, towerId: v.towerId, floor: v.floor, stages: v.stages },
    view: {
      decisions: v.decisions.map((d) => ({ ...d, id: d.id.replace(codeOf(v.id), "") })),
      payments: v.payments,
      updates: v.updates,
    },
    records: r.records,
    notes: n.notifications.map((x) => ({
      id: x.id,
      t: x.text,
      link: x.link as View,
      un: x.unread,
      at:
        minutes(x.at) < 5
          ? "Just now"
          : new Date(x.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }),
    })),
  };
}

const upload = (flat: string, files: File[]) =>
  Promise.all(files.map(async (f) => (await call<{ id: string }>(`flats/${flat}/photos`, f)).id));

export async function run(c: Command, flat: Loaded["flat"]): Promise<void> {
  const at = `flats/${flat.id}`;
  switch (c.type) {
    case "decide":
      return call(`decisions/${full(c.id, flat)}/answer`, { ok: c.ok, code: c.code });
    case "ask":
      return call(`decisions/${full(c.id, flat)}/question`, { question: c.q });
    case "raise": {
      const t = lockDate(c.by);
      // "Before plaster, 11 Jan" also names the stage it locks at.
      const word = /^\s*before (\w+)/i.exec(c.by)?.[1]?.toLowerCase();
      return call(`${at}/decisions`, {
        room: c.room,
        title: c.title,
        reason: c.why,
        nowPaise: c.now,
        laterPaise: c.later,
        lockDate: t === null ? null : new Date(t).toISOString().slice(0, 10),
        lockStageId: (word && flat.stages.find((s) => s.name.toLowerCase().startsWith(word))?.id) || null,
      });
    }
    case "demand":
      return call(`${at}/demands`, { photoIds: await upload(flat.id, c.files), stageComplete: c.complete });
    case "post":
      return call("updates", {
        ...(c.to === "flat" ? { flatId: flat.id } : { towerId: flat.towerId }),
        ...(c.to === "floor" && { floor: flat.floor }),
        stageId: flat.stages.find((s) => s.name === c.stage)?.id,
        pct: c.pct,
        text: c.text,
        photoIds: await upload(flat.id, c.files),
        onSite: c.onSite,
      });
    case "change":
      return call(`${at}/spec-requests`, { room: c.room });
    case "siteWork":
      return call(`${at}/site-work`, { version: c.version, cfg: c.cfg });
    case "read":
      return call("notifications/read", { ids: c.ids });
  }
}

export const refusal = (e: unknown): Refusal => {
  if (e instanceof Refused) return e.why;
  throw e;
};
