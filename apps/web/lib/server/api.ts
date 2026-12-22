import { demoMode } from "@/config/app";
import { DEMO_CODE } from "@/lib/demo/seed";
import { getDb, type Db } from "./db";
import { DEMO_METHOD, RuleError, type Actor, type ServerRole } from "./rules";
import { canSee } from "./scope";
import { actorOf, isWorker } from "./session";

const ALL: ServerRole[] = ["owner", "engineer", "architect", "admin"];
const SITE: ServerRole[] = ["engineer", "architect"];

/**
 * Who may call what (section 2). "open" routes work without signing in; "worker" ones need the render
 * worker's own secret, which no person has. A route file that isn't listed
 * here, or lists a role the tests don't expect, fails tests/server/api.test.ts.
 */
export const ACCESS = {
  "GET /api/me": "open",
  "POST /api/demo/session": "open",
  "DELETE /api/session": "open",
  "GET /api/flats": ALL,
  "GET /api/flats/[id]": ALL,
  "GET /api/flats/[id]/records": ALL,
  "GET /api/flats/[id]/verify": ALL,
  "POST /api/flats/[id]/decisions": SITE,
  "POST /api/flats/[id]/demands": SITE,
  "POST /api/flats/[id]/photos": SITE,
  "POST /api/flats/[id]/spec-requests": ["owner"],
  "POST /api/flats/[id]/site-work": ["owner", "engineer"],
  "GET /api/photos/[id]": "open",
  "POST /api/updates": ["engineer"],
  "POST /api/decisions/[id]/answer": ["owner"],
  "POST /api/decisions/[id]/undo": ["owner"],
  "POST /api/decisions/[id]/question": ["owner"],
  "POST /api/specs/[id]": ["owner"],
  "GET /api/notifications": ALL,
  "POST /api/notifications/read": ALL,
  "GET /api/layouts": ["admin"],
  "POST /api/layouts": ["admin"],
  "GET /api/layouts/[id]": ["admin"],
  "POST /api/layouts/[id]": ["admin"],
  "POST /api/layouts/[id]/renders": ["admin"],
  "POST /api/render-jobs/[id]/retry": ["admin"],
  "GET /api/renders/[id]": "open",
  "POST /api/worker/claim": "worker",
  "POST /api/worker/jobs/[id]/result": "worker",
  "POST /api/worker/jobs/[id]/failure": "worker",
} satisfies Record<string, "open" | "worker" | ServerRole[]>;
export type RouteKey = keyof typeof ACCESS;

const STATUS: Record<RuleError["rule"], number> = {
  missing: 404,
  role: 403,
  "LH-01": 403,
  input: 400,
  code: 400,
  state: 409,
  "LH-02": 422,
  "LH-03": 422,
  "LH-04": 422,
  "LH-05": 422,
  "LH-06": 403,
};

const problem = (status: number, rule: string, message: string) =>
  Response.json({ rule, message }, { status, headers: { "cache-control": "no-store" } });

type Kinds = { string: string; number: number; boolean: boolean; strings: string[] };
const is: { [K in keyof Kinds]: (v: unknown) => boolean } = {
  string: (v) => typeof v === "string" && v.length <= 2000,
  number: (v) => typeof v === "number" && Number.isFinite(v),
  boolean: (v) => typeof v === "boolean",
  strings: (v) =>
    Array.isArray(v) && v.length <= 50 && v.every((x) => typeof x === "string" && x.length <= 200),
};

/** Pick the named fields out of a request body. A field of the wrong kind is a 400; a missing one is left out. */
export function fields<S extends Record<string, keyof Kinds>>(body: unknown, shape: S) {
  const from = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, kind] of Object.entries(shape)) {
    const v = from[k];
    if (v === undefined || v === null) continue;
    if (!is[kind](v)) throw new RuleError("input", `"${k}" isn't valid.`);
    out[k] = v;
  }
  return out as { [K in keyof S]?: Kinds[S[K]] };
}

/** The one-time code behind a signature. Demo only: real codes by SMS and WhatsApp are Phase 8. */
export function signingMethod(code: string | undefined): string {
  if (!demoMode()) throw new RuleError("state", "Signing codes aren't available yet.");
  if (code !== DEMO_CODE) throw new RuleError("code", "That code isn't right.");
  return DEMO_METHOD;
}

/** Next passes no params at all to a route without a [segment], whatever its types say. */
type Ctx = { params: Promise<Record<string, string>> };
type Call<A> = { db: Db; actor: A; body: unknown; id: string; req: Request };

/** Routes whose body is a file, not JSON. */
const RAW = /\/(photos|result)$/;

/** The file in a request's body. Counted while reading, so a wrong or missing length can't fill the memory. */
export async function fileFrom(req: Request, max: number, tooLarge: string): Promise<Buffer> {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new RuleError("input", tooLarge);
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of (req.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > max) throw new RuleError("input", tooLarge);
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** Wrap a handler with the checks every route needs. What it returns is sent as JSON. */
export function route<K extends RouteKey>(
  key: K,
  handle: (c: Call<(typeof ACCESS)[K] extends "open" | "worker" ? Actor | null : Actor>) => Promise<unknown>,
) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      if (req.method !== "GET") {
        // The cookie is SameSite=Lax; this also stops writes started from another site's page.
        const origin = req.headers.get("origin");
        const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
        if (origin && URL.parse(origin)?.host !== host) return problem(403, "role", "Wrong origin.");
      }
      const who = ACCESS[key] as "open" | "worker" | ServerRole[];
      if (who === "worker" && !isWorker(req)) return problem(401, "role", "Not the render worker.");
      const db = await getDb();
      const actor = await actorOf(db, req);
      if (Array.isArray(who)) {
        if (!actor) return problem(401, "role", "Sign in first.");
        if (!who.includes(actor.role)) return problem(403, "role", "Your role can't do this.");
      }
      let body: unknown;
      if (req.method === "POST" && !RAW.test(key)) {
        const text = await req.text();
        if (text.length > 100_000) return problem(413, "input", "Too long.");
        try {
          body = text ? JSON.parse(text) : {};
        } catch {
          return problem(400, "input", "That isn't valid JSON.");
        }
      }
      const id = ((await ctx.params) as { id?: string } | undefined)?.id ?? "";
      const out = await handle({ db, actor: actor as never, body, id, req });
      if (out instanceof Response) return out;
      return Response.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
    } catch (e) {
      if (e instanceof RuleError) return problem(STATUS[e.rule], e.rule, e.message);
      // Postgres class 22: a value the column can't hold (too large, a NUL character).
      if (/^22/.test(String((e as { code?: unknown } | null)?.code)))
        return problem(400, "input", "One of the values isn't valid.");
      console.error(`${key} failed`, e);
      return problem(500, "error", "Something went wrong.");
    }
  };
}

/** 404 unless this person may see the flat. */
export async function visible(db: Db, actor: Actor, flatId: string) {
  if (!(await canSee(db, actor, flatId))) throw new RuleError("missing", "No such flat.");
  return flatId;
}
