-- REVIEW ONLY: do not apply until client selection integration and staged DB tests pass.
-- Create the final migration with the Supabase CLI after the full cutover is verified.
begin;
alter table public.user_access
 add column if not exists managed_catalogs boolean not null default false,
 add column if not exists walls_list_access boolean not null default false,
 add column if not exists ceiling_list_access boolean not null default false,
 add column if not exists items_list_access boolean not null default false,
 add column if not exists films_list_access boolean not null default false;

-- The existing own-workspace tables are never overwritten by granting/revoking a list.
-- Existing legacy grants remain unchanged until the owner explicitly uses a new switch.
create or replace function public.aceil_admin_catalog_rights()
returns table(user_id uuid,managed_catalogs boolean,walls_list_access boolean,ceiling_list_access boolean,items_list_access boolean,films_list_access boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.aceil_demo_has_access() or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.app_role='owner') then
  raise exception 'Owner access required' using errcode='42501';
 end if;
 return query select p.id,coalesce(a.managed_catalogs,false),case when a.managed_catalogs then a.walls_list_access else coalesce(a.nomenclature_access,false) end,
  case when a.managed_catalogs then a.ceiling_list_access else coalesce(a.nomenclature_access,false) end,
  case when a.managed_catalogs then a.items_list_access else coalesce(a.nomenclature_access,false) end,
  case when a.managed_catalogs then a.films_list_access else exists(select 1 from public.aceil_film_catalog_access f where f.owner_id=auth.uid() and f.user_id=p.id) end
 from public.profiles p left join public.user_access a on a.owner_id=auth.uid() and a.user_id=p.id
 where p.id<>auth.uid() and p.app_role is distinct from 'owner';
end; $$;

create or replace function public.aceil_admin_set_catalog_right(p_user_id uuid,p_kind text,p_value boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.aceil_demo_has_access() or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.app_role='owner') then
  raise exception 'Owner access required' using errcode='42501';
 end if;
 if p_value is null or p_kind is null or p_kind not in ('walls','ceiling','items','films') or p_user_id is null or p_user_id=auth.uid()
   or not exists(select 1 from public.profiles p where p.id=p_user_id and p.app_role is distinct from 'owner' and p.approval_status='approved') then
  raise exception 'Invalid catalog right or recipient' using errcode='22023';
 end if;
 insert into public.user_access(owner_id,user_id) values(auth.uid(),p_user_id)
 on conflict(owner_id,user_id) do nothing;
 -- Disable legacy broad access/copy grant for this owner-recipient pair at explicit cutover.
 -- Never remove existing independent copies, personal rows, or project snapshots.
 update public.user_access a set managed_catalogs=true,
  walls_list_access=case when p_kind='walls' then p_value when a.managed_catalogs then a.walls_list_access else coalesce(a.nomenclature_access,false) end,
  ceiling_list_access=case when p_kind='ceiling' then p_value when a.managed_catalogs then a.ceiling_list_access else coalesce(a.nomenclature_access,false) end,
  items_list_access=case when p_kind='items' then p_value when a.managed_catalogs then a.items_list_access else coalesce(a.nomenclature_access,false) end,
  films_list_access=case when p_kind='films' then p_value when a.managed_catalogs then a.films_list_access else exists(select 1 from public.aceil_film_catalog_access f where f.owner_id=auth.uid() and f.user_id=p_user_id) end,
  nomenclature_access=false,updated_at=now()
 where a.owner_id=auth.uid() and a.user_id=p_user_id;
 delete from public.aceil_film_catalog_access a where a.owner_id=auth.uid() and a.user_id=p_user_id;
 return true;
end; $$;

-- Do not let a broad legacy RLS read expose walls/ceiling if only items is granted.
-- Owner reads and legacy recipients not explicitly converted are unchanged.
create or replace function public.can_access_nomenclature(p_owner_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select p_owner_id=auth.uid() or exists (
   select 1 from public.user_access ua join public.profiles viewer on viewer.id=ua.user_id
   join public.profiles resource_owner on resource_owner.id=ua.owner_id
   where ua.user_id=auth.uid() and ua.owner_id=p_owner_id
   and viewer.is_active=true and resource_owner.is_active=true
   and ua.nomenclature_access=true and not ua.managed_catalogs
   and (ua.access_until is null or ua.access_until>now())
 );
$$;

-- One atomic, current, online snapshot. No caller-supplied owner or recipient ID.
-- A revoked/expired section is NULL, not a previous copy or an empty fallback catalog.
create or replace function public.aceil_get_managed_catalogs()
returns table(owner_id uuid,managed boolean,walls jsonb,ceiling jsonb,items jsonb,films jsonb)
language sql stable security definer set search_path='' as $$
 select a.owner_id,true,
  case when a.walls_list_access and valid.allowed then
    coalesce((
      select jsonb_agg(z.item order by z.source_order,z.ord)
      from (
        select distinct on (lower(regexp_replace(trim(q.name),'[[:space:]]+',' ','g')))
          jsonb_build_object('name',trim(q.name),'color',coalesce(nullif(trim(q.color),''),'#f97316')) as item,
          q.source_order,q.ord
        from (
          select case when jsonb_typeof(j.value)='string' then j.value #>> '{}' else j.value->>'name' end as name,
            j.value->>'color' as color,0 as source_order,j.ord::bigint as ord
          from jsonb_array_elements(case when jsonb_typeof(n.wall_presets)='array' then n.wall_presets else '[]'::jsonb end)
            with ordinality j(value,ord)
          union all
          select w.name,w.color,1,coalesce(w.sort_order,0)::bigint
          from public.wall_presets w where w.user_id=a.owner_id
        ) q
        where coalesce(trim(q.name),'')<>''
        order by lower(regexp_replace(trim(q.name),'[[:space:]]+',' ','g')),q.source_order,q.ord
      ) z
    ),'[]'::jsonb) end,
  case when a.ceiling_list_access and valid.allowed then coalesce(n.light_types,'[]'::jsonb) end,
  case when a.items_list_access and valid.allowed then jsonb_build_object('items',coalesce(n.items,'[]'::jsonb),'groups',coalesce(n.groups,'[]'::jsonb)) end,
  case when a.films_list_access and valid.allowed then coalesce(f.data,'{"v":1,"custom":{},"pricing":{}}'::jsonb) end
 from public.user_access a
 join public.profiles o on o.id=a.owner_id
 left join public.nomenclature n on n.user_id=a.owner_id
 left join public.aceil_film_catalog f on f.user_id=a.owner_id
 cross join lateral (select o.app_role='owner' and o.is_active and o.approval_status='approved'
  and (a.access_until is null or a.access_until>now()) as allowed) valid
 where a.user_id=auth.uid() and a.managed_catalogs and public.aceil_demo_has_access()
 order by a.owner_id;
$$;
revoke all on function public.aceil_admin_catalog_rights() from public,anon,authenticated;
revoke all on function public.aceil_admin_set_catalog_right(uuid,text,boolean) from public,anon,authenticated;
revoke all on function public.aceil_get_managed_catalogs() from public,anon,authenticated;
grant execute on function public.aceil_admin_catalog_rights() to authenticated;
grant execute on function public.aceil_admin_set_catalog_right(uuid,text,boolean) to authenticated;
grant execute on function public.aceil_get_managed_catalogs() to authenticated;
commit;
