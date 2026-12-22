import { GENESIS, seal } from "@/lib/demo/chain";
import { dayMonth, fullDate, weekNumber } from "@/lib/demo/timeline";
import { lakh } from "@/lib/money";
import { roomName, type FlatRoomKey } from "@/lib/plans/flat";
import { CATS, checks, type Cfg } from "@/lib/studio/catalogue";
import { audit } from "./audit";
import type { Db } from "./db";
import { canSee } from "./scope";

/** The section 3 rules (LH-01 to LH-05). Each write is one transaction that first locks the flat. */

export type ServerRole = "owner" | "engineer" | "architect" | "admin";
export type Actor = { id: string; name: string; role: ServerRole };

/** How a signature was made while there are no real one-time codes (Phase 8). */
export const DEMO_METHOD = "Demo code";

export class RuleError extends Error {
  constructor(
    /** The rule that said no, or what kind of problem it is. */
    readonly rule: `LH-0${1 | 2 | 3 | 4 | 5 | 6}` | "code" | "role" | "input" | "missing" | "state",
    message: string,
  ) {
    super(message);
  }
}

type Flat = {
  id: string;
  number: string;
  owner_id: string | null;
  tower_id: string;
  floor: number;
  project_id: string;
  developer: string;
  week_one: string;
  fixed_today: string | null;
};
type DecisionRow = {
  id: string;
  flat_id: string;
  kind: "change" | "demand";
  title: string;
  now_paise: number;
  amount_paise: number | null;
  milestone_id: string | null;
  lock_stage_id: string | null;
  lock_date: string | null;
  status: "open" | "approved" | "declined";
  created_by: string;
  spec_item_id: string | null;
  spec_value: string | null;
};

async function lockFlat(db: Db, actor: Actor, id: string): Promise<Flat> {
  const [f] = await db.query<Flat>(
    `select f.id, f.number, f.owner_id, f.tower_id, f.floor, t.project_id, d.name developer,
            p.week_one::text, p.fixed_today::text
     from flat f join tower t on t.id = f.tower_id join project p on p.id = t.project_id
       join developer d on d.id = p.developer_id
     where f.id = $1 for update of f`,
    [id],
  );
  // The same answer for a flat that doesn't exist and one this person may not see.
  if (!f || !(await canSee(db, actor, id))) throw new RuleError("missing", "No such flat.");
  return f;
}

/** Lock the decision's flat, then read the decision as it is now. */
async function lockDecision(db: Db, actor: Actor, id: string): Promise<[Flat, DecisionRow]> {
  const [d] = await db.query<{ flat_id: string }>("select flat_id from decision where id = $1", [id]);
  if (!d) throw new RuleError("missing", "No such decision.");
  const flat = await lockFlat(db, actor, d.flat_id);
  const [row] = await db.query<DecisionRow>("select *, lock_date::text from decision where id = $1", [id]);
  return [flat, row!];
}

/** Today's date in India for this project (a sample project has a fixed day). */
const today = (f: Pick<Flat, "fixed_today">) =>
  f.fixed_today ?? new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const timeNow = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(11, 16);
/** Now, on the project's calendar: a sample project's fixed day at the real time of day. */
const clock = (f: Pick<Flat, "fixed_today">) =>
  `${today(f)}T${new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(11, 23)}+05:30`;

const started = (f: Flat, weekFrom: number) => weekNumber(f.week_one, today(f)) >= weekFrom;

const ownerOnly = (f: Flat, a: Actor, what: string) => {
  if (a.role !== "owner" || f.owner_id !== a.id)
    throw new RuleError("LH-01", `Only the flat's owner can ${what}.`);
};
const builderOnly = (a: Actor, roles: ServerRole[], what: string) => {
  if (!roles.includes(a.role)) throw new RuleError("role", `Your role can't ${what}.`);
};

const event = (
  db: Db,
  flat: Flat,
  decisionId: string,
  actor: Actor,
  action: string,
  text: string | null = null,
) =>
  db.query(
    "insert into decision_event (decision_id, actor_id, action, text, at) values ($1, $2, $3, $4, $5)",
    [decisionId, actor.id, action, text, clock(flat)],
  );

