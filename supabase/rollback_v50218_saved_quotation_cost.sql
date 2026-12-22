-- Use only with separate approval. Restoring the previous API also restores
-- its previous response format, which included raw costing in documents.
begin;
set local lock_timeout = '5s';

do $rollback$
declare entry record; privilege record; signature text; raw_name text;
begin
  if not exists(select 1 from keystock.quote_rpc_baseline_v50218) then
    raise exception 'No stored quotation API baseline';
  end if;
  for entry in select * from keystock.quote_rpc_baseline_v50218 loop
    raw_name:=entry.function_name||'_raw_v50218';
    if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where p.oid=entry.original_oid and n.nspname='keystock' and p.proname=raw_name) then
      raise exception 'Quotation API baseline has drifted: %',entry.function_name;
    end if;
    signature:=format('%I(%s)',entry.function_name,entry.identity_args);
    execute format('drop function public.%s restrict',signature);
    execute format('alter function keystock.%I(%s) rename to %I',raw_name,entry.identity_args,entry.function_name);
    execute format('alter function keystock.%s set schema public',signature);
    execute format('revoke execute on function public.%s from public,anon,authenticated,service_role',signature);
    for privilege in select * from aclexplode(entry.original_acl) where privilege_type='EXECUTE' loop
      execute format('grant execute on function public.%s to %s%s',signature,
        case when privilege.grantee=0 then 'PUBLIC' else quote_ident(pg_get_userbyid(privilege.grantee)) end,
        case when privilege.is_grantable then ' with grant option' else '' end);
    end loop;
  end loop;
end $rollback$;

drop function public.keysuite_quote_item_cost_v50218(text,text,integer);
drop function keystock.quote_restore_evidence_v50218(jsonb);
drop function keystock.quote_cost_scope_v50218(jsonb,text);
drop function keystock.quote_public_document_v50218(jsonb);
drop function keystock.quote_public_value_v50218(jsonb,boolean);
drop function keystock.quote_source_v50218(jsonb);
drop table keystock.quote_rpc_baseline_v50218;
notify pgrst,'reload schema';
commit;
