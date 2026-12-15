-- Run once as migration owner. Set the application role password separately.
begin;
create role labs_flowdesk_app login noinherit nosuperuser nocreatedb nocreaterole nobypassrls;
create schema labs_flowdesk;
revoke all on schema labs_flowdesk from public;
grant usage on schema labs_flowdesk to labs_flowdesk_app;
create table labs_flowdesk.workspaces (
 workspace text primary key check(length(workspace)=64),
 version uuid not null,
 state jsonb not null,
 saved_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '30 days'
);
create index on labs_flowdesk.workspaces(expires_at);

alter table labs_flowdesk.workspaces enable row level security;
create policy isolate_workspace on labs_flowdesk.workspaces for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.workspaces to labs_flowdesk_app;
create table labs_flowdesk.rate_limits (
 bucket text primary key, hits integer not null default 1, created_at timestamptz not null default now()
);
alter table labs_flowdesk.rate_limits enable row level security;
create policy throttle on labs_flowdesk.rate_limits for all to labs_flowdesk_app using(true) with check(true);
grant select,insert,update on labs_flowdesk.rate_limits to labs_flowdesk_app;

create table labs_flowdesk.clients (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.clients enable row level security;
create policy isolate_workspace on labs_flowdesk.clients for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.clients to labs_flowdesk_app;

create table labs_flowdesk.deals (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.deals enable row level security;
create policy isolate_workspace on labs_flowdesk.deals for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.deals to labs_flowdesk_app;

create table labs_flowdesk.projects (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.projects enable row level security;
create policy isolate_workspace on labs_flowdesk.projects for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.projects to labs_flowdesk_app;

create table labs_flowdesk.tasks (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.tasks enable row level security;
create policy isolate_workspace on labs_flowdesk.tasks for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.tasks to labs_flowdesk_app;

create table labs_flowdesk.contracts (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.contracts enable row level security;
create policy isolate_workspace on labs_flowdesk.contracts for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.contracts to labs_flowdesk_app;

create table labs_flowdesk.invoices (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.invoices enable row level security;
create policy isolate_workspace on labs_flowdesk.invoices for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.invoices to labs_flowdesk_app;

create table labs_flowdesk.payments (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.payments enable row level security;
create policy isolate_workspace on labs_flowdesk.payments for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.payments to labs_flowdesk_app;

create table labs_flowdesk.activity_logs (
 workspace text not null references labs_flowdesk.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_flowdesk.activity_logs enable row level security;
create policy isolate_workspace on labs_flowdesk.activity_logs for all to labs_flowdesk_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_flowdesk.activity_logs to labs_flowdesk_app;
commit;