const tell = (db: Db, users: (string | null)[], text: string, link: string) =>
  Promise.all(
    [...new Set(users)]
      .filter((u) => u !== null)
      .map((u) =>
        db.query("insert into notification (user_id, text, link) values ($1, $2, $3)", [u, text, link]),
      ),
  );

/** The site engineers whose assignment covers this flat. */
const engineers = async (db: Db, f: Flat) =>
  (
    await db.query<{ id: string }>(
      `select u.id from assignment a join app_user u on u.id = a.user_id
       where u.role = 'engineer' and a.project_id = $1 and (a.tower_id is null or a.tower_id = $2)
         and (a.floor_from is null or $3 between a.floor_from and a.floor_to)`,
      [f.project_id, f.tower_id, f.floor],
    )
  ).map((r) => r.id);

const isPaise = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;

/** A YYYY-MM-DD day that exists. */
const isDay = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

export type NewDecision = {
  flatId: string;
  room: string;
  title: string;
  reason: string;
  nowPaise: number;
  laterPaise: number;
  lockStageId?: string | null;
  lockDate?: string | null;
  /** The specification this changes, and what to (LH-05). */
  specItemId?: string | null;
  specValue?: string | null;
};

/** LH-02. */
export const raiseDecision = (db: Db, actor: Actor, d: NewDecision) =>
  db.tx(async (t) => {
    builderOnly(actor, ["engineer", "architect"], "raise a decision");
    const flat = await lockFlat(t, actor, d.flatId);
    const no = (m: string) => new RuleError("LH-02", m);
    const [title, reason, room] = [d.title, d.reason, d.room].map((s) => (s ?? "").trim());
    if (!title) throw no("Say what needs deciding.");
    if (!reason) throw no("Give the reason.");
    if (!room) throw no("Pick the room.");
    if (!isPaise(d.nowPaise)) throw no("Enter the cost now. It can be 0.");
    if (!isPaise(d.laterPaise)) throw no("Enter the cost later.");
    if (!d.lockStageId && !d.lockDate) throw no("Say when it locks: a stage or a date.");
    if (d.lockDate && !isDay(d.lockDate)) throw no("The lock date isn't a real date.");
    if (d.lockDate && d.lockDate <= today(flat)) throw no("The lock date must be after today.");
    if (d.lockStageId) {
      const [s] = await t.query<{ week_from: number }>(
        "select week_from from stage where id = $1 and project_id = $2",
        [d.lockStageId, flat.project_id],
      );
      if (!s) throw no("That stage isn't part of this project.");
      if (started(flat, s.week_from)) throw no("That stage has already started.");
    }
    if (!d.specItemId !== !d.specValue?.trim()) throw no("Give both the specification and its new value.");
    if (
      d.specItemId &&
      !(await t.query("select 1 from spec_item where id = $1 and flat_id = $2", [d.specItemId, flat.id]))
        .length
    )
      throw no("That specification isn't part of this flat.");
    const [row] = await t.query<{ id: string }>(
      `insert into decision (flat_id, kind, room, title, reason, now_paise, later_paise, lock_stage_id, lock_date,
                             created_by, spec_item_id, spec_value, created_at)
       values ($1, 'change', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning id`,
      [
        flat.id,
        room,
        title,
        reason,
        d.nowPaise,
        d.laterPaise,
        d.lockStageId ?? null,
        d.lockDate ?? null,
        actor.id,
        d.specItemId ?? null,
        d.specItemId ? d.specValue!.trim() : null,
        clock(flat),
      ],
    );
    await event(t, flat, row!.id, actor, "raised");
    await audit(t, flat.id, actor.id, "decision.raised", row!.id, {
      title,
      reason,
      room,
      now_paise: d.nowPaise,
      later_paise: d.laterPaise,
      lock_stage_id: d.lockStageId ?? null,
      lock_date: d.lockDate ?? null,
    });
    const [lock] = await t.query<{ week_from: number }>("select week_from from stage where id = $1", [
      d.lockStageId,
    ]);
    const by = d.lockDate
      ? Date.parse(d.lockDate)
      : Date.parse(flat.week_one) + (lock!.week_from - 1) * 7 * 86_400_000;
    await tell(t, [flat.owner_id], `Decision raised: ${title}. Decide by ${dayMonth(by)}.`, "decisions");
    return row!.id;
  });

