-- OPTIONAL, guarded API rollback only. No drops, deletes, or stock changes.
-- Keep numbers and sequence forever; never roll back sequence allocation.
-- Prefer reverting frontend assets only and retaining the new API. If any
-- loose or retained spare movements exist, this SQL aborts intentionally.
begin;
lock table keystock.spare_movements_v50117,keystock.spare_batches_v50117 in share row exclusive mode;
do $$ begin
 if exists(select 1 from keystock.spare_movements_v50117) or exists(select 1 from keystock.spare_batches_v50117) then
   raise exception 'Phase 003 spare transactions exist. Keep the V5.01.17 API and additive schema; reconcile through a forward fix';
 end if;
 if to_regprocedure('keystock.api_v50117_prior(text,jsonb)') is null then
  raise exception 'Expected V5.01.16 API alias is unavailable';
 end if;
end $$;
create or replace function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language sql security definer set search_path='' as $$ select keystock.api_v50117_prior(p_action,p) $$;
revoke all on function keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
notify pgrst,'reload schema';
commit;
