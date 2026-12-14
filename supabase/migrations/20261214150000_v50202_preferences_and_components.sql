begin;

alter table public.ks_selector_display_settings
  drop constraint ks_selector_display_settings_family_ck,
  add constraint ks_selector_display_settings_family_ck
    check (selector_family in ('CHC','ES','CHC_PRODUCT','HSC','ISO','VELOCITY'));

create or replace function keystock.cannibalise_v105(c text, req uuid, p jsonb, d date) returns jsonb
language plpgsql set search_path='' as $$
declare
  pos keystock.positions%rowtype; lot keystock.lots%rowtype; cfg keystock.configurations%rowtype;
  part keystock.parts_v105%rowtype; held keystock.incomplete_units_v105%rowtype;
  specs jsonb; labels jsonb; component jsonb; selected_parts jsonb; prepared jsonb := '[]'; names text[]:=keystock.serial_list(p->'serials'); serial_keys text[];
  pumps numeric:=keystock.require_quantity(p->>'quantity');
  target_unit uuid:=nullif(p->>'unit_id','')::uuid; event_id uuid; i integer;
begin
  select * into pos from keystock.positions where company_id=c and id=(p->>'position_id')::uuid for update;
  if not found then raise exception 'Select a source batch'; end if;
  select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id;
  select * into strict cfg from keystock.configurations where company_id=c and id=pos.configuration_id;
  selected_parts := coalesce(p->'parts', jsonb_build_array(jsonb_build_object(
    'part_id',p->>'part_id','part_revision',p->>'part_revision','part_quantity',p->>'part_quantity')));
  if jsonb_typeof(selected_parts) <> 'array' or jsonb_array_length(selected_parts) not between 1 and 50 then
    raise exception 'Select between 1 and 50 components';
  end if;
  if (select count(distinct value->>'part_id') from jsonb_array_elements(selected_parts)) <> jsonb_array_length(selected_parts) then
    raise exception 'Select each component only once';
  end if;
  for component in select value from jsonb_array_elements(selected_parts) loop
    select x.* into part from keystock.parts_v105 x join keystock.items i
      on i.company_id=x.company_id and i.family=x.series_key
      where x.company_id=c and x.id=(component->>'part_id')::uuid and i.key=cfg.item_key and not x.retired;
    if not found or part.revision is distinct from (component->>'part_revision')::integer then
      raise exception 'Select an active part from this series and refresh if its definition changed';
    end if;
    if coalesce(p->>'purpose','') not in ('customer','repair','spare') then raise exception 'Select a purpose'; end if;
    if d<coalesce(lot.received_on,(lot.fifo_at at time zone 'Asia/Kuala_Lumpur')::date) then
      raise exception 'Cannibalisation date cannot precede the batch date'; end if;
    if pumps<>trunc(pumps) or pumps>10000
      or (component->>'part_quantity')::numeric is distinct from pumps*part.units_per_pump then
      raise exception 'Enter whole pumps and the configured part quantity per pump';
    end if;
    if exists(select 1 from keystock.part_groups_v105 m join keystock.groups g
      on (g.company_id,g.id)=(m.company_id,m.group_id) where m.company_id=c and m.part_id=part.id and g.retired) then
      raise exception 'Update retired stock specification mappings before removing this part';
    end if;
    select jsonb_object_agg(g.id::text,coalesce(cfg.selections->g.id::text,'null'))
      into specs from keystock.part_groups_v105 m join keystock.groups g
      on (g.company_id,g.id)=(m.company_id,m.group_id)
      where m.company_id=c and m.part_id=part.id and not g.retired;
    specs:=coalesce(specs,'{}'::jsonb);
    select keystock.correction_selection_snapshot(c,specs) into labels;
    prepared := prepared || jsonb_build_array(jsonb_build_object('id',part.id,'label',part.label,
      'specs',specs,'labels',labels,'quantity',part.units_per_pump));
    -- The historical snapshot function retains the original display names.
  end loop;
  if target_unit is not null then
    select * into held from keystock.incomplete_units_v105
      where company_id=c and id=target_unit and position_id=pos.id and closed_at is null;
    if not found or pumps<>1 or cardinality(names)>0 then raise exception 'Select one open incomplete pump'; end if;
    if exists(select 1 from keystock.missing_components_v105 where company_id=c and unit_id=held.id
      and part_id in (select (value->>'id')::uuid from jsonb_array_elements(prepared)) and restored_event is null) then raise exception 'This component is already missing'; end if;
    select coalesce(array_agg(u.serial),'{}') into names from keystock.serial_units u
      where u.company_id=c and u.serial_key=held.serial_key;
  else
    if pumps>pos.quantity-coalesce((select sum(a.remaining) from keystock.allocations a
      where a.company_id=c and a.position_id=pos.id),0) then raise exception 'Insufficient unreserved complete pumps'; end if;
    if lot.serialised then
      select array_agg(u.serial_key order by u.serial_key),coalesce(array_agg(u.serial order by u.serial_key),'{}')
        into serial_keys,names from keystock.serial_units u
        where u.company_id=c and u.position_id=pos.id and u.serial_key in
          (select lower(v) from unnest(names) x(v))
          and not exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.serial_key=u.serial_key);
      if cardinality(names)<>pumps or jsonb_array_length(coalesce(p->'serials','[]'))<>pumps then
        raise exception 'Select the exact serials on this batch'; end if;
    elsif cardinality(names)>0 then raise exception 'This batch does not track serials'; end if;
    update keystock.positions set quantity=positions.quantity-pumps,edit_revision=edit_revision+1
      where company_id=c and id=pos.id;
    update keystock.serial_units set position_id=null where company_id=c and serial_key=any(serial_keys);
  end if;
  event_id:=keystock.ledger_event(c,req,'cannibalise',d,pos.id,pos.id,pumps,names,null,null,'',
    coalesce(btrim(p->>'reason'),''),coalesce(p->>'reference',''),coalesce(p->>'remark',''));
  for i in 1..pumps::integer loop
    if target_unit is null then
      insert into keystock.incomplete_units_v105(company_id,position_id,configuration_id,location_id,serial_key)
        values(c,pos.id,pos.configuration_id,pos.location_id,serial_keys[i]) returning id into held.id;
    end if;
    insert into keystock.missing_components_v105(company_id,unit_id,part_id,part_label,specifications,specification_labels,quantity,purpose,removed_event)
      select c,held.id,(value->>'id')::uuid,value->>'label',value->'specs',value->'labels',
        (value->>'quantity')::numeric,p->>'purpose',event_id
      from jsonb_array_elements(prepared);
  end loop;
  return jsonb_build_object('event_id',event_id);