/** LH-03. The photos are ones this person already uploaded for this flat. */
export const raiseDemand = (
  db: Db,
  actor: Actor,
  d: { flatId: string; photoIds: string[]; stageComplete: boolean },
) =>
  db.tx(async (t) => {
    builderOnly(actor, ["engineer", "architect"], "raise a demand");
    const flat = await lockFlat(t, actor, d.flatId);
    const ids = [...new Set(d.photoIds)];
    if (!ids.length) throw new RuleError("LH-03", "Add at least one photo of the finished stage.");
    if (d.stageComplete !== true) throw new RuleError("LH-03", "Confirm the stage is complete first.");
    if (
      (
        await t.query("select 1 from decision where flat_id = $1 and kind = 'demand' and status = 'open'", [
          flat.id,
        ])
      ).length
    )
      throw new RuleError("LH-03", "Only one demand can be open at a time.");
    const photos = await t.query(
      `select 1 from photo where id = any($1::text[]) and flat_id = $2 and uploaded_by = $3
         and decision_id is null and update_id is null`,
      [ids, flat.id, actor.id],
    );
    if (photos.length !== ids.length)
      throw new RuleError("LH-03", "Those photos can't be used as proof here.");
    const [m] = await t.query<{ id: string; name: string; pct: number; amount_paise: number }>(
      "select id, name, pct, amount_paise from milestone where flat_id = $1 and status = 'next'",
      [flat.id],
    );
    if (!m) throw new RuleError("state", "There is no instalment to raise.");
    const [row] = await t.query<{ id: string }>(
      `insert into decision (flat_id, kind, title, amount_paise, milestone_id, created_by, created_at)
       values ($1, 'demand', $2, $3, $4, $5, $6) returning id`,
      [flat.id, `${m.name} instalment, ${m.pct}%`, m.amount_paise, m.id, actor.id, clock(flat)],
    );
    await t.query("update photo set decision_id = $1 where id = any($2::text[])", [row!.id, ids]);
    await t.query("update milestone set status = 'raised' where id = $1", [m.id]);
    await event(t, flat, row!.id, actor, "raised");
    await audit(t, flat.id, actor.id, "demand.raised", row!.id, {
      milestone: m.name,
      amount_paise: m.amount_paise,
      photos: ids.toSorted(),
    });
    const n = `${ids.length} site photo${ids.length > 1 ? "s" : ""}`;
    await tell(
      t,
      [flat.owner_id],
      `${flat.developer} raised the ${m.name.toLowerCase()} instalment, ${lakh(m.amount_paise)}, with ${n}.`,
      "payments",
    );
    return row!.id;
  });

