import {
  DECISIONS,
  DEVELOPER,
  LOCKS,
  PAYMENTS,
  PEOPLE,
  RECORDS,
  SPECS,
  STAGES,
  TOTAL,
  UPDATES,
} from "@/lib/demo/seed";
import { lockDate, TODAY_T, weekStart } from "@/lib/demo/timeline";
import threeBed from "@/lib/plans/layouts/3bhk.json";
import twoBed from "@/lib/plans/layouts/2bhk.json";
import type { Db } from "./index";

const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const dateOf = (text: string) => {
  const t = lockDate(text);
  if (t === null) throw new Error(`No date in "${text}"`);
  return day(t);
};

const NAMES = {
  developer: "dev-orbit",
  owner: "u-kale",
  neighbour: "u-joshi",
  engineer: "u-vikram",
  architect: "u-ananya",
  admin: "u-admin",
  project: "p-skyline",
  tower: "t-b",
  otherTower: "t-a",
  layout: "l-3bhk",
  layout2: "l-2bhk",
  flat: "B-1204",
  neighbourFlat: "B-1201",
  otherFlat: "A-301",
} as const;

/**
 * Ids in one copy of the sample project. Each demo visitor gets their own copy, whose ids all start
 * with its code, so visitors never see or change each other's.
 */
export const idsOf = (copy: string) =>
  Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, copy + v])) as Record<
    keyof typeof NAMES,
    string
  >;
export const IDS = idsOf("");

/** The spec slots that lock (LH-05), by the stage they lock at. */
const SLOT_LOCK: Record<string, string> = {
  Sockets: "Plaster",
  AC: "Plaster",
  Floor: "Flooring and tiling",
  Counter: "Kitchen and wardrobes",
  Cabinets: "Kitchen and wardrobes",
  Walls: "Paint and fixtures",
};

/** Insert one row; every seeded row is marked as sample data. */
async function put(db: Db, table: string, row: Record<string, unknown>) {
  const r = { ...row, sample: true };
  const cols = Object.keys(r);
  await db.query(
    `insert into ${table} (${cols.join(", ")}) values (${cols.map((c, i) => (c === "plan_json" ? `$${i + 1}::text::jsonb` : `$${i + 1}`)).join(", ")})`,
    Object.values(r),
  );
}

