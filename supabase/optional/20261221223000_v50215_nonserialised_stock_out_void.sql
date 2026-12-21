begin;
set local lock_timeout = '5s';

do $migration$
declare
  target regprocedure := 'public.keysuite_void_stock_movement_v50215(uuid,integer,uuid)'::regprocedure;
  installed pg_catalog.pg_proc%rowtype;
  original text;
  old_check constant text := $old$        and not exists (
          select 1 from unnest(e.serials) original_serial
          join unnest(x.serials) later_serial on lower(trim(original_serial))=lower(trim(later_serial))
        )$old$;
  new_check constant text := $new$        and (not exists (
          select 1 from unnest(e.serials) original_serial
          join unnest(x.serials) later_serial on lower(trim(original_serial))=lower(trim(later_serial))
        ) or exists (
          select 1
          from keystock.positions p
          join keystock.lots l on l.company_id=p.company_id and l.id=p.lot_id
          where p.company_id=c and p.id=e.source_id and l.serialised is false
            and not exists (
              select 1 from keystock.serial_units u
              where u.company_id=l.company_id and u.lot_id=l.id
            )
        ))$new$;
begin
  select * into strict installed from pg_catalog.pg_proc where oid=target;
  original := pg_get_functiondef(target);
  if md5(installed.prosrc)<>'b972d5642c0f780b701306d3c105a73b'
    or not installed.prosecdef or has_function_privilege('anon',target,'EXECUTE')
    or not has_function_privilege('authenticated',target,'EXECUTE')
    or length(original)-length(replace(original,old_check,''))<>length(old_check)
  then raise exception 'Unexpected Phase 02 Stock Movement Void function'; end if;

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