/** Add a signed record to the flat's chain (the one "Signed records" shows). */
async function sign(
  t: Db,
  flat: Flat,
  actor: Actor,
  decisionId: string,
  what: string,
  amount: number,
  method: string,
) {
  const [last] = await t.query<{ seq: number; hash: string }>(
    "select seq, hash from signed_record where flat_id = $1 order by seq desc limit 1",
    [flat.id],
  );
  const at = `${fullDate(Date.parse(today(flat)))}, ${timeNow()}`;
  const link = await seal({ what, amount, by: actor.name, method, at }, { hash: last?.hash ?? GENESIS });
  await t.query(
    `insert into signed_record (flat_id, seq, decision_id, what, amount_paise, signed_by, method, at_text, prev_hash, hash)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [flat.id, (last?.seq ?? 0) + 1, decisionId, what, amount, actor.name, method, at, link.prev, link.hash],
  );
}

/** LH-01, LH-04. Approve or decline a decision; release or turn down a demand. */
export const decide = (db: Db, actor: Actor, d: { decisionId: string; ok: boolean; method: string }) =>
  db.tx(async (t) => {
    const [flat, x] = await lockDecision(t, actor, d.decisionId);
    const pay = x.kind === "demand";
    ownerOnly(flat, actor, pay ? "release a demand" : "decide");
    if (x.status !== "open") throw new RuleError("state", "This has already been decided.");
    if (pay && d.ok && !(await t.query("select 1 from photo where decision_id = $1", [x.id])).length)
      throw new RuleError("LH-03", "A demand can't be released without proof.");
    const verb = !d.ok ? "Declined" : pay ? "Released" : "Approved";
    const amount = pay ? x.amount_paise! : x.now_paise;
    await t.query("update decision set status = $2 where id = $1", [x.id, d.ok ? "approved" : "declined"]);
    await event(t, flat, x.id, actor, d.ok ? "approved" : "declined");
    if (pay) {
      if (d.ok) {
        await t.query("update milestone set status = 'paid', paid_on = $2 where id = $1", [
          x.milestone_id,
          today(flat),
        ]);
        await t.query(
          `update milestone set status = 'next' where id = (
             select id from milestone where flat_id = $1 and status = 'later' order by ord limit 1)`,
          [flat.id],
        );
      } else await t.query("update milestone set status = 'next' where id = $1", [x.milestone_id]);
    }
    if (d.ok && x.spec_item_id)
      await t.query("update spec_item set value = $2 where id = $1", [x.spec_item_id, x.spec_value]);
    await sign(t, flat, actor, x.id, `${verb}: ${x.title}`, amount, d.method);
    await audit(
      t,
      flat.id,
      actor.id,
      `${x.kind === "demand" ? "demand" : "decision"}.${verb.toLowerCase()}`,
      x.id,
      {
        amount_paise: amount,
        method: d.method,
      },
    );
    await tell(
      t,
      [x.created_by, ...(await engineers(t, flat))],
      `${actor.name} ${verb.toLowerCase()} “${x.title}”. Signed with ${d.method === DEMO_METHOD ? "a demo code" : "OTP"}.`,
      "records",
    );
  });

/** LH-04. Undo is a new event, and only until the choice locks. A released payment can't be undone. */
export const undo = (db: Db, actor: Actor, d: { decisionId: string; method: string }) =>
  db.tx(async (t) => {
    const [flat, x] = await lockDecision(t, actor, d.decisionId);
    ownerOnly(flat, actor, "undo a decision");
    if (x.kind === "demand") throw new RuleError("state", "A payment can't be undone here.");
    if (x.status === "open") throw new RuleError("state", "This hasn't been decided yet.");
    if (x.spec_item_id && x.status === "approved")
      throw new RuleError("state", "The specification has changed. Ask for a new change instead.");
    const [s] = await t.query<{ week_from: number }>("select week_from from stage where id = $1", [
      x.lock_stage_id,
    ]);
    if ((x.lock_date && x.lock_date <= today(flat)) || (s && started(flat, s.week_from)))
      throw new RuleError("LH-05", "This choice has locked and can't be undone.");
    await t.query("update decision set status = 'open' where id = $1", [x.id]);
    await event(t, flat, x.id, actor, "undone");
    await sign(t, flat, actor, x.id, `Undone: ${x.title}`, x.now_paise, d.method);
    await audit(t, flat.id, actor.id, "decision.undone", x.id, { was: x.status, method: d.method });
    await tell(
      t,
      [x.created_by, ...(await engineers(t, flat))],
      `${actor.name} undid the answer on “${x.title}”.`,
      "site-req",
    );
  });

/** The owner asks a question on an open decision or demand. */
export const ask = (db: Db, actor: Actor, d: { decisionId: string; question: string }) =>
  db.tx(async (t) => {
    const [flat, x] = await lockDecision(t, actor, d.decisionId);
    ownerOnly(flat, actor, "ask here");
    const q = d.question.trim();
    if (!q) throw new RuleError("input", "Write your question first.");
    if (x.status !== "open") throw new RuleError("state", "This has already been decided.");
    await event(t, flat, x.id, actor, "asked", q);
    await audit(t, flat.id, actor.id, "decision.asked", x.id, { question: q });
    await tell(
      t,
      [x.created_by, ...(await engineers(t, flat))],
      `${actor.name} asked a question on “${x.title}”.`,
      "site-week",
    );
  });

/**
 * LH-05. Before its stage starts, the owner changes a specification directly. After that it has locked:
 * nothing changes, and the site team is asked to raise a decision with the cost now and later.
 */
export const changeSpec = (db: Db, actor: Actor, d: { specItemId: string; value: string }) =>
  db.tx(async (t): Promise<"changed" | "needs-decision"> => {
    const [ref] = await t.query<{ flat_id: string }>("select flat_id from spec_item where id = $1", [
      d.specItemId,
    ]);
    if (!ref) throw new RuleError("missing", "No such specification.");
    const flat = await lockFlat(t, actor, ref.flat_id);
    ownerOnly(flat, actor, "change the specification");
    const value = d.value.trim();
    if (!value) throw new RuleError("input", "Say what you'd like instead.");
    const [s] = await t.query<{ room: string; slot: string; value: string; week_from: number | null }>(
      `select i.room, i.slot, i.value, s.week_from from spec_item i left join stage s on s.id = i.locks_at_stage_id
       where i.id = $1`,
      [d.specItemId],
    );
    const locked = s!.week_from !== null && started(flat, s!.week_from);
    if (!locked) await t.query("update spec_item set value = $2 where id = $1", [d.specItemId, value]);
    await audit(t, flat.id, actor.id, locked ? "spec.requested" : "spec.changed", d.specItemId, {
      room: s!.room,
      slot: s!.slot,
      from: s!.value,
      to: value,
    });
    await tell(
      t,
      await engineers(t, flat),
      locked
        ? `${actor.name} asked for a locked change: ${s!.slot}, “${value}”. Raise a decision with the cost now and later.`
        : `${actor.name} changed ${s!.slot} to “${value}”.`,
      "site-req",
    );
    return locked ? "needs-decision" : "changed";
  });

export type NewUpdate = {
  /** One flat, or a tower: all of it, or one floor. */
  flatId?: string;
  towerId?: string;
  floor?: number;
  stageId: string;
  pct: number;
  text: string;
  photoIds: string[];
  /** The phone said the photos were taken on site. Checked against the site boundary in Phase 8. */
  onSite?: boolean;
};

/** A weekly update from site, to every flat it covers. Returns how many owners were told. */
export const postUpdate = (db: Db, actor: Actor, u: NewUpdate) =>
  db.tx(async (t) => {
    builderOnly(actor, ["engineer"], "post an update");
    if (!u.flatId === !u.towerId) throw new RuleError("input", "Pick a flat, a floor or a tower.");
    if (!Number.isInteger(u.pct) || u.pct < 0 || u.pct > 100)
      throw new RuleError("input", "Progress is a whole number from 0 to 100.");
    const text = u.text.trim();
    if (!text) throw new RuleError("input", "Say what happened this week.");
    const covered = (
      await t.query<{ id: string }>(
        `select id from flat where case when $1::text is not null then id = $1
           else tower_id = $2 and ($3::int is null or floor = $3) end order by id`,
        [u.flatId ?? null, u.towerId ?? null, u.floor ?? null],
      )
    ).map((f) => f.id);
    if (!covered.length) throw new RuleError("missing", "No such flat.");
    // In id order, so two posts can't wait for each other. Refuses if any flat is outside their site.
    const flats: Flat[] = [];
    for (const id of covered) flats.push(await lockFlat(t, actor, id));
    const [first] = flats as [Flat];
    const [stage] = await t.query<{ name: string }>(
      "select name from stage where id = $1 and project_id = $2",
      [u.stageId, first.project_id],
    );
    if (!stage) throw new RuleError("input", "That stage isn't part of this project.");
    const ids = [...new Set(u.photoIds)];
    const free = await t.query(
      `select 1 from photo where id = any($1::text[]) and uploaded_by = $2 and decision_id is null
         and update_id is null and flat_id = any($3::text[])`,
      [ids, actor.id, covered],
    );
    if (free.length !== ids.length) throw new RuleError("input", "Those photos can't be used here.");
    const week = Math.max(1, weekNumber(first.week_one, today(first)));
    const [row] = await t.query<{ id: string }>(
      `insert into site_update (flat_id, tower_id, floor, week, stage_id, pct, text, location_ok, author_id, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
      [
        u.flatId ?? null,
        u.towerId ?? null,
        u.towerId ? (u.floor ?? null) : null,
        week,
        u.stageId,
        u.pct,
        text,
        u.onSite ?? null,
        actor.id,
        clock(first),
      ],
    );
    await t.query("update photo set update_id = $1 where id = any($2::text[])", [row!.id, ids]);
    for (const f of flats)
      await audit(t, f.id, actor.id, "update.posted", row!.id, {
        week,
        stage: stage.name,
        pct: u.pct,
        photos: ids.length,
      });
    const owners = [...new Set(flats.map((f) => f.owner_id).filter((o) => o !== null))];
    const photos = ids.length ? `${ids.length} photo${ids.length > 1 ? "s" : ""}` : "no photos";
    await tell(t, owners, `Week ${week} site update: ${stage.name}, ${u.pct}% with ${photos}.`, "overview");
    return { id: row!.id, owners: owners.length };
  });

