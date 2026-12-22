import { randomUUID } from "node:crypto";
import { layoutProblems, type Layout } from "@/lib/plans/layout";
import type { Db } from "./db";
import { BadImage, cleanImage } from "./image";
import { RuleError, type Actor } from "./rules";
import { signature, signatureOk } from "./session";
import type { Storage } from "./storage";

/** Layouts and their images: what to render, who is rendering it, and what came back (section 5). */

const LINK_MS = 10 * 60_000;
/** Long enough for the slowest render on a small machine; after it, the job goes to another worker. */
const LEASE_MIN = 45;
const TRIES = 3;
export const MAX_RENDER = 15 * 1024 * 1024;
/** Site views show the work of this stage until weekly site renders exist (Phase 5). */
const STAGE = "electrical";

type Kind = "cutaway" | "still" | "pano";
export type JobView = {
  id: string;
  kind: Kind;
  room: string | null;
  state: "finished" | "site";
  status: "queued" | "running" | "done" | "failed";
  tries: number;
  error: string | null;
};
export type RenderView = Pick<JobView, "id" | "kind" | "room" | "state"> & {
  url: string;
  meta: { pins?: Record<string, [number, number]>; width?: number; height?: number };
};

/** Every image a layout needs. The cutaways come first: they are what people see first. */
function views(plan: Layout) {
  const out: { kind: Kind; room: string | null; state: "finished" | "site" }[] = [
    { kind: "cutaway", room: null, state: "finished" },
    { kind: "cutaway", room: null, state: "site" },
  ];
  for (const room of Object.keys(plan.stills)) out.push({ kind: "still", room, state: "finished" });
  for (const state of ["finished", "site"] as const)
    for (const room of Object.keys(plan.panos)) out.push({ kind: "pano", room, state });
  return out;
}

/** The layout, if it belongs to this admin's developer. Locked until the transaction ends. */
async function ownLayout(t: Db, actor: Actor, id: string) {
  if (actor.role !== "admin") throw new RuleError("role", "Only the developer's admin manages layouts.");
  const [l] = await t.query<{ id: string; name: string; version: number; plan_json: Layout }>(
    `select id, name, version, plan_json from layout
     where id = $1 and developer_id = (select developer_id from app_user where id = $2) for update`,
    [id, actor.id],
  );
  if (!l) throw new RuleError("missing", "No such layout.");
  return l;
}

async function queue(t: Db, layoutId: string, version: number, plan: Layout) {
  await t.query(
    "update render_job set status = 'dropped', token = null, finished_at = now() where layout_id = $1 and status in ('queued', 'running', 'failed')",
    [layoutId],
  );
  for (const v of views(plan))
    await t.query(
      "insert into render_job (layout_id, version, kind, room, state, stage) values ($1, $2, $3, $4, $5, $6)",
      [layoutId, version, v.kind, v.room, v.state, v.state === "site" ? STAGE : null],
    );
}

/** Save a new layout, or a new plan for `id`, and queue its images. Images of the old plan stop being shown. */
export const saveLayout = (db: Db, actor: Actor, d: { id?: string; name?: string; plan: unknown }) =>
  db.tx(async (t) => {
    if (actor.role !== "admin") throw new RuleError("role", "Only the developer's admin manages layouts.");
    const wrong = layoutProblems(d.plan);
    if (wrong.length) throw new RuleError("input", wrong.slice(0, 5).join(" "));
    const plan = d.plan as Layout;
    // ::text::jsonb below: a Postgres driver would otherwise wrap the text in quotes again.
    const json = JSON.stringify(plan);
    if (d.id) {
      const l = await ownLayout(t, actor, d.id);
      await t.query("update layout set plan_json = $2::text::jsonb, version = version + 1 where id = $1", [
        l.id,
        json,
      ]);
      await queue(t, l.id, l.version + 1, plan);
      return { id: l.id };
    }
    const name = d.name?.trim();
    if (!name || name.length > 80) throw new RuleError("input", "Give the layout a name.");
    const [row] = await t.query<{ id: string }>(
      "insert into layout (name, plan_json, developer_id) select $1, $2::text::jsonb, developer_id from app_user where id = $3 returning id",
      [name, json, actor.id],
    );
    await queue(t, row!.id, 1, plan);
    return { id: row!.id };
  });

