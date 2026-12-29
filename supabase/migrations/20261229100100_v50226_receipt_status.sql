begin;

-- Read the request receipt written atomically with the stock transaction.
create function keystock.receipt_status_v50226(p_request_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare tenant text; actor_id uuid; request_action text; succeeded boolean; permissions jsonb;
begin
  actor_id:=auth.uid();
  tenant:=public.keysuite_current_company_id();
  if actor_id is null or nullif(tenant,'') is null or public.keysuite_has_access() is not true then
    raise exception 'KeyStock permission required' using errcode='42501';
  end if;
  permissions:=keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()));
  if permissions->>'view_stock' is distinct from 'true' or permissions->>'receive_stock' is distinct from 'true' then
    raise exception 'KeyStock permission required' using errcode='42501';
  end if;
  if p_request_id is null then raise exception 'Request ID required' using errcode='22004'; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('keystock:'||tenant,0)) then return 'pending'; end if;
  select action,result->>'saved'='true' into request_action,succeeded from keystock.stock_requests
    where company_id=tenant and id=p_request_id and actor=actor_id;
  if found then
    if request_action='receive' and succeeded then return 'committed'; end if;
    return 'unknown';
  end if;
  -- The original request could still arrive. Reuse its ID and exact payload.
  return 'absent';
end $$;
revoke all on function keystock.receipt_status_v50226(uuid) from public,anon,authenticated;
grant execute on function keystock.receipt_status_v50226(uuid) to authenticated;

create function public.keysuite_receipt_status_v50226(p_request_id uuid) returns text
language sql security invoker set search_path='' as $$
  select keystock.receipt_status_v50226(p_request_id)
$$;
revoke all on function public.keysuite_receipt_status_v50226(uuid) from public,anon,authenticated;
grant execute on function public.keysuite_receipt_status_v50226(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
