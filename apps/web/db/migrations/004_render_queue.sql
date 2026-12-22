-- The render queue (section 5). A layout belongs to a developer, so their admins can manage it.
alter table layout add column developer_id text references developer (id);
alter table layout add column version int not null default 1;

alter table render add column mime text not null default 'image/webp';
alter table render add column stage text;
-- The layout version it shows, so old images are never mixed with a changed plan.
alter table render add column version int not null default 1;
alter table render add column created_at timestamptz not null default now();
create index on render (layout_id, version);

create table render_job (
  id text primary key default gen_random_uuid()::text,
  layout_id text not null references layout (id),
  version int not null,
  kind text not null check (kind in ('cutaway', 'still', 'pano')),
  room text,
  state text not null check (state in ('finished', 'site')),
  stage text check ((state = 'site') = (stage is not null)),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'dropped')),
  tries int not null default 0,
  -- Held by the worker that has the job. A worker without it can't hand in a result.
  token text,
  lease_until timestamptz,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  ord bigserial,
  check ((kind = 'cutaway') = (room is null)),
  check (status <> 'running' or (token is not null and lease_until is not null))
);
create index on render_job (status, ord);
alter table render_job enable row level security;