/** Queue every image of a layout again, for example after the renderer has improved. */
export const renderAgain = (db: Db, actor: Actor, layoutId: string) =>
  db.tx(async (t) => {
    const l = await ownLayout(t, actor, layoutId);
    await queue(t, l.id, l.version, l.plan_json);
  });

export const retryJob = (db: Db, actor: Actor, jobId: string) =>
  db.tx(async (t) => {
    const [j] = await t.query<{ layout_id: string }>("select layout_id from render_job where id = $1", [
      jobId,
    ]);
    if (!j) throw new RuleError("missing", "No such render.");
    await ownLayout(t, actor, j.layout_id);
    const done = await t.query(
      "update render_job set status = 'queued', tries = 0, error = null, finished_at = null where id = $1 and status = 'failed' returning id",
      [jobId],
    );
    if (!done.length) throw new RuleError("state", "This render hasn't failed.");
  });

// ---------------------------------------------------------------- the worker's side

/** Hand out the next job. Two workers asking at once get different jobs; a job whose worker died comes back. */
export async function claimJob(db: Db) {
  await db.query(
    `update render_job set status = 'failed', token = null, finished_at = now(),
            error = coalesce(error, 'The worker stopped before it finished.')
     where status = 'running' and lease_until < now() and tries >= $1`,
    [TRIES],
  );
  const [j] = await db.query<
    Pick<JobView, "id" | "kind" | "room" | "state"> & {
      stage: string | null;
      token: string;
      layout_id: string;
    }
  >(
    `update render_job set status = 'running', tries = tries + 1, token = $1,
            lease_until = now() + make_interval(mins => $2)
     where id = (select id from render_job
                 where status = 'queued' or (status = 'running' and lease_until < now())
                 order by ord for update skip locked limit 1)
     returning id, kind, room, state, stage, token, layout_id`,
    [randomUUID(), LEASE_MIN],
  );
  if (!j) return null;
  const [l] = await db.query<{ plan_json: Layout }>("select plan_json from layout where id = $1", [
    j.layout_id,
  ]);
  const { id, kind, room, state, stage, token } = j;
  return { id, kind, room, state, stage, token, plan: l!.plan_json };
}

type Held = {
  layout_id: string;
  version: number;
  kind: Kind;
  room: string | null;
  state: string;
  stage: string | null;
  tries: number;
};
/** The job, if this worker still has it. */
async function held(t: Db, id: string, token: string) {
  const [j] = await t.query<Held>(
    "select layout_id, version, kind, room, state, stage, tries from render_job where id = $1 and token = $2 and status = 'running' for update",
    [id, token],
  );
  if (!j) throw new RuleError("state", "This job is no longer yours.");
  return j;
}

/** What a worker may say about an image: its size and, for a cutaway, a pin for every room. */
function readMeta(raw: unknown, kind: Kind, rooms: string[]) {
  const bad = () => new RuleError("input", "The image's details aren't valid.");
  if (!raw || typeof raw !== "object") throw bad();
  const { width, height, pins } = raw as Record<string, unknown>;
  const size = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 8192;
  if (!size(width) || !size(height)) throw bad();
  if (kind !== "cutaway") return { width, height };
  if (!pins || typeof pins !== "object") throw bad();
  const out: Record<string, [number, number]> = {};
  for (const k of rooms) {
    const p = (pins as Record<string, unknown>)[k];
    if (!Array.isArray(p) || p.length !== 2 || !p.every(onImage)) throw bad();
    out[k] = p as [number, number];
  }
  return { width, height, pins: out };
}
/** A position on an image, as a share of its width or height. */
export const onImage = (n: unknown) => typeof n === "number" && n >= 0 && n <= 1;

