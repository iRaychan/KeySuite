-- Phase 002: cancel the selected remaining stock position, not its entire receipt lot.
-- The existing keystock.api authorizes delete_stock_batch, serializes company writes
-- with its advisory transaction lock, and deduplicates stock_requests.
begin;
create or replace function keystock.cancel_batch_v50115(c text,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare pos keystock.positions%rowtype; lot keystock.lots%rowtype;
  event_id uuid; names text[]; why text; req uuid; dependency record;
  net_qty numeric; receipt_delta numeric; opening_qty numeric:=0; model_key text;
  current_model_total numeric; current_model_reserved numeric; current_model_incomplete numeric;
begin
  why:=nullif(btrim(p->>'reason'),''); req:=nullif(p->>'request_id','')::uuid;
  if why is null or req is null then raise exception 'Cancellation reason and request ID required'; end if;
  select * into pos from keystock.positions where company_id=c and id=(p->>'position')::uuid for update;
  if not found or pos.quantity<=0 then raise exception 'Batch % has no remaining complete stock; refresh Stock Check',p->>'position'; end if;
  if not(p?'revision') or pos.edit_revision is distinct from (p->>'revision')::integer
    or not(p?'expected_quantity') or pos.quantity is distinct from (p->>'expected_quantity')::numeric then
    raise exception 'Batch % changed (current complete quantity %). Refresh and reconfirm cancellation',pos.id,pos.quantity;
  end if;
  select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id for update;
  select item_key into strict model_key from keystock.configurations where company_id=c and id=pos.configuration_id;
  select count(*) into current_model_incomplete from keystock.incomplete_units_v105 u
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
    where u.company_id=c and cfg.item_key=model_key and u.closed_at is null;
  select coalesce(sum(x.quantity),0)+current_model_incomplete into current_model_total from keystock.positions x
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(x.company_id,x.configuration_id)
    where x.company_id=c and cfg.item_key=model_key;
  select coalesce(sum(a.remaining),0) into current_model_reserved from keystock.allocations a
    join keystock.positions x on (x.company_id,x.id)=(a.company_id,a.position_id)
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(x.company_id,x.configuration_id)
    where a.company_id=c and cfg.item_key=model_key;
  if (p?'expected_model_total' and current_model_total is distinct from (p->>'expected_model_total')::numeric)
    or (p?'expected_model_reserved' and current_model_reserved is distinct from (p->>'expected_model_reserved')::numeric)
    or (p?'expected_model_incomplete' and current_model_incomplete is distinct from (p->>'expected_model_incomplete')::numeric) then
    raise exception 'Model stock changed to %. Refresh and review balance changes before cancellation',current_model_total;
  end if;
  select a.reservation_id,a.remaining,r.reference into dependency from keystock.allocations a
    join keystock.reservations r on (r.company_id,r.id)=(a.company_id,a.reservation_id)
    where a.company_id=c and a.position_id=pos.id and a.remaining>0 limit 1;
  if found then raise exception 'Active reservation % (reference %, quantity %). Release or fulfil this reservation first',dependency.reservation_id,coalesce(nullif(dependency.reference,''),'none'),dependency.remaining; end if;
  select h.reservation_id,h.serial_key into dependency from keystock.reservation_serials_v50115 h
    where h.company_id=c and h.position_id=pos.id limit 1;
  if found then raise exception 'Serial % is held by reservation %. Release the serial reservation first',dependency.serial_key,dependency.reservation_id; end if;
  select u.id,count(*) over() as quantity into dependency from keystock.incomplete_units_v105 u
    where u.company_id=c and u.position_id=pos.id and u.closed_at is null limit 1;
  if found then raise exception 'Incomplete unit % (% affected units). Restore or reconcile missing components before cancellation',dependency.id,dependency.quantity; end if;
  select q.option_id,q.missing_quantity into dependency from keystock.critical_quantities q
    where q.company_id=c and q.opening_id=lot.opening_id and q.missing_quantity>0 limit 1;
  if found then raise exception 'Opening record % has component shortage % (quantity %). Reconcile the historical shortage first',lot.opening_id,dependency.option_id,dependency.missing_quantity; end if;
  -- Migrated opening stock was seeded into a same-ID position without a receipt event.
  if lot.opening_id is not null then
    select case when b.id=pos.id then b.quantity else 0 end into opening_qty
      from keystock.opening_balances b where b.company_id=c and b.id=lot.opening_id and b.voided_at is null;
    if not found then raise exception 'Opening record % is voided or missing. Reconcile the source opening record',lot.opening_id; end if;
  elsif not exists(select 1 from keystock.stock_events e join keystock.positions x
    on (x.company_id,x.id)=(e.company_id,e.destination_id)
    where e.company_id=c and x.lot_id=lot.id and e.kind='receive') then
    raise exception 'Receipt history for lot % is missing. Reconcile the original receipt first',lot.id;
  end if;
  -- A reconfiguration/transfer is an ordinary debit/credit; no sibling is reversed.
  -- Closed cannibalisation/restore history has zero net quantity. Open shortages
  -- were rejected above. Historical issue/write-off/return events remain intact.
  select coalesce(sum((case when e.destination_id=pos.id then e.quantity else 0 end)-
                      (case when e.source_id=pos.id then e.quantity else 0 end)),0)
    into net_qty from keystock.stock_events e
    where e.company_id=c and (e.source_id=pos.id or e.destination_id=pos.id)
      and e.kind not in ('reserve','release','cannibalise','restore_parts');
  -- Quantity corrections are audited separately, rather than as stock movements.
  select coalesce(sum(r.corrected_quantity-r.previous_quantity),0) into receipt_delta
    from keystock.receipt_corrections_v105 r where r.company_id=c and r.position_id=pos.id and r.lot_id=lot.id;
  if opening_qty+net_qty+receipt_delta is distinct from pos.quantity then
    raise exception 'Position % ledger reconciliation mismatch (history %, current %). Reconcile the receipt/movement history before cancellation',pos.id,opening_qty+net_qty+receipt_delta,pos.quantity;
  end if;
  select coalesce(array_agg(serial order by serial_key),'{}') into names from keystock.serial_units
    where company_id=c and position_id=pos.id;
  if (lot.serialised and cardinality(names)<>pos.quantity) or (not lot.serialised and cardinality(names)>0) then
    raise exception 'Position % serial records (%) do not match complete quantity %. Reconcile serials first',pos.id,cardinality(names),pos.quantity;
  end if;
  if p->>'_preview_v50116'='true' then
    return jsonb_build_object('eligible',true,'position',pos.id,'quantity',pos.quantity,'revision',pos.edit_revision,
      'total',current_model_total,'reserved',current_model_reserved,'incomplete',current_model_incomplete,
      'on_hand',current_model_total-current_model_reserved-current_model_incomplete);
  end if;
  event_id:=keystock.ledger_event(c,req,'write_off',greatest(lot.received_on,(now() at time zone 'Asia/Kuala_Lumpur')::date),
    pos.id,null,pos.quantity,names,null,null,'',why,'Batch cancellation','Selected position only; source history retained');
  if event_id is null then raise exception 'Could not record cancellation event for position %',pos.id; end if;
  update keystock.serial_units set position_id=null,issued_by_event=event_id where company_id=c and position_id=pos.id;
  update keystock.positions set quantity=0,edit_revision=edit_revision+1 where company_id=c and id=pos.id;
  insert into keystock.audit(company_id,actor,action,detail)
  values(c,auth.uid(),'cancel_batch',jsonb_build_object('position',pos.id,'lot',lot.id,'reason',why,'previous_quantity',pos.quantity,'quantity',0,'event',event_id,'mode','remaining_position'));
  return jsonb_build_object('cancelled',true,'event_id',event_id,'removed_quantity',pos.quantity);
end $$;
revoke all on function keystock.cancel_batch_v50115(text,jsonb) from public,anon,authenticated;
-- Route a strictly read-only preflight through the same tenant/role gate and
-- transaction lock as the actual cancellation. All other actions delegate to
-- the byte-for-byte previous API implementation.
alter function keystock.api(text,jsonb) rename to api_v50116_prior;
revoke all on function keystock.api_v50116_prior(text,jsonb) from public,anon,authenticated;
create function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare tenant text; permissions jsonb;
begin
 if p_action<>'cancel_batch_preview' then
   return keystock.api_v50116_prior(p_action,case when p_action='cancel_batch' then p-'_preview_v50116' else p end);
 end if;
 if auth.uid() is null or public.keysuite_has_access() is not true then raise exception 'Access denied' using errcode='42501'; end if;
 tenant:=public.keysuite_current_company_id();
 if nullif(tenant,'') is null then raise exception 'Company required'; end if;
 permissions:=keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()));
 if permissions->>'view_stock' is distinct from 'true' or permissions->>'delete_stock_batch' is distinct from 'true' then
   raise exception 'KeyStock permission required' using errcode='42501'; end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>4000000 then raise exception 'Invalid stock request'; end if;
 perform pg_advisory_xact_lock(hashtextextended('keystock:'||tenant,0));
 return keystock.cancel_batch_v50115(tenant,p||jsonb_build_object('_preview_v50116',true,'reason','Preflight only'));
end $$;
revoke all on function keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
notify pgrst,'reload schema';
commit;
