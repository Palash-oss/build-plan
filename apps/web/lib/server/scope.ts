import type { Db } from "./db";
import type { Actor } from "./rules";

/**
 * Section 2, "Sees": an owner their own flats, an engineer and an architect what they're assigned to,
 * an admin every project of their developer. $1 is the person, $2 their role.
 */
const VISIBLE = `
  from flat f join tower t on t.id = f.tower_id join project p on p.id = t.project_id
  where case $2::text
    when 'owner' then f.owner_id = $1
    when 'admin' then p.developer_id = (select developer_id from app_user where id = $1)
    else exists (
      select 1 from assignment a
      where a.user_id = $1 and a.project_id = p.id and (a.tower_id is null or a.tower_id = t.id)
        and (a.floor_from is null or f.floor between a.floor_from and a.floor_to))
  end`;

type Who = Pick<Actor, "id" | "role">;

export const canSee = async (db: Db, who: Who, flatId: string) =>
  (await db.query(`select 1 ${VISIBLE} and f.id = $3`, [who.id, who.role, flatId])).length > 0;

export type FlatSummary = { id: string; number: string; floor: number; tower: string; project: string };
export const flatsOf = (db: Db, who: Who) =>
  db.query<FlatSummary>(
    `select f.id, f.number, f.floor, t.name tower, p.name project ${VISIBLE} order by p.name, t.name, f.floor, f.number`,
    [who.id, who.role],
  );
