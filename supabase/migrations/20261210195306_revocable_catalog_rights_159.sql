-- Applied by Supabase migration revocable_catalog_rights_159 (20261210195306).
-- Additive rollout; existing personal catalogs and legacy rights preserved until explicit cutover.
begin;
alter table public.user_access
 add column if not exists managed_catalogs boolean not null default false,
 add column if not exists walls_list_access boolean not null default false,
 add column if not exists ceiling_list_access boolean not null default false,
 add column if not exists items_list_access boolean not null default false,
 add column if not exists films_list_access boolean not null default false;


-- Serialize the cutover and legacy operations for the same owner/recipient.
-- Old clients cannot recreate a broad grant or copy over a managed workspace.
create or replace function public.aceil_lock_catalog_pair(p_owner uuid,p_recipient uuid)
returns void language sql volatile set search_path='' as $helper$
  select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text || ':' || p_recipient::text,0));
$helper$;
revoke all on function public.aceil_lock_catalog_pair(uuid,uuid) from public,anon,authenticated;
create or replace function public.aceil_assert_legacy_catalog_allowed(p_owner uuid,p_recipient uuid)
returns void language plpgsql security invoker set search_path='' as $helper$
begin
  perform public.aceil_lock_catalog_pair(p_owner,p_recipient);
  if exists(select 1 from public.user_access a where a.owner_id=p_owner and a.user_id=p_recipient and a.managed_catalogs) then
    raise exception 'Managed catalog: use independent shared-list rights' using errcode='42501';
  end if;
end;
$helper$;
revoke all on function public.aceil_assert_legacy_catalog_allowed(uuid,uuid) from public,anon,authenticated;
alter table public.user_access add constraint aceil_managed_no_broad_grant check (not managed_catalogs or nomenclature_access is not true);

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
 perform public.aceil_lock_catalog_pair(auth.uid(),p_user_id);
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
 select public.aceil_demo_has_access() and (p_owner_id=auth.uid() or exists (
   select 1 from public.user_access ua join public.profiles viewer on viewer.id=ua.user_id
   join public.profiles resource_owner on resource_owner.id=ua.owner_id
   where ua.user_id=auth.uid() and ua.owner_id=p_owner_id
   and viewer.is_active=true and resource_owner.is_active=true
   and ua.nomenclature_access=true and not ua.managed_catalogs
   and (ua.access_until is null or ua.access_until>now())
 ));
$$;


-- Metadata only: determine managed mode before restoring default lists.
create or replace function public.aceil_get_catalog_mode()
returns boolean language sql stable security definer set search_path='' as $mode$
 select case when public.aceil_demo_has_access() then exists(
   select 1 from public.user_access a where a.user_id=auth.uid() and a.managed_catalogs
 ) else null end
