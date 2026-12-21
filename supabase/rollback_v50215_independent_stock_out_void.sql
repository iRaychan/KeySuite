begin;
set local lock_timeout = '5s';

do $rollback$
declare
  target regprocedure := 'public.keysuite_void_stock_movement_v50215(uuid,integer,uuid)'::regprocedure;
  installed pg_catalog.pg_proc%rowtype;
  original text;
  corrected_branch text;
  phase01_branch constant text := $old$    and (x.return_of=e.id or (x.recorded_at>=e.recorded_at and (
      x.source_id in(e.source_id,e.destination_id) or x.destination_id in(e.source_id,e.destination_id)
    )))$old$;
begin
  select * into strict installed from pg_catalog.pg_proc where oid=target;
  if md5(installed.prosrc)<>'b972d5642c0f780b701306d3c105a73b'
  then raise exception 'Unexpected Phase 02 Stock Movement Void function'; end if;

  corrected_branch := substring(installed.prosrc from
    '    and \(x\.return_of=e\.id or x\.reverses_void_id=e\.id.*?(?=\n  \) then raise exception)');
  original := pg_get_functiondef(target);
  if corrected_branch is null
    or md5(replace(installed.prosrc,corrected_branch,phase01_branch))<>'1f2dc4d0bfb61c44af240abf00c1724d'
  then raise exception 'Unable to verify the restored Phase 01 source'; end if;

  execute replace(original,corrected_branch,phase01_branch);
  if not exists (
    select 1 from pg_catalog.pg_proc p where p.oid=target
      and md5(p.prosrc)='1f2dc4d0bfb61c44af240abf00c1724d'
      and p.proowner=installed.proowner and p.proacl is not distinct from installed.proacl
      and p.prosecdef=installed.prosecdef and p.proconfig is not distinct from installed.proconfig
  ) then raise exception 'Phase 01 function or privileges differ after rollback'; end if;
end
$rollback$;

commit;
