import { type Decision, type Payment, type SignedRecord, type Update } from "@/lib/demo/seed";
import { dayMonth } from "@/lib/demo/timeline";
import type { FlatRoomKey } from "@/lib/plans/flat";
import type { Db } from "./db";
import { photoLink } from "./photos";
import type { Actor } from "./rules";

/** What a flat's screens show, in the shapes the screens already use. The caller has checked the scope. */
export type FlatView = {
  id: string;
  sample: boolean;
  number: string;
  tower: string;
  towerId: string;
  floor: number;
  project: string;
  stages: { id: string; name: string; from: number; to: number; locks: string | null }[];
  decisions: Decision[];
  payments: Payment[];
  updates: Update[];
  specs: { id: string; room: string; slot: string; value: string }[];
};

/** "16 Dec", in India. */
const inIndia = (d: Date) => dayMonth(d.getTime() + 5.5 * 3_600_000);
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Before plaster, 11 Jan", "Monday, 21 Dec" or "Before plaster". */
const lockText = (stage: string | null, date: string | null) => {
  const on = date && dayMonth(Date.parse(date));
  if (stage) return `Before ${stage.split(" ")[0]!.toLowerCase()}${on ? `, ${on}` : ""}`;
  return on ? `${WEEKDAY[new Date(date!).getUTCDay()]}, ${on}` : "";
};

const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;

