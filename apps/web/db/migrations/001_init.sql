-- Section 4 of the build prompt. Money is whole paise in bigint (LH-07). `sample` marks seeded data.
-- Works on PGlite and on any Postgres 15+ (Supabase included).

create table developer (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  sample boolean not null default false
);

create table app_user (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  role text not null check (role in ('owner', 'engineer', 'architect', 'admin')),
  developer_id text references developer (id),
  phone text unique,
  sample boolean not null default false
);

create table project (
  id text primary key default gen_random_uuid()::text,
  developer_id text not null references developer (id),
  name text not null,
  city text not null,
  week_one date not null,
  -- Sample projects run on a fixed day, so screens and tests don't move with the real clock.
  fixed_today date,
  sample boolean not null default false
);

create table tower (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references project (id),
  name text not null,
  sample boolean not null default false,
  unique (project_id, name)
);

create table layout (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  plan_json jsonb not null,
  sample boolean not null default false
);

create table flat (
  id text primary key default gen_random_uuid()::text,
  tower_id text not null references tower (id),
  number text not null,
  floor int not null,
  carpet_m2 numeric(8, 1) not null check (carpet_m2 > 0),
  layout_id text references layout (id),
  owner_id text references app_user (id),
  price_paise bigint not null check (price_paise >= 0),
  sample boolean not null default false,
  unique (tower_id, number)
);
create index flat_owner on flat (owner_id);

-- Who works where: a whole project (architect), or a tower and, optionally, a range of floors (engineer).
create table assignment (
  user_id text not null references app_user (id),
  project_id text not null references project (id),
  tower_id text references tower (id),
  floor_from int,
  floor_to int,
  sample boolean not null default false,
  check ((floor_from is null) = (floor_to is null) and coalesce(floor_from <= floor_to, true)),
  check (floor_from is null or tower_id is not null)
);
create index assignment_user on assignment (user_id);

create table stage (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references project (id),
  name text not null,
  week_from int not null check (week_from > 0),
  week_to int not null,
  ord int not null,
  locks text,
  sample boolean not null default false,
  check (week_to >= week_from),
  unique (project_id, ord),
  unique (project_id, name)
);

create table milestone (
  id text primary key default gen_random_uuid()::text,
  flat_id text not null references flat (id),
  name text not null,
  pct int not null check (pct between 1 and 100),
  amount_paise bigint not null check (amount_paise >= 0),
  ord int not null,
  status text not null default 'later' check (status in ('later', 'next', 'raised', 'paid')),
  paid_on date,
  sample boolean not null default false,
  check ((status = 'paid') = (paid_on is not null)),
  unique (flat_id, ord)
);

create table decision (
  id text primary key default gen_random_uuid()::text,
  flat_id text not null references flat (id),
  kind text not null check (kind in ('change', 'demand')),
  room text,
  title text not null check (btrim(title) <> ''),
  reason text,
  now_paise bigint not null default 0 check (now_paise >= 0),
  later_paise bigint not null default 0 check (later_paise >= 0),
  lock_stage_id text references stage (id),
  lock_date date,
  amount_paise bigint check (amount_paise >= 0),
  milestone_id text references milestone (id),
  status text not null default 'open' check (status in ('open', 'approved', 'declined')),
  created_by text not null references app_user (id),
  created_at timestamptz not null default now(),
  sample boolean not null default false,
  -- LH-02: a change needs a reason, a room and a lock stage or date (both costs are never null).
  check (kind <> 'change' or (btrim(coalesce(reason, '')) <> '' and room is not null
    and (lock_stage_id is not null or lock_date is not null))),
  check (kind <> 'demand' or (amount_paise is not null and milestone_id is not null))
);
create index decision_flat on decision (flat_id, created_at);
-- LH-03: one open demand per flat, whatever the app does.
create unique index one_open_demand on decision (flat_id) where kind = 'demand' and status = 'open';

create table decision_event (
  id text primary key default gen_random_uuid()::text,
  decision_id text not null references decision (id),
  actor_id text not null references app_user (id),
  action text not null check (action in ('raised', 'asked', 'approved', 'declined', 'undone')),
  text text,
  at timestamptz not null default now(),
  sample boolean not null default false
);
create index decision_event_decision on decision_event (decision_id, at);

create table site_update (
  id text primary key default gen_random_uuid()::text,
  flat_id text references flat (id),
  tower_id text references tower (id),
  floor int,
  week int not null check (week > 0),
  stage_id text not null references stage (id),
  pct int not null check (pct between 0 and 100),
  text text not null,
  -- Photos stamped on site: null when no location was checked.
  location_ok boolean,
  -- Seeded updates have a photo count but no stored photos.
  sample_photos int not null default 0,
  author_id text not null references app_user (id),
  created_at timestamptz not null default now(),
  sample boolean not null default false,
  -- For one flat, or for a tower (all of it, or one floor).
  check ((flat_id is null) <> (tower_id is null)),
  check (floor is null or tower_id is not null)
);

create table photo (
  id text primary key default gen_random_uuid()::text,
  flat_id text references flat (id),
  update_id text references site_update (id),
  decision_id text references decision (id),
  storage_key text not null unique,
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes int not null check (bytes > 0),
  uploaded_by text not null references app_user (id),
  created_at timestamptz not null default now(),
  sample boolean not null default false
);

create table render (
  id text primary key default gen_random_uuid()::text,
  layout_id text not null references layout (id),
  flat_id text references flat (id),
  kind text not null check (kind in ('cutaway', 'still', 'pano')),
  room text,
  state text not null check (state in ('finished', 'site')),
  week int,
  storage_key text not null,
  meta jsonb not null default '{}',
  sample boolean not null default false
);

create table spec_item (
  id text primary key default gen_random_uuid()::text,
  flat_id text not null references flat (id),
  room text not null,
  slot text not null,
  value text not null,
  locks_at_stage_id text references stage (id),
  sample boolean not null default false,
  unique (flat_id, room, slot)
);

create table signed_record (
  flat_id text not null references flat (id),
  seq int not null check (seq > 0),
  decision_id text references decision (id),
  what text not null,
  amount_paise bigint not null check (amount_paise >= 0),
  signed_by text not null,
  method text not null,
  at_text text not null,
  prev_hash text not null,
  hash text not null,
  sample boolean not null default false,
  primary key (flat_id, seq)
);

create table audit_event (
  id text primary key default gen_random_uuid()::text,
  flat_id text not null references flat (id),
  seq int not null check (seq > 0),
  at timestamptz not null,
  actor_id text not null references app_user (id),
  action text not null,
  target text not null,
  payload jsonb not null default '{}',
  prev_hash text not null,
  hash text not null,
  sample boolean not null default false,
  unique (flat_id, seq)
);

create table notification (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references app_user (id),
  text text not null,
  link text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  sample boolean not null default false
);
create index notification_user on notification (user_id, created_at desc);

create table notify_pref (
  user_id text not null references app_user (id),
  channel text not null check (channel in ('app', 'whatsapp', 'email')),
  enabled boolean not null,
  sample boolean not null default false,
  primary key (user_id, channel)
);

-- Supabase publishes every table over its public API unless row security is on. The app's server
-- connects as the table owner and does its own checks; with no policies, everyone else gets nothing.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = current_schema() loop
    execute format('alter table %I enable row level security', t.tablename);
  end loop;
end $$;