/** The owner asks for a change to a room's specification; the site team replies with a decision. */
export const requestChange = (db: Db, actor: Actor, d: { flatId: string; room: string }) =>
  db.tx(async (t) => {
    const flat = await lockFlat(t, actor, d.flatId);
    ownerOnly(flat, actor, "ask for a change");
    const known = await t.query("select 1 from spec_item where flat_id = $1 and room = $2 limit 1", [
      flat.id,
      d.room,
    ]);
    if (!known.length) throw new RuleError("input", "That room has no specification.");
    await audit(t, flat.id, actor.id, "spec.asked", d.room);
    const room = roomName(d.room as FlatRoomKey).toLowerCase();
    await tell(
      t,
      await engineers(t, flat),
      `${actor.name} asked for a change to the ${room} specification. Reply with the cost now and later.`,
      "site-req",
    );
  });

/** A design as the studio sends it, or an error: every choice must be one the catalogue offers. */
export function parseCfg(v: unknown): Cfg {
  const bad = () => new RuleError("input", "That design isn't valid.");
  if (!v || typeof v !== "object" || Array.isArray(v)) throw bad();
  const { items, ...rest } = v as Record<string, unknown>;
  const toggles = CATS.filter((c) => c.type === "toggle").flatMap((c) => c.opts.map((o) => o[1]));
  if (!Array.isArray(items) || !items.every((i) => toggles.includes(i as string))) throw bad();
  for (const [k, name] of Object.entries(rest))
    if (!CATS.find((c) => c.k === k && c.type !== "toggle")?.opts.some((o) => o[0] === name)) throw bad();
  return v as Cfg;
}