/** One copy of the sample project from the demo seed. Does nothing if it is already there. */
export async function seed(db: Db, copy = ""): Promise<boolean> {
  const IDS = idsOf(copy);
  return db.tx(async (t) => {
    if ((await t.query("select 1 from project where id = $1", [IDS.project])).length) return false;
    await put(t, "developer", { id: IDS.developer, name: DEVELOPER });
    const people: [string, string, string, string | null][] = [
      [IDS.owner, PEOPLE.owner, "owner", null],
      [IDS.neighbour, "A. Joshi", "owner", null],
      [IDS.engineer, PEOPLE.engineer.split(",")[0]!, "engineer", IDS.developer],
      [IDS.architect, PEOPLE.architect.split(",")[0]!, "architect", IDS.developer],
      [IDS.admin, `${DEVELOPER} admin`, "admin", IDS.developer],
    ];
    for (const [id, name, role, developer_id] of people)
      await put(t, "app_user", { id, name, role, developer_id });
    await put(t, "project", {
      id: IDS.project,
      developer_id: IDS.developer,
      name: "Skyline Residences",
      city: "Baner",
      week_one: day(weekStart(1)),
      fixed_today: day(TODAY_T),
    });
    await put(t, "tower", { id: IDS.tower, project_id: IDS.project, name: "B" });
    await put(t, "tower", { id: IDS.otherTower, project_id: IDS.project, name: "A" });
    await put(t, "layout", {
      id: IDS.layout,
      developer_id: IDS.developer,
      name: "3 BHK",
      plan_json: JSON.stringify(threeBed),
    });
    await put(t, "layout", {
      id: IDS.layout2,
      developer_id: IDS.developer,
      name: "2 BHK",
      plan_json: JSON.stringify(twoBed),
    });
    const flats: [string, string, string, number, string][] = [
      [IDS.flat, IDS.tower, "1204", 12, IDS.owner],
      [IDS.neighbourFlat, IDS.tower, "1201", 12, IDS.neighbour],
      [IDS.otherFlat, IDS.otherTower, "301", 3, IDS.neighbour],
    ];
    for (const [id, tower_id, number, floor, owner_id] of flats)
      await put(t, "flat", {
        id,
        tower_id,
        number,
        floor,
        carpet_m2: "104.6",
        layout_id: IDS.layout,
        owner_id,
        price_paise: TOTAL,
      });
    await put(t, "assignment", { user_id: IDS.engineer, project_id: IDS.project, tower_id: IDS.tower });
    await put(t, "assignment", { user_id: IDS.architect, project_id: IDS.project });

    const stageId = (i: number) => `${copy}s-${i + 1}`;
    for (const [i, s] of STAGES.entries())
      await put(t, "stage", {
        id: stageId(i),
        project_id: IDS.project,
        name: s.name,
        week_from: s.from,
        week_to: s.to,
        ord: i + 1,
        locks: LOCKS[i] ?? null,
      });
    const stageNamed = (name: string) => stageId(STAGES.findIndex((s) => s.name === name));

    // Each flat has the same plan; only the demo flat has paid and decided anything.
    for (const [flat_id] of flats)
      for (const [i, p] of PAYMENTS.entries()) {
        const paid = p.s === "paid" && flat_id === IDS.flat;
        await put(t, "milestone", {
          id: `${flat_id}-m${i + 1}`,
          flat_id,
          name: p.n,
          pct: p.p,
          amount_paise: p.amt,
          ord: i + 1,
          status:
            flat_id === IDS.flat
              ? { paid: "paid", next: "next", req: "raised", "": "later" }[p.s]
              : i
                ? "later"
                : "next",
          paid_on: paid ? dateOf(p.d) : null,
        });
      }

    for (const [i, d] of DECISIONS.entries()) {
      const stage = /^Before (\w+)/.exec(d.by)?.[1];
      const by = d.from === PEOPLE.architect ? IDS.architect : IDS.engineer;
      const at = new Date(
        d.st === "open" ? TODAY_T - (i + 1) * 3_600_000 : lockDate(d.by)! - 7 * 86_400_000,
      ).toISOString();
      await put(t, "decision", {
        id: copy + d.id,
        flat_id: IDS.flat,
        kind: "change",
        room: d.room,
        title: d.title,
        reason: d.why,
        now_paise: d.now,
        later_paise: d.later,
        lock_stage_id: stage
          ? stageId(STAGES.findIndex((s) => s.name.toLowerCase().startsWith(stage)))
          : null,
        lock_date: dateOf(d.by),
        status: { open: "open", yes: "approved", no: "declined" }[d.st],
        created_by: by,
        created_at: at,
      });
      await put(t, "decision_event", { decision_id: copy + d.id, actor_id: by, action: "raised", at });
      if (d.st !== "open")
        await put(t, "decision_event", {
          decision_id: copy + d.id,
          actor_id: IDS.owner,
          action: d.st === "yes" ? "approved" : "declined",
          at: new Date(lockDate(d.by)!).toISOString(),
        });
    }

    for (const u of UPDATES)
      await put(t, "site_update", {
        flat_id: IDS.flat,
        week: u.w,
        stage_id: stageNamed(u.st),
        pct: u.pct,
        text: u.t,
        location_ok: u.ver ? true : null,
        sample_photos: u.ph,
        author_id: IDS.engineer,
        // The stamped one was taken at 11:20, as its text says.
        created_at: u.ver
          ? `${day(TODAY_T)}T11:20:00+05:30`
          : new Date(weekStart(u.w) + 2 * 86_400_000).toISOString(),
      });

    for (const [room, items] of Object.entries(SPECS.rooms))
      for (const [slot, value] of items)
        await put(t, "spec_item", {
          flat_id: IDS.flat,
          room,
          slot,
          value,
          locks_at_stage_id: SLOT_LOCK[slot] ? stageNamed(SLOT_LOCK[slot]) : null,
        });

    for (const [i, r] of RECORDS.entries())
      await put(t, "signed_record", {
        flat_id: IDS.flat,
        seq: i + 1,
        what: r.what,
        amount_paise: r.amount,
        signed_by: r.by,
        method: r.method,
        at_text: r.at,
        prev_hash: r.prev,
        hash: r.hash,
      });
    return true;
  });
}
