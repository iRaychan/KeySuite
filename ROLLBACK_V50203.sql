-- Pair this rollback with the V5.02.02 frontend. Keep the spare revision
-- column and all historical rows, inventory corrections and audit entries.
begin;
alter function keystock.api(text,jsonb) rename to api_disabled_v50203;
revoke all on function keystock.api_disabled_v50203(text,jsonb) from public,anon,authenticated;
alter function keystock.api_before_v50203(text,jsonb) rename to api;
revoke all on function keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
-- Remove the disabled wrapper so a corrected migration can recreate it.
drop function keystock.api_disabled_v50203(text,jsonb);
notify pgrst,'reload schema';
commit;
