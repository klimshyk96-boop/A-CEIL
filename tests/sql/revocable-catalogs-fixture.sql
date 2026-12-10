-- Fresh disposable PostgreSQL only. No production endpoints, credentials or rows.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
create table public.profiles(
 id uuid primary key,app_role text not null,is_active boolean not null default true,
 approval_status text not null default 'approved',demo_enabled boolean not null default false,
 demo_expires_at timestamptz);
create table public.user_access(
 owner_id uuid not null references public.profiles(id),user_id uuid not null references public.profiles(id),
 nomenclature_access boolean not null default false,projects_access boolean not null default false,
 projects_edit boolean not null default false,projects_scope text not null default 'none',
 access_until timestamptz,updated_at timestamptz not null default now(),primary key(owner_id,user_id));
create table public.nomenclature(
 user_id uuid primary key references public.profiles(id),items jsonb,groups jsonb,wall_presets jsonb,light_types jsonb,
 updated_at timestamptz default now());
create table public.wall_presets(
 id uuid primary key default gen_random_uuid(),user_id uuid references public.profiles(id),name text,color text,sort_order int,created_at timestamptz default now());
create table public.aceil_film_catalog(
 user_id uuid primary key references public.profiles(id),data jsonb not null,rev bigint not null default 0,updated_at timestamptz default now());
create table public.aceil_film_catalog_access(
 owner_id uuid references public.profiles(id),user_id uuid references public.profiles(id),primary key(owner_id,user_id));
create table public.aceil_film_catalog_backup(
 user_id uuid primary key references public.profiles(id),data jsonb not null,replaced_by uuid,created_at timestamptz default now());
create table public.user_workspaces(
 user_id uuid primary key references public.profiles(id),template_source_user_id uuid,copied_template boolean default false,
 wall_catalog_revision timestamptz,initialized_at timestamptz default now(),updated_at timestamptz default now());
-- Auth and RLS mirror the relevant observed production contract.
create function public.aceil_demo_has_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_active and p.approval_status='approved' and
 (not p.demo_enabled or p.demo_expires_at>now()));
$$;
create function public.aceil_is_platform_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and is_active and app_role in ('owner','admin'));
$$;
create function public.can_access_nomenclature(p_owner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.aceil_demo_has_access() and (p_owner_id=auth.uid() or exists(select 1 from public.user_access a where a.owner_id=p_owner_id and a.user_id=auth.uid() and a.nomenclature_access));
$$;
create function public.aceil_wall_catalog_json(p_user_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select n.wall_presets from public.nomenclature n where n.user_id=p_user_id and public.aceil_demo_has_access() and (public.aceil_is_platform_admin() or public.can_access_nomenclature(p_user_id))),'[]'::jsonb)
$$;
alter table public.user_access enable row level security;
alter table public.profiles enable row level security;
alter table public.nomenclature enable row level security;
alter table public.wall_presets enable row level security;
alter table public.aceil_film_catalog enable row level security;
alter table public.aceil_film_catalog_access enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated using(id=auth.uid());
create policy nomenclature_select on public.nomenclature for select to authenticated using(public.can_access_nomenclature(user_id));
create policy nomenclature_own_update on public.nomenclature for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy active_demo_guard on public.nomenclature as restrictive for all to authenticated using(public.aceil_demo_has_access()) with check(public.aceil_demo_has_access());
create policy wall_own on public.wall_presets for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update,delete on public.nomenclature,public.wall_presets,public.user_access to authenticated;
grant select on public.profiles to authenticated;
revoke all on public.aceil_film_catalog,public.aceil_film_catalog_access,public.aceil_film_catalog_backup from anon,authenticated;
-- Fixed, invented identities. Never use real account UUIDs.
insert into public.profiles(id,app_role,demo_enabled,demo_expires_at) values
 ('00000000-0000-0000-0000-000000000001','owner',false,null),
 ('00000000-0000-0000-0000-000000000002','user',false,null),
 ('00000000-0000-0000-0000-000000000003','user',false,null),
 ('00000000-0000-0000-0000-000000000004','user',true,now()-interval '1 hour'),
 ('00000000-0000-0000-0000-000000000005','owner',false,null);
insert into public.nomenclature(user_id,items,groups,wall_presets,light_types) values
 ('00000000-0000-0000-0000-000000000001','[{"id":"private-owner-item","price":550}]','[{"id":"g1"}]','["Shadow",{"name":"shadow","color":"#000000"}]','[{"id":"ce1","label":"Camera"}]'),
 ('00000000-0000-0000-0000-000000000002','[{"id":"own","price":75}]','[]','["Personal"]','[{"id":"personal"}]');
insert into public.wall_presets(user_id,name,color,sort_order) values
 ('00000000-0000-0000-0000-000000000001','Shadow','#ffffff',0),
 ('00000000-0000-0000-0000-000000000001','Cornice','#112233',1);
insert into public.aceil_film_catalog(user_id,data,rev) values
 ('00000000-0000-0000-0000-000000000001','{"v":1,"custom":{"series":[],"colors":[]},"pricing":{"premium":{"rates":{"mat":{"narrow":499}}}}}',7),
 ('00000000-0000-0000-0000-000000000002','{"v":1,"custom":{"series":[{"id":"own"}],"colors":[]},"pricing":{}}',3);
insert into public.user_access(owner_id,user_id,nomenclature_access,projects_access,projects_edit,projects_scope) values
 ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',true,true,false,'selected');
insert into public.aceil_film_catalog_access(owner_id,user_id) values
 ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