/**
 * LH-09: the site work in an agreed design becomes decisions, unless one already exists. The costs come
 * from the catalogue here, never from the browser. Returns how many were added.
 */
export const raiseSiteWork = (db: Db, actor: Actor, d: { flatId: string; version: number; cfg: Cfg }) =>
  db.tx(async (t) => {
    builderOnly(actor, ["owner", "engineer"], "agree a design");
    const flat = await lockFlat(t, actor, d.flatId);
    if (!Number.isInteger(d.version) || d.version < 1) throw new RuleError("input", "Which version?");
    const have = new Set(
      (await t.query<{ title: string }>("select title from decision where flat_id = $1", [flat.id])).map(
        (r) => r.title,
      ),
    );
    const [plaster] = await t.query<{ id: string; day: string }>(
      `select s.id, (p.week_one + (s.week_from - 1) * 7)::text "day" from stage s join project p on p.id = s.project_id
       where s.project_id = $1 and s.name = 'Plaster'`,
      [flat.project_id],
    );
    if (!plaster) throw new RuleError("state", "This project has no plaster stage.");
    let added = 0;
    for (const [text, now, later] of checks(d.cfg)) {
      const title = text.replace(/\.$/, "");
      if (have.has(title)) continue;
      const room = /fridge|Dishwasher/.test(title) ? "kitchen" : "living";
      const reason = "Comes from the agreed design. The site team needs this before plaster.";
      const [row] = await t.query<{ id: string }>(
        `insert into decision (flat_id, kind, room, title, reason, now_paise, later_paise, lock_stage_id, lock_date,
                               created_by, created_at, source)
         values ($1, 'change', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
        [
          flat.id,
          room,
          title,
          reason,
          now,
          later,
          plaster.id,
          plaster.day,
          actor.id,
          clock(flat),
          `Design studio, version ${d.version}`,
        ],
      );
      await event(t, flat, row!.id, actor, "raised");
      await audit(t, flat.id, actor.id, "decision.raised", row!.id, {
        title,
        now_paise: now,
        later_paise: later,
        version: d.version,
      });
      added++;
    }
    return added;
  });