export async function flatView(db: Db, flatId: string): Promise<FlatView> {
  const [flat] = await db.query<{
    number: string;
    floor: number;
    tower: string;
    tower_id: string;
    project: string;
    project_id: string;
    developer: string;
    sample: boolean;
  }>(
    `select f.number, f.floor, f.sample, t.name tower, t.id tower_id, p.name project, p.id project_id, d.name developer
     from flat f join tower t on t.id = f.tower_id join project p on p.id = t.project_id
       join developer d on d.id = p.developer_id where f.id = $1`,
    [flatId],
  );
  const f = flat!;
  const stages = await db.query<FlatView["stages"][number]>(
    `select id, name, week_from "from", week_to "to", locks from stage where project_id = $1 order by ord`,
    [f.project_id],
  );
  const decisions = await db.query<{
    id: string;
    kind: "change" | "demand";
    room: string | null;
    title: string;
    reason: string | null;
    now_paise: number;
    later_paise: number;
    amount_paise: number | null;
    milestone: string | null;
    stage: string | null;
    lock_date: string | null;
    status: "open" | "approved" | "declined";
    author: string;
    role: string;
    source: string | null;
    photos: number;
    answered: Date | null;
    question: string | null;
  }>(
    `select d.id, d.kind, d.room, d.title, d.reason, d.now_paise, d.later_paise, d.amount_paise, m.name milestone,
            s.name stage, d.lock_date::text, d.status, u.name author, u.role, d.source,
            (select count(*) from photo where decision_id = d.id) photos,
            (select max(at) from decision_event where decision_id = d.id and action in ('approved', 'declined')) answered,
            (select text from decision_event where decision_id = d.id and action = 'asked' order by at desc limit 1) question
     from decision d join app_user u on u.id = d.created_by
       left join milestone m on m.id = d.milestone_id left join stage s on s.id = d.lock_stage_id
     where d.flat_id = $1 order by d.created_at desc, d.id`,
    [flatId],
  );
  const payments = await db.query<{
    name: string;
    pct: number;
    amount_paise: number;
    status: string;
    paid_on: string | null;
  }>("select name, pct, amount_paise, status, paid_on::text from milestone where flat_id = $1 order by ord", [
    flatId,
  ]);
  const updates = await db.query<{
    id: string;
    week: number;
    text: string;
    stage: string;
    pct: number;
    photos: number;
    location_ok: boolean | null;
    created_at: Date;
    sample: boolean;
  }>(
    `select u.id, u.week, u.text, s.name stage, u.pct, u.location_ok, u.created_at, u.sample,
            (u.sample_photos + (select count(*) from photo where update_id = u.id))::int photos
     from site_update u join stage s on s.id = u.stage_id
     where u.flat_id = $1 or (u.tower_id = $2 and (u.floor is null or u.floor = $3))
     order by u.created_at desc, u.id`,
    [flatId, f.tower_id, f.floor],
  );
  const photos = await db.query<{ id: string; of: string }>(
    `select p.id, coalesce(p.decision_id, p.update_id) "of" from photo p
       left join decision d on d.id = p.decision_id left join site_update u on u.id = p.update_id
     where d.flat_id = $1 or u.flat_id = $1 or (u.tower_id = $2 and (u.floor is null or u.floor = $3))
     order by p.created_at, p.id`,
    [flatId, f.tower_id, f.floor],
  );
  const links = (of: string) => {
    const l = photos.filter((p) => p.of === of).map((p) => photoLink(p.id));
    return l.length ? { photos: l } : {};
  };
  const specs = await db.query<FlatView["specs"][number]>(
    "select id, room, slot, value from spec_item where flat_id = $1 order by room, slot",
    [flatId],
  );
  // The screens' record types carry the sample mark; every flat is sample data until real projects exist.
  const sample = true as const;
  return {
    id: flatId,
    sample: f.sample,
    number: f.number,
    tower: f.tower,
    towerId: f.tower_id,
    floor: f.floor,
    project: f.project,
    stages,
    decisions: decisions.map((d) => {
      const pay = d.kind === "demand";
      return {
        sample,
        id: d.id,
        ...(pay && {
          kind: "pay" as const,
          amt: d.amount_paise!,
          stage: d.milestone!,
          proof: plural(d.photos, "site photo"),
        }),
        from: pay
          ? f.developer
          : (d.source ?? `${d.author}, ${d.role === "engineer" ? "site engineer" : d.role}`),
        ...(d.room && { room: d.room as FlatRoomKey }),
        title: d.title,
        ...(d.reason && { why: d.reason }),
        now: d.now_paise,
        later: d.later_paise,
        by: pay ? "Due in 14 days" : lockText(d.stage, d.lock_date),
        st: ({ open: "open", approved: "yes", declined: "no" } as const)[d.status],
        ...(d.status !== "open" &&
          d.answered && {
            at: `${d.status === "approved" ? "Approved" : "Declined"} by you, ${inIndia(d.answered)}`,
          }),
        ...(d.question && { q: d.question }),
        ...links(d.id),
      };
    }),
    payments: payments.map((p) => ({
      sample,
      n: p.name,
      p: p.pct,
      amt: p.amount_paise,
      s: ({ paid: "paid", next: "next", raised: "req", later: "" } as const)[p.status as "paid"],
      d: p.paid_on ? dayMonth(Date.parse(p.paid_on)) : "",
    })),
    updates: updates.map((u) => ({
      sample,
      w: u.week,
      t: u.text,
      st: u.stage,
      pct: u.pct,
      ph: u.photos,
      ...(u.location_ok && {
        ver: `${inIndia(u.created_at)}, ${new Date(u.created_at.getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16)}, location matched the site`,
      }),
      ...(u.location_ok === false && { unverified: true }),
      ...links(u.id),
    })),
    specs,
  };
}

/** The flat's signed records, oldest first, with the links "Check the records" re-hashes. */
export const recordsOf = async (db: Db, flatId: string): Promise<SignedRecord[]> =>
  (
    await db.query<
      Record<"what" | "signed_by" | "method" | "at_text" | "prev_hash" | "hash", string> & {
        amount_paise: number;
      }
    >("select * from signed_record where flat_id = $1 order by seq", [flatId])
  ).map((r) => ({
    sample: true,
    what: r.what,
    amount: r.amount_paise,
    by: r.signed_by,
    method: r.method,
    at: r.at_text,
    prev: r.prev_hash,
    hash: r.hash,
  }));

export const notificationsOf = (db: Db, who: Pick<Actor, "id">) =>
  db.query<{ id: string; text: string; link: string; unread: boolean; at: string }>(
    `select id, text, link, read_at is null unread, created_at::text at from notification
     where user_id = $1 order by created_at desc, id limit 50`,
    [who.id],
  );
