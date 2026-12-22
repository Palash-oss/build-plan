import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { demoMode } from "@/config/app";
import type { Db } from "./db";
import { idsOf, seed } from "./db/seed";
import { RuleError, type Actor, type ServerRole } from "./rules";

export const SESSION_COOKIE = "lh-session";
const DAYS = 30;

/**
 * The key that signs sessions and photo links: SESSION_SECRET, or for local use a random one kept in
 * the data folder. There is no built-in default, and a real database always needs SESSION_SECRET.
 */
let local: string | undefined;
function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) {
    if (s.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters.");
    return s;
  }
  if (process.env.DATABASE_URL) throw new Error("Set SESSION_SECRET when DATABASE_URL is set.");
  return (local ??= (() => {
    const file = path.join(process.env.DATA_DIR ?? path.join(process.cwd(), ".data"), "session-secret");
    mkdirSync(path.dirname(file), { recursive: true });
    try {
      writeFileSync(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
    return readFileSync(file, "utf8");
  })());
}

/** Signature over a purpose and a text, so a signature made for one thing never works for another. */
export const signature = (purpose: string, text: string) =>
  createHmac("sha256", secret()).update(`${purpose}\n${text}`).digest("base64url");

export function signatureOk(purpose: string, text: string, given: string) {
  const a = Buffer.from(signature(purpose, text));
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Session token: who, and until when (ms), signed. The role is never in it; it is read fresh each time. */
export function makeToken(userId: string, now = Date.now()) {
  const body = `${Buffer.from(userId).toString("base64url")}.${now + DAYS * 86_400_000}`;
  return `${body}.${signature("session", body)}`;
}

export function readToken(token: string, now = Date.now()): string | null {
  const [id, exp, sig, extra] = token.split(".");
  if (!id || !exp || !sig || extra !== undefined) return null;
  if (!signatureOk("session", `${id}.${exp}`, sig) || !(Number(exp) > now)) return null;
  return Buffer.from(id, "base64url").toString();
}

export const sessionCookie = (token: string) =>
  `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? DAYS * 86_400 : 0}` +
  (process.env.SECURE_COOKIES === "1" || process.env.DATABASE_URL ? "; Secure" : "");

const cookieOf = (req: Request) =>
  (req.headers.get("cookie") ?? "")
    .split(/;\s*/)
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);

/** Who is asking, or null. A person who was removed is signed out at once. */
export async function actorOf(db: Db, req: Request): Promise<Actor | null> {
  const token = cookieOf(req);
  const id = token && readToken(token);
  if (!id) return null;
  const [u] = await db.query<Actor & { sample: boolean }>(
    "select id, name, role, sample from app_user where id = $1",
    [id],
  );
  // Sample people exist only for the demo.
  if (!u || (u.sample && !demoMode())) return null;
  return { id: u.id, name: u.name, role: u.role };
}

/** A demo copy's code: long and random, because knowing it is all it takes to join. */
const CODE = /^[a-f0-9]{24}-$/;

/** The demo copy a signed-in sample person belongs to, so switching role stays in it. */
export const copyOf = (actor: Pick<Actor, "id"> | null) => {
  const code = actor?.id.slice(0, 25);
  return code && CODE.test(code) ? code : undefined;
};

/**
 * Demo sign-in (DEMO only; phone codes are Phase 8): as one of the sample people, in a new copy of the
 * sample project or in the one `copy` names.
 */
export async function demoSignIn(db: Db, role: ServerRole, copy?: string) {
  if (!demoMode()) throw new RuleError("missing", "Demo sign-in is off.");
  if (copy !== undefined && !CODE.test(copy)) throw new RuleError("input", "That isn't a demo code.");
  const code = copy ?? `${randomBytes(12).toString("hex")}-`;
  const userId = idsOf(code)[role];
  if (copy === undefined) await seed(db, code);
  else if (!(await db.query("select 1 from app_user where id = $1", [userId])).length)
    throw new RuleError("missing", "No such demo.");
  return { copy: code, token: makeToken(userId) };
}