$mode$;
revoke all on function public.aceil_get_catalog_mode() from public,anon,authenticated;
grant execute on function public.aceil_get_catalog_mode() to authenticated;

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
  case when a.films_list_access and valid.allowed and f.data is not null then f.data end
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
-- Preserve existing RPC signatures and grants. Only their managed-pair write paths are blocked.
CREATE OR REPLACE FUNCTION public.aceil_replace_film_catalog(p_owner_id uuid, p_user_id uuid, p_expected_rev bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  source jsonb;
  previous jsonb;
  revision bigint;
  result bigint;
begin
  if not exists (
    select 1 from profiles
    where id = auth.uid() and is_active = true
  ) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from profiles
    where id = p_owner_id
      and app_role = 'owner'
      and is_active = true
  ) then
    raise exception 'Owner unavailable' using errcode = '42501';
  end if;

  if not (
    auth.uid() = p_owner_id
    or (
      auth.uid() = p_user_id
      and exists (
        select 1 from aceil_film_catalog_access
        where owner_id = p_owner_id and user_id = p_user_id
      )
    )
  ) then
    raise exception 'Catalog access denied' using errcode = '42501';
  end if;

  if p_user_id = p_owner_id or not exists (
    select 1 from profiles
    where id = p_user_id and app_role is distinct from 'owner'
  ) then
    raise exception 'Invalid recipient' using errcode = '22023';
  end if;

  perform public.aceil_assert_legacy_catalog_allowed(p_owner_id,p_user_id);

  select data into source
  from aceil_film_catalog
  where user_id = p_owner_id;

  if source is null then
    raise exception 'Save source catalog first' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_user_id::text, 0)
  );

  select data, rev into previous, revision
  from aceil_film_catalog
  where user_id = p_user_id
  for update;

  if coalesce(revision, 0) is distinct from p_expected_rev then
    raise exception 'film_catalog_conflict' using errcode = '40001';
  end if;

  insert into aceil_film_catalog_backup (
    user_id, data, replaced_by
  )
  values (
    p_user_id,
    coalesce(
      previous,
      '{
        "v":1,
        "custom":{
          "series":[],
          "colors":[],
          "reserved":[],
          "deleted":{},
          "descorLabellImported":true,
          "teqtumImported":true,
          "teqtumRev":5
        },
        "pricing":{}
      }'::jsonb
    ),
    auth.uid()
  )
  on conflict (user_id) do update
  set data = excluded.data,
      replaced_by = excluded.replaced_by,
      created_at = now();

  source := jsonb_set(
    source,
    '{custom,catalogReset}',
    to_jsonb(gen_random_uuid()::text),
    true
  );

  insert into aceil_film_catalog (user_id, data, rev)
  values (p_user_id, source, 1)
  on conflict (user_id) do update
  set data = excluded.data,
      rev = aceil_film_catalog.rev + 1,
      updated_at = now()
  returning rev into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_copy_wall_catalog(p_user_id uuid, p_mode text DEFAULT 'merge'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_admin uuid := auth.uid();
  v_mode text := lower(coalesce(p_mode, 'merge'));
  v_source jsonb := '[]'::jsonb;
  v_target jsonb := '[]'::jsonb;
  v_result jsonb := '[]'::jsonb;
  v_count integer := 0;
begin
  if not public.aceil_is_platform_admin() then
    raise exception 'admin access required';
  end if;

  if p_user_id is null or p_user_id = v_admin then
    raise exception 'invalid target user';
  end if;

  if v_mode not in ('merge', 'replace') then
    raise exception 'invalid copy mode';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = p_user_id
      and p.is_active = true
      and p.approval_status = 'approved'
  ) then
    raise exception 'target user must be approved and active';
  end if;

  perform public.aceil_assert_legacy_catalog_allowed(v_admin,p_user_id);

  v_source := public.aceil_wall_catalog_json(v_admin);
  v_target := public.aceil_wall_catalog_json(p_user_id);

  if v_mode = 'replace' then
    v_result := v_source;
  else
    with combined as (
      select
        e.value as item,
        0 as source_order,
        e.ord::bigint as ord,
        lower(
          regexp_replace(
            trim(e.value ->> 'name'),
            '[[:space:]]+',
            ' ',
            'g'
          )
        ) as normalized_name
      from jsonb_array_elements(v_target)
        with ordinality e(value, ord)

      union all

      select
        e.value,
        1,
        e.ord::bigint,
        lower(
          regexp_replace(
            trim(e.value ->> 'name'),
            '[[:space:]]+',
            ' ',
            'g'
          )
        )
      from jsonb_array_elements(v_source)
        with ordinality e(value, ord)
    ),
    ranked as (
      select
        item,
        source_order,
        ord,
        row_number() over (
          partition by normalized_name
          order by source_order, ord
        ) as rn
      from combined
      where coalesce(normalized_name, '') <> ''
    )
    select coalesce(
      jsonb_agg(item order by source_order, ord),
      '[]'::jsonb
    )
    into v_result
    from ranked
    where rn = 1;
  end if;

  insert into public.nomenclature(
    user_id,
    items,
    groups,
    wall_presets,
    light_types,
    updated_at
  )
  values(
    p_user_id,
    '[]'::jsonb,
    '[]'::jsonb,
    v_result,
    '[]'::jsonb,
    now()
  )
  on conflict(user_id) do update
  set wall_presets = excluded.wall_presets,
      updated_at = now();

  delete from public.wall_presets
  where user_id = p_user_id;

  insert into public.wall_presets(
    user_id,
    name,
    color,
    sort_order
  )
  select
    p_user_id,
    trim(e.value ->> 'name'),
    coalesce(
      nullif(trim(e.value ->> 'color'), ''),
      '#f97316'
    ),
    (e.ord - 1)::integer
  from jsonb_array_elements(v_result)
    with ordinality e(value, ord)
  where coalesce(trim(e.value ->> 'name'), '') <> '';

  if v_mode = 'replace' then
    update public.user_workspaces
    set wall_catalog_revision = clock_timestamp(),
        updated_at = now()
    where user_id = p_user_id;
  end if;

  select jsonb_array_length(v_result)
  into v_count;

  return jsonb_build_object(
    'ok', true,
    'mode', v_mode,
    'count', v_count,
    'user_id', p_user_id
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_initialize_user_workspace(p_user_id uuid, p_copy_template boolean DEFAULT false, p_overwrite boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_admin uuid := auth.uid();
  v_source public.nomenclature%rowtype;
  v_has_workspace boolean := false;
  v_has_data boolean := false;
begin
  if not public.aceil_is_platform_admin() then
    raise exception 'admin access required';
  end if;
  if p_user_id is null or p_user_id=v_admin then
    raise exception 'invalid target user';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id=p_user_id and p.is_active=true and p.approval_status='approved'
  ) then
    raise exception 'target user must be approved and active';
  end if;

  if p_copy_template or p_overwrite then
    perform public.aceil_assert_legacy_catalog_allowed(v_admin,p_user_id);
  end if;

  select exists(select 1 from public.user_workspaces w where w.user_id=p_user_id)
    into v_has_workspace;
  if v_has_workspace and not p_overwrite then
    return jsonb_build_object('ok',true,'unchanged',true,'reason','already_initialized');
  end if;

  select exists(
    select 1 from public.nomenclature n
    where n.user_id=p_user_id
      and (jsonb_array_length(coalesce(n.items,'[]'::jsonb))>0
        or jsonb_array_length(coalesce(n.groups,'[]'::jsonb))>0
        or jsonb_array_length(coalesce(n.wall_presets,'[]'::jsonb))>0
        or jsonb_array_length(coalesce(n.light_types,'[]'::jsonb))>0)
  ) or exists(select 1 from public.wall_presets wp where wp.user_id=p_user_id)
  into v_has_data;

  if v_has_data and not p_overwrite then
    insert into public.user_workspaces(user_id,copied_template,template_source_user_id)
    values(p_user_id,false,null)
    on conflict(user_id) do nothing;
    return jsonb_build_object('ok',true,'unchanged',true,'reason','existing_user_data_preserved');
  end if;

  -- A genuinely new, empty workspace starts with independent lists all OFF.
  -- Existing workspace/legacy grants are not silently converted.
  if not p_copy_template and not p_overwrite and not v_has_data and not v_has_workspace
     and exists(select 1 from public.profiles p where p.id=v_admin and p.app_role='owner') then
    perform public.aceil_lock_catalog_pair(v_admin,p_user_id);
    insert into public.user_access(owner_id,user_id,managed_catalogs) values(v_admin,p_user_id,true)
    on conflict(owner_id,user_id) do nothing;
  end if;

  if p_copy_template then
    select * into v_source from public.nomenclature where user_id=v_admin;
    if not found then raise exception 'admin template nomenclature not found'; end if;

    insert into public.nomenclature(user_id,items,groups,wall_presets,light_types,updated_at)
    values(p_user_id,coalesce(v_source.items,'[]'::jsonb),coalesce(v_source.groups,'[]'::jsonb),
           coalesce(v_source.wall_presets,'[]'::jsonb),coalesce(v_source.light_types,'[]'::jsonb),now())
    on conflict(user_id) do update set
      items=excluded.items,groups=excluded.groups,wall_presets=excluded.wall_presets,
      light_types=excluded.light_types,updated_at=now();

    delete from public.wall_presets where user_id=p_user_id;
    insert into public.wall_presets(user_id,name,color,sort_order)
    select p_user_id,name,color,sort_order
    from public.wall_presets where user_id=v_admin
    order by sort_order,created_at;
  else
    insert into public.nomenclature(user_id,items,groups,wall_presets,light_types,updated_at)
    values(p_user_id,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,now())
    on conflict(user_id) do nothing;
    if p_overwrite then
      update public.nomenclature set items='[]'::jsonb,groups='[]'::jsonb,
        wall_presets='[]'::jsonb,light_types='[]'::jsonb,updated_at=now()
      where user_id=p_user_id;
      delete from public.wall_presets where user_id=p_user_id;
    end if;
  end if;

  insert into public.user_workspaces(user_id,template_source_user_id,copied_template,initialized_at,updated_at)
  values(p_user_id,case when p_copy_template then v_admin else null end,p_copy_template,now(),now())
  on conflict(user_id) do update set
    template_source_user_id=excluded.template_source_user_id,
    copied_template=excluded.copied_template,
    initialized_at=now(),updated_at=now();

  return jsonb_build_object('ok',true,'copied',p_copy_template,'user_id',p_user_id);
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_film_catalog_access(p_user_id uuid, p_value boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not exists (
    select 1 from profiles
    where id = auth.uid()
      and app_role = 'owner'
      and is_active = true
  ) then
    raise exception 'Owner access required' using errcode = '42501';
  end if;

  if p_user_id = auth.uid() or not exists (
    select 1 from profiles
    where id = p_user_id and app_role is distinct from 'owner'
  ) then
    raise exception 'Invalid recipient' using errcode = '22023';
  end if;

  perform public.aceil_assert_legacy_catalog_allowed(auth.uid(),p_user_id);

  if p_value then
    insert into aceil_film_catalog_access (owner_id, user_id)
    values (auth.uid(), p_user_id)
    on conflict do nothing;
  else
    delete from aceil_film_catalog_access
    where owner_id = auth.uid() and user_id = p_user_id;
  end if;

  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_user_access(p_user_id uuid, p_field text, p_value boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_owner uuid := auth.uid();
begin

    -- Викликати може тільки активний owner
    if v_owner is null or not exists (
        select 1
        from public.profiles p
        where p.id = v_owner
          and p.app_role = 'owner'
          and p.is_active = true
    ) then
        raise exception 'owner access required';
    end if;


    -- Owner не може заблокувати сам себе
    if p_user_id = v_owner
       and p_field = 'is_active'
    then
        raise exception 'owner cannot block own account';
    end if;


    -- Активність користувача
    if p_field = 'is_active' then

        update public.profiles
        set is_active = p_value
        where id = p_user_id
          and app_role <> 'owner';

        return found;
    end if;


    -- Дозволені права
    if p_field not in (
        'nomenclature_access',
        'projects_access',
        'projects_edit'
    ) then
        raise exception 'unsupported access field';
    end if;


    if p_field = 'nomenclature_access' then
        perform public.aceil_assert_legacy_catalog_allowed(v_owner,p_user_id);
    end if;

    -- Створюємо user_access, якщо запису ще немає
    insert into public.user_access (
        owner_id,
        user_id
    )
    values (
        v_owner,
        p_user_id
    )
    on conflict (owner_id, user_id)
    do nothing;


    -- НОМЕНКЛАТУРА
    if p_field = 'nomenclature_access' then

        update public.user_access
        set
            nomenclature_access = p_value,
            updated_at = now()
        where owner_id = v_owner
          and user_id = p_user_id;


    -- ПРОЄКТИ
    elsif p_field = 'projects_access' then

        update public.user_access
        set
            projects_access = p_value,

            -- Якщо даємо доступ до "Мої проєкти",
            -- за замовчуванням даємо ВСІ проєкти owner
            projects_scope =
                case
                    when p_value then 'all'
                    else projects_scope
                end,

            updated_at = now()

        where owner_id = v_owner
          and user_id = p_user_id;


    -- РЕДАГУВАННЯ ПРОЄКТІВ
    elsif p_field = 'projects_edit' then

        update public.user_access
        set
            projects_edit = p_value,
            updated_at = now()
        where owner_id = v_owner
          and user_id = p_user_id;

    end if;


    return true;

end;
$function$;

commit;
