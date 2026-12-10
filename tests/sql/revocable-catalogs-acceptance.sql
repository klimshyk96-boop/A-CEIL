-- Run after fixture and exact draft migration on a disposable database.
\set ON_ERROR_STOP on
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $test$
declare r record;
begin
 select * into r from public.aceil_admin_catalog_rights() where user_id='00000000-0000-0000-0000-000000000002';
 assert not r.managed_catalogs and r.walls_list_access and r.ceiling_list_access and r.items_list_access and r.films_list_access,'legacy rights visible';
 assert public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','walls',false);
 select * into r from public.aceil_admin_catalog_rights() where user_id='00000000-0000-0000-0000-000000000002';
 assert r.managed_catalogs and not r.walls_list_access and r.ceiling_list_access and r.items_list_access and r.films_list_access,'first toggle preserves other scopes';
 perform public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','ceiling',false);
 perform public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','items',false);
 perform public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','films',false);
 begin
   perform public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000005','walls',true);
   raise exception 'owner target unexpectedly accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','projects',true);
   raise exception 'invalid kind unexpectedly accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.admin_set_user_access('00000000-0000-0000-0000-000000000002','nomenclature_access',true);
   raise exception 'legacy broad grant bypass';
 exception when insufficient_privilege then null; end;
 begin
   perform public.admin_set_film_catalog_access('00000000-0000-0000-0000-000000000002',true);
   raise exception 'legacy film grant bypass';
 exception when insufficient_privilege then null; end;
 begin
   perform public.aceil_replace_film_catalog('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',3);
   raise exception 'legacy film copy bypass';
 exception when insufficient_privilege then null; end;
 begin
   perform public.admin_copy_wall_catalog('00000000-0000-0000-0000-000000000002','replace');
   raise exception 'legacy wall copy bypass';
 exception when insufficient_privilege then null; end;
 begin
   perform public.admin_initialize_user_workspace('00000000-0000-0000-0000-000000000002',true,true);
   raise exception 'legacy workspace copy bypass';
 exception when insufficient_privilege then null; end;
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $test$
declare r record;
begin
 select * into r from public.aceil_get_managed_catalogs();
 assert r.managed and r.walls is null and r.ceiling is null and r.items is null and r.films is null,'all-off sections';
 assert public.aceil_get_catalog_mode() is true,'managed metadata available independently';
 assert not public.can_access_nomenclature('00000000-0000-0000-0000-000000000001'),'raw owner access denied';
 assert not exists(select 1 from public.nomenclature where user_id='00000000-0000-0000-0000-000000000001'),'RLS denies owner row';
 assert (select items->0->>'id' from public.nomenclature where user_id=auth.uid())='own','personal row preserved';
 begin
   perform public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000003','items',true);
   raise exception 'recipient can change rights';
 exception when insufficient_privilege then null; end;
 begin
   perform public.aceil_admin_catalog_rights();
   raise exception 'recipient can read owner administration';
 exception when insufficient_privilege then null; end;
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','walls',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $test$
declare r record;
begin
 select * into r from public.aceil_get_managed_catalogs();
 assert jsonb_array_length(r.walls)=2 and r.ceiling is null and r.items is null and r.films is null,'walls only, deduplicated';
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','walls',false);
select public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','ceiling',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $test$
declare r record;
begin
 select * into r from public.aceil_get_managed_catalogs();
 assert r.ceiling->0->>'id'='ce1' and r.walls is null and r.items is null and r.films is null,'ceiling only';
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','ceiling',false);
select public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','items',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $test$
declare r record;
begin
 select * into r from public.aceil_get_managed_catalogs();
 assert r.items->'items'->0->>'id'='private-owner-item' and r.walls is null and r.ceiling is null and r.films is null,'items only';
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','items',false);
select public.aceil_admin_set_catalog_right('00000000-0000-0000-0000-000000000002','films',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $test$
declare r record;
begin
 select * into r from public.aceil_get_managed_catalogs();
 assert r.films#>>'{pricing,premium,rates,mat,narrow}'='499' and r.walls is null and r.ceiling is null and r.items is null,'films only';
end $test$;
reset role;
do $test$
begin
 assert (select projects_access and not projects_edit and projects_scope='selected' from public.user_access where user_id='00000000-0000-0000-0000-000000000002'),'project rights unchanged';
 assert not exists(select 1 from public.aceil_film_catalog_access where user_id='00000000-0000-0000-0000-000000000002'),'legacy copy grant removed';
 assert (select data#>>'{custom,series,0,id}' from public.aceil_film_catalog where user_id='00000000-0000-0000-0000-000000000002')='own','personal film untouched';
end $test$;
update public.user_access set access_until=now()-interval '1 minute' where user_id='00000000-0000-0000-0000-000000000002';
insert into public.user_access(owner_id,user_id,managed_catalogs,walls_list_access) values
 ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000004',true,true);
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $test$
declare r record;
begin
 select * into r from public.aceil_get_managed_catalogs();
 assert r.managed and r.walls is null and r.ceiling is null and r.items is null and r.films is null,'expired grant returns no catalogs';
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $test$
begin assert not exists(select 1 from public.aceil_get_managed_catalogs()),'expired demo'; assert public.aceil_get_catalog_mode() is null,'inactive mode denied'; end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $test$
begin assert not exists(select 1 from public.aceil_get_managed_catalogs()),'unrelated user'; assert public.aceil_get_catalog_mode() is false,'unmanaged legacy mode'; end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.admin_initialize_user_workspace('00000000-0000-0000-0000-000000000003',false,false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $test$
declare r record;
begin select * into r from public.aceil_get_managed_catalogs(); assert public.aceil_get_catalog_mode() is true and r.managed and r.walls is null and r.ceiling is null and r.items is null and r.films is null,'new workspace all OFF'; end $test$;
reset role;
do $test$
begin
 assert not has_function_privilege('anon','public.aceil_get_managed_catalogs()','execute'),'anon denied';
 assert not has_function_privilege('authenticated','public.aceil_lock_catalog_pair(uuid,uuid)','execute'),'internal lock denied';
 assert not has_function_privilege('authenticated','public.aceil_assert_legacy_catalog_allowed(uuid,uuid)','execute'),'internal guard denied';
end $test$;
select 'PASS revocable catalog migration, independent rights, RLS, legacy guards, expiry and personal data preservation' as result;
