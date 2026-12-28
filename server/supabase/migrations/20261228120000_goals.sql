-- إشعارات الأهداف. المخطط goals ما ينفتح للعامة: الوصول من دالة jadwal بس.
create schema if not exists goals;
revoke all on schema goals from public;
-- الأجهزة: عنوان الإشعارات والفرق المختارة. ما نحفظ اسماً ولا حساباً ولا IP
create table goals.devices (token text primary key, keys text[] not null default '{}', on_ text[] not null default '{}', off_ text[] not null default '{}', seen timestamptz not null default now());
create index devices_keys on goals.devices using gin (keys);
create index devices_on on goals.devices using gin (on_);
create table goals.live (match text primary key, st jsonb not null, day date not null default current_date);
create table goals.tickets (id text primary key, token text not null, at timestamptz not null default now());
create table goals.kv (k text primary key, v jsonb not null, at timestamptz not null default now());
insert into goals.kv (k, v) values ('tick', to_jsonb(gen_random_uuid()::text || gen_random_uuid()::text)), ('lease', '0');
alter table goals.devices enable row level security;
alter table goals.live enable row level security;
alter table goals.tickets enable row level security;
alter table goals.kv enable row level security;
