begin;

alter table keystock.spare_movements_v50117 add column if not exists edit_revision integer not null default 0;
alter function keystock.api(text,jsonb) rename to api_before_v50203;
revoke all on function keystock.api_before_v50203(text,jsonb) from public,anon,authenticated;

create function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  c text; perms jsonb; permission text; d date; q integer; cost numeric;
  e keystock.stock_events%rowtype; after_event keystock.stock_events%rowtype;
  replay keystock.stock_events%rowtype; replay_id uuid;
  s keystock.spare_movements_v50117%rowtype; after_spare keystock.spare_movements_v50117%rowtype;
  b keystock.spare_batches_v50117%rowtype; previous_batch jsonb;
  source keystock.positions%rowtype; target keystock.positions%rowtype;
  lot keystock.lots%rowtype; old_units uuid[]; old_components jsonb; original_complete boolean;
  replacement boolean; new_replacement boolean; destination keystock.positions%rowtype;
  buyer text; customer_key text; invoice text; purpose text; supplier_key uuid; supplier_label text; loc uuid;
begin
  if p_action not in ('edit_spare_movement','correct_component_removal') then
    return keystock.api_before_v50203(p_action,p);
  end if;
  if auth.uid() is null or public.keysuite_has_access() is not true then raise exception 'Access denied' using errcode='42501'; end if;
  c:=public.keysuite_current_company_id();
  perms:=keystock.ledger_permissions(c,lower(public.keysuite_current_role()));
  if nullif(c,'') is null or perms->>'view_stock' is distinct from 'true'
    or p->>'stock_client' is distinct from 'v105' or jsonb_typeof(p) is distinct from 'object'
    or octet_length(p::text)>1000000 then raise exception 'Invalid stock correction'; end if;
  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));

  if p_action='edit_spare_movement' then
    select * into s from keystock.spare_movements_v50117 where company_id=c and id=(p->>'event_id')::uuid for update;
    if not found then raise exception 'Spare movement unavailable'; end if;
    permission:=case s.movement_type when 'receive' then 'receive_stock' when 'sale' then 'confirm_stock_out'
      when 'adjust' then 'adjust_stock' when 'repair' then 'move_stock' end;
    if perms->>permission is distinct from 'true' then raise exception 'Movement edit permission required' using errcode='42501'; end if;
    if s.edit_revision is distinct from (p->>'revision')::integer then raise exception 'Refresh before editing this movement'; end if;
    d:=coalesce((p->>'date')::date,s.effective_on);
    if not isfinite(d) then raise exception 'Select a valid transaction date'; end if;
    q:=coalesce((p->>'quantity')::integer,s.quantity);
    if q<=0 then raise exception 'Enter a positive whole quantity'; end if;
    cost:=s.unit_cost_myr; loc:=s.location_id; supplier_label:=s.supplier;
    if s.movement_type='receive' then
      select * into strict b from keystock.spare_batches_v50117 where company_id=c and id=s.batch_id for update;
      previous_batch:=to_jsonb(b);
      if p?'unit_cost_myr' then
        if perms->>'view_stock_cost' is distinct from 'true' then raise exception 'Cost permission required' using errcode='42501'; end if;
        cost:=(p->>'unit_cost_myr')::numeric;
        if cost is null or cost<0 or cost>=1000000000000 then raise exception 'Enter a valid unit cost'; end if;
      end if;
      supplier_key:=coalesce((p->>'supplier_id')::uuid,b.supplier_id);
      if supplier_key is distinct from b.supplier_id then
        select label into supplier_label from keystock.suppliers where company_id=c and id=supplier_key and not retired;
        if not found then raise exception 'Select an active supplier'; end if;
      end if;
      if p?'location_id' and (p->>'location_id')::uuid is distinct from b.location_id then
        loc:=keystock.active_location(c,(p->>'location_id')::uuid);
      end if;
      if (q,d,cost,loc,supplier_key) is distinct from (s.quantity,s.effective_on,s.unit_cost_myr,s.location_id,b.supplier_id) then
        if b.quantity<>b.original_quantity or exists(select 1 from keystock.spare_movements_v50117
          where company_id=c and batch_id=b.id and id<>s.id) then
          raise exception 'This spare batch has dependent activity. Edit reason or remark only';
        end if;
      end if;
      update keystock.spare_batches_v50117 set original_quantity=q,quantity=quantity+q-s.quantity,
        received_on=d,location_id=loc,supplier_id=supplier_key,supplier=supplier_label,unit_cost_myr=cost,remark=coalesce(p->>'remark',b.remark)
        where company_id=c and id=b.id returning * into b;
    elsif q<>s.quantity or d<>s.effective_on or p ?| array['location_id','supplier_id','unit_cost_myr'] then
      raise exception 'This linked spare movement supports reason and remark corrections';
    end if;
    update keystock.spare_movements_v50117 set quantity=q,quantity_after=s.quantity_after+q-s.quantity,
      effective_on=d,location_id=loc,supplier=supplier_label,unit_cost_myr=cost,
      reason=coalesce(p->>'reason',s.reason),remark=coalesce(p->>'remark',s.remark),edit_revision=s.edit_revision+1
      where company_id=c and id=s.id returning * into after_spare;
    insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'spare_movement_edited',
      jsonb_build_object('before',to_jsonb(s),'after',to_jsonb(after_spare),'batch_before',previous_batch,'batch_after',to_jsonb(b)));
    return jsonb_build_object('event_id',s.id,'revision',after_spare.edit_revision);
  end if;

  if perms->>'move_stock' is distinct from 'true' then raise exception 'Movement edit permission required' using errcode='42501'; end if;
  select * into e from keystock.stock_events where company_id=c and id=(p->>'event_id')::uuid and kind in ('cannibalise','reconfigure') for update;
  if not found then raise exception 'Component movement unavailable for correction'; end if;
  replacement:=e.kind='reconfigure';
  if replacement and not exists(select 1 from keystock.missing_components_v105
      where company_id=c and removed_event=e.id and restored_event=e.id and spare_source is not null)
    then raise exception 'This reconfiguration has no retained-spare replacement record'; end if;
  if not replacement and e.source_id is distinct from e.destination_id then raise exception 'Component removal unavailable for correction'; end if;
  if e.edit_revision is distinct from (p->>'revision')::integer then raise exception 'Refresh before editing this movement'; end if;
  select * into strict source from keystock.positions where company_id=c and id=e.source_id for update;
  select * into strict target from keystock.positions where company_id=c and id=coalesce((p->>'position_id')::uuid,source.id) for update;
  select * into strict lot from keystock.lots where company_id=c and id=target.lot_id;
  d:=coalesce((p->>'date')::date,e.effective_on);
  if not isfinite(d) then raise exception 'Select a valid transaction date'; end if;
  if d<coalesce(lot.received_on,(lot.fifo_at at time zone 'Asia/Kuala_Lumpur')::date) then raise exception 'Movement date cannot precede batch date'; end if;
  buyer:=case when p?'customer_name' or p?'customer_id' then keystock.movement_customer_v50115(c,p) else e.customer end;
  customer_key:=case when p?'customer_id' then nullif(p->>'customer_id','') else e.customer_id end;
  invoice:=case when p?'invoice_no' then nullif(btrim(p->>'invoice_no'),'') else e.invoice_no end;
  select array_agg(distinct m.unit_id),jsonb_agg(to_jsonb(m)),min(m.purpose)
    into old_units,old_components,purpose from keystock.missing_components_v105 m where m.company_id=c and m.removed_event=e.id;
  if old_units is null then raise exception 'No component records found'; end if;

  if p?'parts' or p?'cannibalise_mode' then
    new_replacement:=coalesce(p->>'cannibalise_mode','remove')='replace';
    if (p->>'source_configuration')::uuid is distinct from target.configuration_id
      or nullif(p->>'source_location','')::uuid is distinct from target.location_id then
      raise exception 'Selected batch changed. Refresh before editing';
    end if;
    if target.location_id is not null then perform keystock.active_location(c,target.location_id); end if;
    if exists(select 1 from keystock.missing_components_v105 m where m.company_id=c and m.unit_id=any(old_units)
      and (m.restored_event is not null and m.restored_event<>e.id or m.removed_event<>e.id and exists(
        select 1 from keystock.stock_events x where x.company_id=c and x.id=m.removed_event and x.recorded_at>=e.recorded_at)))
      or exists(select 1 from keystock.spare_movements_v50117 x where x.company_id=c and
        (x.destination_unit_id=any(old_units) or x.retained_id in (select id from keystock.missing_components_v105 where company_id=c and removed_event=e.id)))
      or exists(select 1 from keystock.missing_components_v105 x join keystock.missing_components_v105 y on y.company_id=x.company_id and y.id=x.spare_source
        where y.company_id=c and y.removed_event=e.id) then
      raise exception 'A repair, spare movement or later removal depends on this movement';
    end if;
    original_complete:=not exists(select 1 from keystock.missing_components_v105 where company_id=c and unit_id=any(old_units) and removed_event<>e.id);
    if replacement then
      select * into strict destination from keystock.positions where company_id=c and id=e.destination_id for update;
      if destination.id=source.id or destination.quantity<>1 or exists(select 1 from keystock.stock_events x
        where x.company_id=c and x.id<>e.id and destination.id in (x.source_id,x.destination_id))
        or exists(select 1 from keystock.allocations x where x.company_id=c and x.position_id=destination.id)
        or exists(select 1 from keystock.incomplete_units_v105 x where x.company_id=c and x.position_id=destination.id) then
        raise exception 'The replacement batch has dependent activity';
      end if;
      update keystock.positions set quantity=quantity-1,edit_revision=edit_revision+1 where company_id=c and id=destination.id;
      update keystock.serial_units set position_id=source.id where company_id=c and position_id=destination.id
        and serial_key in (select serial_key from keystock.incomplete_units_v105 where company_id=c and id=any(old_units));
    end if;
    delete from keystock.missing_components_v105 where company_id=c and removed_event=e.id;
    if original_complete then
      update keystock.serial_units set position_id=source.id where company_id=c and position_id is null
        and serial_key in (select serial_key from keystock.incomplete_units_v105 where company_id=c and id=any(old_units));
      delete from keystock.incomplete_units_v105 where company_id=c and id=any(old_units);
      update keystock.positions set quantity=quantity+e.quantity,edit_revision=edit_revision+1 where company_id=c and id=source.id;
    end if;
    -- Use the original validated inventory path. The staging event exists only inside
    -- this transaction and all final records retain the historical movement ID.
    if new_replacement then
      if not original_complete and nullif(p->>'unit_id','') is not null then raise exception 'Select a complete pump for replacement'; end if;
      if keystock.retained_available_v50117(c,(p->>'spare_source')::uuid)<coalesce(
        (select units_per_pump from keystock.parts_v105 where company_id=c and id=(p->>'part_id')::uuid),1)
        then raise exception 'Insufficient compatible retained spare stock'; end if;
      replay_id:=(keystock.replace_normal_v50115(c,gen_random_uuid(),p||jsonb_build_object('date',d))->>'event_id')::uuid;
    else
      replay_id:=(keystock.cannibalise_v105(c,gen_random_uuid(),p||jsonb_build_object(
          'position_id',target.id,'purpose',coalesce(p->>'purpose',purpose),'quantity',coalesce(p->>'quantity',e.quantity::text)
        ),d)->>'event_id')::uuid;
    end if;
    select * into strict replay from keystock.stock_events where company_id=c and id=replay_id;
    update keystock.missing_components_v105 set removed_event=e.id,
      restored_event=case when restored_event=replay.id then e.id else restored_event end
      where company_id=c and removed_event=replay.id;
    update keystock.stock_events set kind=replay.kind,source_id=replay.source_id,destination_id=replay.destination_id,
      source_location=replay.source_location,destination_location=replay.destination_location,
      item_key=replay.item_key,model=replay.model,supplier=replay.supplier,
      configuration_snapshot=replay.configuration_snapshot,label_snapshot=replay.label_snapshot,
      serials=replay.serials,quantity=replay.quantity where company_id=c and id=e.id;
    delete from keystock.stock_events where company_id=c and id=replay.id;
  elsif (p?'date' or p?'purpose') and replacement then
    raise exception 'Re-select the replacement to correct its transaction date';
  elsif p?'date' or p?'purpose' then
    if exists(select 1 from keystock.missing_components_v105 m where m.company_id=c and m.removed_event=e.id and
      (m.restored_event is not null or exists(select 1 from keystock.spare_movements_v50117 x where x.company_id=c and x.retained_id=m.id)
       or exists(select 1 from keystock.missing_components_v105 x where x.company_id=c and x.spare_source=m.id))) then
      raise exception 'A repair or spare movement depends on the recorded date or purpose';
    end if;
    if p?'purpose' then
      update keystock.missing_components_v105 set purpose=p->>'purpose' where company_id=c and removed_event=e.id;
    end if;
  end if;
  update keystock.stock_events set effective_on=d,customer=buyer,customer_id=customer_key,invoice_no=invoice,
    reason=coalesce(p->>'reason',e.reason),reference=coalesce(p->>'reference',e.reference),remark=coalesce(p->>'remark',e.remark),
    edit_revision=e.edit_revision+1 where company_id=c and id=e.id returning * into after_event;
  insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'movement_edited',
    jsonb_build_object('event_id',e.id,'before',to_jsonb(e),'after',to_jsonb(after_event),'components_before',old_components,
      'components_after',(select jsonb_agg(to_jsonb(m)) from keystock.missing_components_v105 m where m.company_id=c and m.removed_event=e.id)));
  return jsonb_build_object('event_id',e.id,'revision',after_event.edit_revision);
end $$;

revoke all on function keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
notify pgrst,'reload schema';
commit;
