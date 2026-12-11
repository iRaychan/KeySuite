-- Roll back only the V5.01.16 routine behavior to V5.01.15; NEVER undo ledger data.
-- Execute only after authorized maintenance window and verified DB backup.
begin;
create or replace function keystock.cancel_batch_v50115(c text,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare pos keystock.positions%rowtype; lot keystock.lots%rowtype; event_id uuid; names text[]; why text; req uuid;
begin
 why:=nullif(btrim(p->>'reason'),''); req:=(p->>'request_id')::uuid;
 if why is null or req is null then raise exception 'Cancellation reason and request ID required'; end if;
 select * into pos from keystock.positions where company_id=c and id=(p->>'position')::uuid for update;
 if not found or pos.quantity<=0 then raise exception 'The batch is no longer available'; end if;
 if p?'revision' and pos.edit_revision is distinct from (p->>'revision')::integer then raise exception 'Batch changed. Refresh before deletion'; end if;
 select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id;
 if exists(select 1 from keystock.allocations where company_id=c and position_id=pos.id and remaining>0) then raise exception 'Release active reservations before deleting this batch'; end if;
 if exists(select 1 from keystock.incomplete_units_v105 u join keystock.positions x on (x.company_id,x.id)=(u.company_id,u.position_id)
       where x.company_id=c and x.lot_id=lot.id)
    or exists(select 1 from keystock.critical_quantities q where q.company_id=c and q.opening_id=lot.opening_id and q.missing_quantity>0) then
   raise exception 'This batch has component history or shortages. Use controlled stock correction after reconciliation';
 end if;
 if exists(select 1 from keystock.receipt_corrections_v105 r where r.company_id=c and r.lot_id=lot.id) then
   raise exception 'This receiving lot was corrected. Use controlled stock correction';
 end if;
 if exists(select 1 from keystock.stock_events e join keystock.positions x on x.company_id=e.company_id and x.id=coalesce(e.source_id,e.destination_id)
  where e.company_id=c and x.lot_id=lot.id and e.kind not in ('receive','reserve','release'))
    or exists(select 1 from keystock.positions x where x.company_id=c and x.lot_id=lot.id and x.id<>pos.id) then
   raise exception 'This batch has stock movements or subdivisions. Use a controlled reversal or correction';
 end if;
 if lot.opening_id is not null then
   if not exists(select 1 from keystock.opening_balances b where b.company_id=c and b.id=lot.opening_id and not b.voided_at is not null and b.quantity=pos.quantity) then
     raise exception 'Historical opening balance does not match the current batch; use controlled stock correction'; end if;
 elsif not exists(select 1 from keystock.stock_events e where e.company_id=c and e.destination_id=pos.id and e.kind='receive' and e.quantity=pos.quantity) then
   raise exception 'Original receipt does not match current stock; use controlled stock correction';
 end if;
 select coalesce(array_agg(serial order by serial_key),'{}') into names from keystock.serial_units where company_id=c and position_id=pos.id;
 event_id:=keystock.ledger_event(c,req,'write_off',(now() at time zone 'Asia/Kuala_Lumpur')::date,pos.id,null,pos.quantity,names,null,null,'',why,'Batch cancellation','');
 update keystock.serial_units set position_id=null,issued_by_event=event_id where company_id=c and position_id=pos.id;
 update keystock.positions set quantity=0,edit_revision=edit_revision+1 where company_id=c and id=pos.id;
 insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'cancel_batch',jsonb_build_object('position',pos.id,'reason',why,'previous_quantity',pos.quantity,'quantity',0,'event',event_id));
 return jsonb_build_object('cancelled',true,'event_id',event_id);
end $$;
create or replace function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare c text; result jsonb; ident uuid; pref text; customer_key text; invoice text; permissions jsonb; old_req keystock.stock_requests%rowtype;
 pos keystock.positions%rowtype; lot keystock.lots%rowtype; supplier_label text; supplier_key uuid; new_date date; previous_qty numeric; delta numeric;