end $$;

create or replace function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  c text; permissions jsonb; result jsonb; needed text;
  original keystock.stock_events%rowtype; revised keystock.stock_events%rowtype;
  pos keystock.positions%rowtype; src keystock.positions%rowtype; lot keystock.lots%rowtype;
  delivery keystock.stock_events%rowtype;
  reservation_before keystock.reservations%rowtype; reservation_after keystock.reservations%rowtype;
  loc uuid; q numeric; difference numeric; names text[]; buyer text; invoice text;
begin
  if p_action not in ('edit_movement','ledger_cannibalise','ledger_replace_normal') then
    return keystock.api_before_v50201(p_action,p);
  end if;
  if auth.uid() is null or public.keysuite_has_access() is not true then raise exception 'Access denied' using errcode='42501'; end if;
  c:=public.keysuite_current_company_id();
  permissions:=keystock.ledger_permissions(c,lower(public.keysuite_current_role()));
  if nullif(c,'') is null or permissions->>'view_stock' is distinct from 'true' then raise exception 'Access denied' using errcode='42501'; end if;
  if p_action<>'edit_movement' then
    result:=keystock.api_before_v50201(p_action,p);
    if (p?'customer_name' or p?'customer_id' or p?'invoice_no') and not coalesce((result->>'already_saved')::boolean,false) then
      buyer:=keystock.movement_customer_v50115(c,p);
      update keystock.stock_events set customer=buyer,customer_id=nullif(p->>'customer_id',''),
        invoice_no=nullif(btrim(p->>'invoice_no'),'')
      where company_id=c and request_id=(p->>'request_id')::uuid and kind='cannibalise';
    end if;
    return result;
  end if;
  if p->>'stock_client' is distinct from 'v105' or jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>1000000 then
    raise exception 'Invalid movement edit';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  select * into original from keystock.stock_events where company_id=c and id=(p->>'event_id')::uuid for update;
  if not found then raise exception 'Movement is unavailable'; end if;
  needed:=case original.kind when 'receive' then 'receive_stock' when 'issue' then 'confirm_stock_out'
    when 'reserve' then 'reserve_stock' when 'write_off' then 'adjust_stock'
    when 'return' then 'adjust_stock' when 'supplier_return' then 'adjust_stock'
    when 'transfer' then 'move_stock' when 'cannibalise' then 'move_stock' end;
  if needed is null or permissions->>needed is distinct from 'true' then
    raise exception 'Movement edit permission required' using errcode='42501';
  end if;
  if coalesce((to_jsonb(original)->>'edit_revision')::integer,0) is distinct from (p->>'revision')::integer then
    raise exception 'This movement changed. Refresh before editing';
  end if;
  names:=keystock.trace_serials_v50201(p->'serials');
  q:=coalesce((p->>'quantity')::numeric,original.quantity);
  if q<=0 or q>=1000000000000 then raise exception 'Enter a valid positive quantity'; end if;
  if p?'serials' and cardinality(names)>0 and cardinality(names)<>q then raise exception 'Serial number count must match quantity'; end if;
  if q<>original.quantity and not p?'serials' and cardinality(original.serials)>0 then
    raise exception 'Enter the revised serial number list when changing a traced quantity';
  end if;
  loc:=nullif(p->>'location_id','')::uuid;
  difference:=q-original.quantity;
  if q<>original.quantity or p?'location_id' then
    if original.kind not in ('receive','return','transfer','issue','write_off')
       or original.reservation_id is not null or exists(
         select 1 from keystock.stock_events e where e.company_id=c and e.id<>original.id
           and ((original.kind<>'receive' and e.request_id=original.request_id) or e.return_of=original.id)
       ) then
      raise exception 'This movement is part of a linked transaction or has dependent activity';
    end if;
    if p?'location_id' and original.kind not in ('receive','return','transfer') then
      raise exception 'Changing the source location requires a batch reassignment';
    end if;
    if original.source_id is not null then
      select * into strict src from keystock.positions where company_id=c and id=original.source_id for update;
      if src.quantity<difference or exists(
        select 1 from keystock.stock_events e where e.company_id=c and e.id<>original.id
          and e.recorded_at>=original.recorded_at and (e.source_id=src.id or e.destination_id=src.id)
      ) or exists(select 1 from keystock.allocations a where a.company_id=c and a.position_id=src.id)
        or exists(select 1 from keystock.incomplete_units_v105 u where u.company_id=c and u.position_id=src.id) then
        raise exception 'Source batch has insufficient stock or dependent activity';
      end if;
    end if;
    select * into strict pos from keystock.positions where company_id=c and id=coalesce(original.destination_id,original.source_id) for update;
    select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id;
    if lot.serialised then raise exception 'Serial-tracked batches require physical serial reconciliation'; end if;
    if original.kind='return' then
      select * into strict delivery from keystock.stock_events where company_id=c and id=original.return_of for update;
      if q>delivery.quantity-coalesce((select sum(quantity) from keystock.stock_events
          where company_id=c and return_of=delivery.id and id<>original.id),0) then
        raise exception 'Quantity exceeds the unreturned delivery';
      end if;
    end if;
    if original.destination_id is not null then
      if not p?'location_id' then loc:=pos.location_id; else loc:=keystock.active_location(c,loc); end if;
      if src.id is not null and loc=src.location_id then raise exception 'Select a different destination location'; end if;
      if pos.quantity<>original.quantity or exists(
      select 1 from keystock.stock_events e where e.company_id=c and e.id<>original.id
        and (e.source_id=pos.id or e.destination_id=pos.id)
      ) or exists(select 1 from keystock.allocations a where a.company_id=c and a.position_id=pos.id)
        or exists(select 1 from keystock.incomplete_units_v105 u where u.company_id=c and u.position_id=pos.id)
        or exists(select 1 from keystock.positions x where x.company_id=c and x.lot_id=pos.lot_id
          and x.configuration_id=pos.configuration_id and x.location_id is not distinct from loc and x.id<>pos.id)
        or exists(select 1 from keystock.receipt_corrections_v105 x where x.company_id=c and x.position_id=pos.id) then
        raise exception 'Destination has dependent activity or would merge with another position';
      end if;
      update keystock.positions set quantity=q,location_id=loc,edit_revision=edit_revision+1 where company_id=c and id=pos.id;
    end if;
    if src.id is not null and difference<>0 then
      update keystock.positions set quantity=positions.quantity-difference,edit_revision=edit_revision+1 where company_id=c and id=src.id;
    end if;
  end if;
  buyer:=case when p?'customer_name' or p?'customer_id' then keystock.movement_customer_v50115(c,p) else original.customer end;
  invoice:=case when p?'invoice_no' then nullif(btrim(p->>'invoice_no'),'') else original.invoice_no end;
  if original.kind='reserve' and original.reservation_id is not null then
    select * into strict reservation_before from keystock.reservations
      where company_id=c and id=original.reservation_id for update;
    if (p?'customer_name' or p?'customer_id') and (
      reservation_before.fulfilled>0 or reservation_before.released_at is not null or nullif(btrim(buyer),'') is null
    ) then
      raise exception 'Customer changes require an open, unfulfilled reservation and a customer';
    end if;
    if p?'serials' and exists(select 1 from keystock.reservation_serials_v50115
      where company_id=c and reservation_id=original.reservation_id) then
      raise exception 'This reservation has allocated physical serials';
    end if;
    update keystock.reservations set
      customer=case when p?'customer_name' or p?'customer_id' then buyer else reservations.customer end,
      customer_id=case when p?'customer_id' then coalesce(p->>'customer_id','') else reservations.customer_id end,
      po_no=case when p?'po_no' then coalesce(btrim(p->>'po_no'),'') else reservations.po_no end,
      reason=coalesce(p->>'reason',reservations.reason),
      reference=coalesce(p->>'reference',reservations.reference),
      remark=coalesce(p->>'remark',reservations.remark)
      where company_id=c and id=original.reservation_id returning * into reservation_after;
  end if;
  update keystock.stock_events set serials=case when p?'serials' then names else original.serials end,
    customer=buyer, customer_id=case when p?'customer_id' then nullif(p->>'customer_id','') else original.customer_id end,
    invoice_no=invoice,reason=coalesce(p->>'reason',original.reason), reference=coalesce(p->>'reference',original.reference),
    remark=coalesce(p->>'remark',original.remark),quantity=q,edit_revision=original.edit_revision+1,
    destination_location=case when p?'location_id' then (select label from keystock.locations where company_id=c and id=loc) else original.destination_location end
  where company_id=c and id=original.id returning * into revised;
  insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'movement_edited',
    jsonb_build_object('event_id',original.id,'before',to_jsonb(original),'after',to_jsonb(revised))
      ||case when reservation_before.id is null then '{}'::jsonb else jsonb_build_object(
        'reservation_before',to_jsonb(reservation_before),'reservation_after',to_jsonb(reservation_after)) end);
  return jsonb_build_object('event_id',original.id,'revision',revised.edit_revision);
end $$;

commit;