export async function finishJob(
  db: Db,
  storage: Storage,
  id: string,
  token: string,
  meta: unknown,
  raw: Buffer,
) {
  if (raw.length > MAX_RENDER) throw new RuleError("input", "That image is too large.");
  await db.tx((t) => held(t, id, token));
  let clean;
  try {
    clean = cleanImage(raw);
  } catch (e) {
    if (e instanceof BadImage) throw new RuleError("input", "That isn't an image.");
    throw e;
  }
  const key = randomUUID();
  await storage.put(key, clean.bytes);
  await db.tx(async (t) => {
    const j = await held(t, id, token);
    const [l] = await t.query<{ plan_json: Layout; sample: boolean }>(
      "select plan_json, sample from layout where id = $1",
      [j.layout_id],
    );
    const details = readMeta(meta, j.kind, Object.keys(l!.plan_json.rooms));
    await t.query(
      `insert into render (layout_id, version, kind, room, state, stage, storage_key, mime, meta, sample)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::text::jsonb, $10)`,
      [
        j.layout_id,
        j.version,
        j.kind,
        j.room,
        j.state,
        j.stage,
        key,
        clean.mime,
        JSON.stringify(details),
        l!.sample,
      ],
    );
    await t.query(
      "update render_job set status = 'done', token = null, error = null, finished_at = now() where id = $1",
      [id],
    );
  });
}

/** The worker couldn't do it: back in the queue, or after the third try stopped with the reason kept. */
export const failJob = (db: Db, id: string, token: string, error: string) =>
  db.tx(async (t) => {
    const j = await held(t, id, token);
    const last = j.tries >= TRIES;
    await t.query(
      "update render_job set status = $2, token = null, error = $3, finished_at = case when $4 then now() end where id = $1",
      [id, last ? "failed" : "queued", error.replaceAll("\0", "").slice(-1000) || "No reason given.", last],
    );
  });

// ---------------------------------------------------------------- reading

export function renderLink(id: string, now = Date.now()) {
  const until = now + LINK_MS;
  return `/api/renders/${id}?until=${until}&sig=${signature("render", `${id}.${until}`)}`;
}

/** LH-06: renders are private too. */
export async function openRender(db: Db, storage: Storage, id: string, url: URL, now = Date.now()) {
  const until = url.searchParams.get("until") ?? "";
  if (!signatureOk("render", `${id}.${until}`, url.searchParams.get("sig") ?? "") || !(Number(until) > now))
    throw new RuleError("LH-06", "This link has expired.");
  const [r] = await db.query<{ storage_key: string; mime: string }>(
    "select storage_key, mime from render where id = $1",
    [id],
  );
  const bytes = r && (await storage.get(r.storage_key));
  if (!bytes) throw new RuleError("missing", "No such render.");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": r.mime,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
      "cache-control": "private, max-age=600",
    },
  });
}

/** The newest image of each view, for the layout's current plan only. */
export async function rendersOf(db: Db, layoutId: string): Promise<RenderView[]> {
  const rows = await db.query<Omit<RenderView, "url">>(
    `select distinct on (r.kind, r.room, r.state) r.id, r.kind, r.room, r.state, r.meta
     from render r join layout l on l.id = r.layout_id and l.version = r.version
     where r.layout_id = $1 and r.flat_id is null order by r.kind, r.room, r.state, r.created_at desc`,
    [layoutId],
  );
  return rows.map((r) => ({ ...r, url: renderLink(r.id) }));
}

export const layoutsOf = (db: Db, actor: Actor) =>
  db.query<{ id: string; name: string; sample: boolean; done: number; waiting: number; failed: number }>(
    `select l.id, l.name, l.sample,
            count(*) filter (where j.status = 'done') done,
            count(*) filter (where j.status in ('queued', 'running')) waiting,
            count(*) filter (where j.status = 'failed') failed
     from layout l left join render_job j on j.layout_id = l.id and j.version = l.version
     where l.developer_id = (select developer_id from app_user where id = $1)
     group by l.id order by l.name desc`,
    [actor.id],
  );

export const layoutView = (db: Db, actor: Actor, id: string) =>
  db.tx(async (t) => {
    const l = await ownLayout(t, actor, id);
    const jobs = await t.query<JobView>(
      `select id, kind, room, state, status, tries, error from render_job
       where layout_id = $1 and version = $2 and status <> 'dropped' order by ord`,
      [id, l.version],
    );
    return { id: l.id, name: l.name, plan: l.plan_json, jobs, renders: await rendersOf(t, id) };
  });