begin
 if auth.uid() is null or public.keysuite_has_access() is not true then raise exception 'Access denied' using errcode='42501'; end if;
 c:=public.keysuite_current_company_id();
 if nullif(c,'') is null then raise exception 'Company required'; end if;
 permissions:=keystock.ledger_permissions(c,lower(public.keysuite_current_role()));
 if permissions->>'view_stock' is distinct from 'true' then raise exception 'View Stock permission required'; end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>4000000 then raise exception 'Invalid stock request'; end if;
 if p_action='critical_suboptions_save' then
   if permissions->>'manage_stock_dropdowns' is distinct from 'true' then raise exception 'KeyStock permission required' using errcode='42501'; end if;
   perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
   return keystock.save_critical_suboptions_v50115(c,p);
 end if;
 if p_action in ('cancel_batch','ledger_replace_normal','edit_batch') then
   if permissions->>(case p_action when 'cancel_batch' then 'delete_stock_batch' when 'edit_batch' then 'edit_stock_batch' else 'move_stock' end) is distinct from 'true' then raise exception 'KeyStock permission required' using errcode='42501'; end if;
   perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
   ident:=nullif(p->>'request_id','')::uuid;
   select * into old_req from keystock.stock_requests where company_id=c and id=ident;
   if found then
     if old_req.actor<>auth.uid() or old_req.action<>p_action or old_req.fingerprint<>md5(p::text) then raise exception 'Request ID already used for a different operation'; end if;
     return old_req.result||'{"already_saved":true}'::jsonb;
   end if;
   if p_action='cancel_batch' or p_action='ledger_replace_normal' then
     if ident is null then raise exception 'Request ID required'; end if;
     result:=case p_action when 'cancel_batch' then keystock.cancel_batch_v50115(c,p) else keystock.replace_normal_v50115(c,ident,p) end;
     insert into keystock.stock_requests values(c,ident,auth.uid(),p_action,md5(p::text),result);
     return result;
   end if;
   select * into pos from keystock.positions where company_id=c and id=(p->>'position')::uuid for update;
   if not found then raise exception 'Batch unavailable'; end if;
   select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id for update;
   if p?'received_on' or p?'supplier_id' then
     if lot.opening_id is not null then raise exception 'Opening date and supplier are historical'; end if;
     if exists(select 1 from keystock.positions x where x.company_id=c and x.lot_id=lot.id and x.id<>pos.id) then raise exception 'Batch has subdivisions; supplier and receipt date require lot-level correction'; end if;
     new_date:=case when p?'received_on' then (p->>'received_on')::date else lot.received_on end;
     supplier_key:=case when p?'supplier_id' then (p->>'supplier_id')::uuid else lot.supplier_id end;
     select label into supplier_label from keystock.suppliers where company_id=c and id=supplier_key and not retired;
     if not found then raise exception 'Select an active supplier'; end if;
     if new_date is null or not isfinite(new_date) or exists(select 1 from keystock.stock_events e where e.company_id=c and e.source_id=pos.id and e.effective_on<new_date) then raise exception 'Receipt date cannot be after a dependent movement'; end if;
   end if;
   if p?'opening_corrected' then
     if lot.opening_id is null or lot.serialised then raise exception 'Use the applicable receipt quantity correction'; end if;
     if exists(select 1 from keystock.incomplete_units_v105 u where u.company_id=c and u.position_id=pos.id and u.closed_at is null)
       or exists(select 1 from keystock.critical_quantities q where q.company_id=c and q.opening_id=lot.opening_id and q.missing_quantity>0) then raise exception 'Reconcile missing components before correcting opening stock'; end if;
     previous_qty:=pos.quantity;delta:=(p->>'opening_corrected')::numeric-previous_qty;
     if not (previous_qty+delta>=0 and previous_qty+delta<1000000000000) or ident is null then raise exception 'Enter a valid corrected quantity'; end if;
   end if;
 end if;
 if p_action='series_option_save' and p?'prefix' then
   pref:=nullif(btrim(p->>'prefix'),'');
   if p->>'kind' is distinct from 'normal' or length(pref)>16 then raise exception 'Prefix is permitted only for Normal options (16 characters maximum)'; end if;
 end if;
 result:=keystock.api_v50115_prior(p_action,p);
 if p_action='edit_batch' then
   if p?'received_on' or p?'supplier_id' then
     update keystock.lots set received_on=new_date,supplier_id=supplier_key,supplier=supplier_label where company_id=c and id=lot.id;
     insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'receipt_metadata_correction',
      jsonb_build_object('position',pos.id,'lot',lot.id,'reason',p->>'reason','before',jsonb_build_object('received_on',lot.received_on,'supplier_id',lot.supplier_id,'supplier',lot.supplier),
       'after',jsonb_build_object('received_on',new_date,'supplier_id',supplier_key,'supplier',supplier_label)));
   end if;
   if p?'opening_corrected' and delta<>0 then
     update keystock.positions set quantity=previous_qty+delta where company_id=c and id=pos.id;
     perform keystock.ledger_event(c,ident,case when delta>0 then 'adjust' else 'write_off' end,(now() at time zone 'Asia/Kuala_Lumpur')::date,
       case when delta<0 then pos.id end,case when delta>0 then pos.id end,abs(delta),'{}',null,null,'',p->>'reason','Opening stock correction','');
     insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'opening_quantity_correction',jsonb_build_object('position',pos.id,'before',previous_qty,'after',previous_qty+delta,'reason',p->>'reason'));
   end if;
   if ident is not null and not exists(select 1 from keystock.stock_requests where company_id=c and id=ident) then insert into keystock.stock_requests values(c,ident,auth.uid(),p_action,md5(p::text),result); end if;
 end if;
 if p_action='state' then
   -- Historical names are resolved when possible, without changing prior events.
   return result||jsonb_build_object('ledger',(result->'ledger')||jsonb_build_object('events',coalesce(
     (select jsonb_agg(e||jsonb_build_object('operator_name',coalesce(e->>'operator_name',keystock.operator_name_v50115(c,(e->>'actor')::uuid))) order by n)
       from jsonb_array_elements(result->'ledger'->'events') with ordinality t(e,n)),'[]'::jsonb),
       'reserved_serials',coalesce((select jsonb_agg(jsonb_build_object('serial',u.serial,'reservation_id',r.reservation_id,'position_id',r.position_id))
          from keystock.reservation_serials_v50115 r join keystock.serial_units u on (r.company_id,r.serial_key)=(u.company_id,u.serial_key) where r.company_id=c),'[]'::jsonb)));
 end if;
 if p_action='series_option_save' and p->>'kind'='critical' then
   -- only the real authorized legacy option save can create a linked part definition
   update keystock.parts_v105 x set legacy_critical_option=(result->>'id')::uuid
     where x.company_id=c and x.series_key=p->>'series_key' and lower(x.label)=lower(result->>'label') and x.legacy_critical_option is null;
   if not exists(select 1 from keystock.parts_v105 x where x.company_id=c and x.legacy_critical_option=(result->>'id')::uuid) then
     insert into keystock.parts_v105(company_id,series_key,label,units_per_pump,legacy_critical_option)
       values(c,p->>'series_key',result->>'label',1,(result->>'id')::uuid) on conflict do nothing;
   end if;
 end if;
 if p_action='series_option_save' and p?'prefix' then
   update keystock.options set prefix=pref where company_id=c and id=(result->>'id')::uuid;
   insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'normal_prefix_saved',jsonb_build_object('option',result->>'id','prefix',pref));
   return result||jsonb_build_object('prefix',pref);
 end if;
 if p_action in ('ledger_receive','ledger_reserve','ledger_issue','ledger_fulfill') and not coalesce((result->>'already_saved')::boolean,false) then
   ident:=(p->>'request_id')::uuid;
   customer_key:=nullif(p->>'customer_id',''); invoice:=nullif(btrim(p->>'invoice_no'),'');
   if p_action='ledger_fulfill' then
     select r.customer_id,coalesce(invoice,r.invoice_no) into customer_key,invoice from keystock.reservations r where r.company_id=c and r.id=(p->>'reservation_id')::uuid;
   end if;
   if customer_key is not null and p_action<>'ledger_fulfill' then perform keystock.movement_customer_v50115(c,p); end if;
   update keystock.stock_events e set customer_id=customer_key,invoice_no=invoice
    where e.company_id=c and e.request_id=ident;
   if p_action='ledger_reserve' then update keystock.reservations r set invoice_no=invoice where r.company_id=c and r.id=(result->>'reservation_id')::uuid; end if;
 end if;
 return result;
end $$;
revoke all on function keystock.cancel_batch_v50115(text,jsonb),keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
-- Restore the original routine names so a later approved re-application works.
drop function if exists keystock.api_v50116_prior(text,jsonb);
notify pgrst,'reload schema';
commit;
