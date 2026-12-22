import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as claimRoute } from "@/app/api/worker/claim/route";
import { POST as resultRoute } from "@/app/api/worker/jobs/[id]/result/route";
import { GET as openRoute } from "@/app/api/renders/[id]/route";
import type { Layout } from "@/lib/plans/layout";
import two from "@/lib/plans/layouts/2bhk.json";
import type { Db } from "@/lib/server/db";
import { IDS } from "@/lib/server/db/seed";
import {
  claimJob,
  failJob,
  finishJob,
  layoutsOf,
  layoutView,
  openRender,
  renderAgain,
  rendersOf,
  retryJob,
  saveLayout,
} from "@/lib/server/renders";
import type { Actor } from "@/lib/server/rules";
import { diskStorage } from "@/lib/server/storage";
import { seededDb } from "./open";

const SECRET = "render-secret-".repeat(3);
vi.stubEnv("SESSION_SECRET", "test-only-".repeat(4));
vi.stubEnv("RENDER_SECRET", SECRET);
const DATA = mkdtempSync(path.join(tmpdir(), "livehome-renders-"));
vi.stubEnv("DATA_DIR", DATA);
const storage = diskStorage(path.join(DATA, "photos"));
const WEBP = readFileSync(path.join(process.cwd(), "tests/server/fixtures/gps.webp"));

const admin: Actor = { id: IDS.admin, name: "Admin", role: "admin" };
const plan = two as unknown as Layout;
/** 2 cutaways, 3 stills, 6 rooms seen all round in both states. */
const VIEWS = 17;
const broke = (rule: string) => expect.objectContaining({ rule });

let db: Db;
beforeAll(async () => {
  db = await seededDb();
  (globalThis as { __lhDb?: Promise<Db> }).__lhDb = Promise.resolve(db);
});
beforeEach(() => db.exec("delete from render; delete from render_job;"));
afterAll(async () => {
  await db.close();
  rmSync(DATA, { recursive: true });
});

const save = () => saveLayout(db, admin, { id: IDS.layout2, plan });
const meta = (rooms = plan.rooms) => ({
  width: 1920,
  height: 1340,
  pins: Object.fromEntries(Object.keys(rooms).map((k) => [k, [0.5, 0.25]])),
});
const finish = (j: { id: string; token: string }, m: unknown = meta(), image = WEBP) =>
  finishJob(db, storage, j.id, j.token, m, image);
const status = async (id: string) =>
  (
    await db.query<{ status: string; tries: number; error: string | null }>(
      "select status, tries, error from render_job where id = $1",
      [id],
    )
  )[0]!;
const expire = () =>
  db.query("update render_job set lease_until = now() - interval '1 second' where status = 'running'");

