create table if not exists requests (
id uuid primary key, title text not null, description text not null,
status text not null check(status in ('Draft','Submitted','Approved','Rejected','Cancelled')),
"createdBy" text not null, "createdAt" timestamptz not null default now()
);
alter table requests enable row level security;

alter table requests add column if not exists history jsonb not null default '[]'::jsonb;

alter table requests add column if not exists workspace text not null default 'shared';
create index if not exists requests_workspace_created on requests(workspace,"createdAt" desc);
create table if not exists relay_usage (
  bucket text primary key,
  uses integer not null,
  expires timestamptz not null
);
alter table relay_usage enable row level security;
revoke all on table requests, relay_usage from public;

-- ClearQueue metadata, safe on an existing database.
alter table requests add column if not exists priority text not null default 'Normal' check (priority in ('Low','Normal','High','Urgent'));
alter table requests add column if not exists category text not null default 'Other' check (category in ('Operations','Finance','Technology','People','Marketing','Other'));
alter table requests add column if not exists "dueDate" text check ("dueDate" is null or "dueDate" ~ '^\d{4}-\d{2}-\d{2}$');
