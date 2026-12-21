begin;
set local lock_timeout = '5s';

do $migration$
declare
  target regprocedure := 'public.keysuite_void_stock_movement_v50215(uuid,integer,uuid)'::regprocedure;
  installed pg_catalog.pg_proc%rowtype;
  original text;
  old_check constant text := $old$    and (x.return_of=e.id or (x.recorded_at>=e.recorded_at and (
      x.source_id in(e.source_id,e.destination_id) or x.destination_id in(e.source_id,e.destination_id)
    )))$old$;
  new_check constant text := $new$    and (x.return_of=e.id or x.reverses_void_id=e.id
      or lower(trim(x.reference)) in (e.id::text,e.request_id::text)
      or (x.recorded_at>=e.recorded_at and (
        x.source_id in(e.source_id,e.destination_id) or x.destination_id in(e.source_id,e.destination_id)
      ) and not coalesce((
        e.kind='issue' and x.kind='issue' and x.source_id=e.source_id and x.item_key=e.item_key
        and e.destination_id is null and x.destination_id is null
        and e.reservation_id is null and x.reservation_id is null
        and x.return_of is null and x.reverses_void_id is null
        and not exists (
          select 1 from unnest(e.serials) original_serial
          join unnest(x.serials) later_serial on lower(trim(original_serial))=lower(trim(later_serial))
        )
      ),false)))$new$;
begin
  select * into strict installed from pg_catalog.pg_proc where oid=target;
  original := pg_get_functiondef(target);
  if md5(installed.prosrc)<>'1f2dc4d0bfb61c44af240abf00c1724d'
    or not installed.prosecdef or has_function_privilege('anon',target,'EXECUTE')
    or not has_function_privilege('authenticated',target,'EXECUTE')
    or length(original)-length(replace(original,old_check,''))<>length(old_check)
  then raise exception 'Unexpected Phase 01 Stock Movement Void function'; end if;

  execute replace(original,old_check,new_check);
  if not exists (
    select 1 from pg_catalog.pg_proc p where p.oid=target
      and p.prosrc=replace(installed.prosrc,old_check,new_check)
      and p.proowner=installed.proowner and p.proacl is not distinct from installed.proacl
      and p.prosecdef=installed.prosecdef and p.proconfig is not distinct from installed.proconfig
  ) then raise exception 'Stock Movement Void function or privileges differ after replacement'; end if;
end
$migration$;

commit;