describe("the render queue", () => {
  it("saving a layout queues every image it needs, the cutaways first", async () => {
    await save();
    const v = await layoutView(db, admin, IDS.layout2);
    expect(v.jobs).toHaveLength(VIEWS);
    expect(v.jobs.slice(0, 2).map((j) => [j.kind, j.state, j.status])).toEqual([
      ["cutaway", "finished", "queued"],
      ["cutaway", "site", "queued"],
    ]);
    const job = (await claimJob(db))!;
    expect(job).toMatchObject({ kind: "cutaway", room: null, state: "finished", stage: null, plan });
    expect((await claimJob(db))!).toMatchObject({ kind: "cutaway", state: "site", stage: "electrical" });
  });

  it("a plan with a mistake is refused with the reason, and queues nothing", async () => {
    const bad = structuredClone(plan);
    bad.openings = bad.openings.filter((o) => o.kind !== "main");
    await expect(saveLayout(db, admin, { id: IDS.layout2, plan: bad })).rejects.toMatchObject({
      rule: "input",
      message: "There is no main door.",
    });
    expect(await claimJob(db)).toBeNull();
  });

  it("workers asking at the same moment get different jobs", async () => {
    await save();
    const got = await Promise.all(Array.from({ length: 5 }, () => claimJob(db)));
    expect(new Set(got.map((j) => j!.id)).size).toBe(5);
  });

  it("a finished image is stored, shown and opens only with its link", async () => {
    await save();
    const j = (await claimJob(db))!;
    await finish(j);
    expect((await status(j.id)).status).toBe("done");
    const [r] = await rendersOf(db, IDS.layout2);
    expect(r).toMatchObject({ kind: "cutaway", state: "finished", room: null, meta: { width: 1920 } });
    expect(r!.meta.pins!.living).toEqual([0.5, 0.25]);
    const url = new URL(r!.url, "http://localhost");
    const res = await openRender(db, storage, r!.id, url);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(100);
    await expect(openRender(db, storage, r!.id, url, Date.now() + 11 * 60_000)).rejects.toEqual(
      broke("LH-06"),
    );
    url.searchParams.set("sig", "x");
    await expect(openRender(db, storage, r!.id, url)).rejects.toEqual(broke("LH-06"));
  });

  it("a job whose worker died goes to another, and the first worker's late result is refused", async () => {
    await save();
    const first = (await claimJob(db))!;
    await expire();
    const second = (await claimJob(db))!;
    expect(second.id).toBe(first.id);
    await expect(finish(first)).rejects.toEqual(broke("state"));
    await expect(failJob(db, first.id, first.token, "late")).rejects.toEqual(broke("state"));
    await finish(second);
    await expect(finish(second)).rejects.toEqual(broke("state"));
    expect(await rendersOf(db, IDS.layout2)).toHaveLength(1);
  });

  it("three failures stop a job with the reason kept; an admin can try it again", async () => {
    await save();
    let id = "";
    for (let i = 0; i < 3; i++) {
      const j = (await claimJob(db))!;
      expect(id === "" || id === j.id).toBe(true);
      id = j.id;
      await failJob(db, j.id, j.token, `Out of memory, try ${i + 1}`);
    }
    expect(await status(id)).toEqual({ status: "failed", tries: 3, error: "Out of memory, try 3" });
    expect((await claimJob(db))!.id).not.toBe(id);
    expect((await layoutsOf(db, admin)).find((l) => l.id === IDS.layout2)).toMatchObject({ failed: 1 });
    await retryJob(db, admin, id);
    expect(await status(id)).toEqual({ status: "queued", tries: 0, error: null });
    await expect(retryJob(db, admin, id)).rejects.toEqual(broke("state"));
  });

  it("a job whose worker dies three times stops too", async () => {
    await save();
    const id = (await claimJob(db))!.id;
    for (let i = 0; i < 3; i++) {
      await expire();
      await claimJob(db);
    }
    expect(await status(id)).toMatchObject({ status: "failed", tries: 3 });
  });

  it("a changed plan drops the old jobs, refuses their results and hides the old images", async () => {
    await save();
    const [done, running] = [(await claimJob(db))!, (await claimJob(db))!];
    await finish(done);
    await save();
    await expect(finish(running)).rejects.toEqual(broke("state"));
    const v = await layoutView(db, admin, IDS.layout2);
    expect([v.jobs.length, v.renders.length]).toEqual([VIEWS, 0]);
  });

  it("rendering again keeps showing the images there are until the new ones arrive", async () => {
    await save();
    await finish((await claimJob(db))!);
    await renderAgain(db, admin, IDS.layout2);
    expect(await rendersOf(db, IDS.layout2)).toHaveLength(1);
  });

  it("refuses a file that isn't an image, and details that don't fit the plan", async () => {
    await save();
    const j = (await claimJob(db))!;
    await expect(finish(j, meta(), Buffer.from("<svg/>"))).rejects.toEqual(broke("input"));
    const noPin = meta();
    delete noPin.pins.kitchen;
    const off = meta();
    off.pins.kitchen = [1.2, 0];
    for (const m of [null, {}, { width: 1 }, { ...meta(), width: 1e9 }, noPin, off])
      await expect(finish(j, m), JSON.stringify(m)).rejects.toEqual(broke("input"));
    expect((await status(j.id)).status).toBe("running");
  });

  it("another developer's admin sees none of it", async () => {
    await db.query("insert into developer (id, name) values ('other', 'Other')");
    await db.query(
      "insert into app_user (id, name, role, developer_id) values ('other-admin', 'Other', 'admin', 'other')",
    );
    const other: Actor = { id: "other-admin", name: "Other", role: "admin" };
    expect(await layoutsOf(db, other)).toEqual([]);
    await expect(layoutView(db, other, IDS.layout2)).rejects.toEqual(broke("missing"));
    await expect(saveLayout(db, other, { id: IDS.layout2, plan })).rejects.toEqual(broke("missing"));
  });
});

describe("the worker's routes", () => {
  const ctx = (id = "") => ({ params: Promise.resolve({ id }) });
  const ask = (auth?: string) =>
    claimRoute(
      new Request("http://localhost/api/worker/claim", {
        method: "POST",
        headers: { host: "localhost", ...(auth && { authorization: auth }) },
      }),
      ctx(),
    );

  it("need the render secret, exactly", async () => {
    for (const auth of [
      undefined,
      "",
      SECRET,
      "Bearer ",
      `Bearer ${SECRET}x`,
      `Bearer ${"test-only-".repeat(4)}`,
    ])
      expect((await ask(auth)).status, String(auth)).toBe(401);
    expect((await ask(`Bearer ${SECRET}`)).status).toBe(200);
  });

  it("claim, hand in and open, over HTTP", async () => {
    await save();
    const { job } = (await (await ask(`Bearer ${SECRET}`)).json()) as { job: { id: string; token: string } };
    const res = await resultRoute(
      new Request(`http://localhost/api/worker/jobs/${job.id}/result`, {
        method: "POST",
        headers: {
          host: "localhost",
          authorization: `Bearer ${SECRET}`,
          "x-render-token": job.token,
          "x-render-meta": JSON.stringify(meta()),
        },
        body: new Uint8Array(WEBP),
      }),
      ctx(job.id),
    );
    expect(await res.json()).toEqual({ ok: true });
    const [r] = await rendersOf(db, IDS.layout2);
    const opened = await openRoute(new Request(`http://localhost${r!.url}`), ctx(r!.id));
    expect(opened.status).toBe(200);
  });
});
