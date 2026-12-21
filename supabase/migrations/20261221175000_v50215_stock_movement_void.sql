begin;

alter table keystock.stock_events
  add column voided_at timestamptz,
  add column voided_by uuid,
  add column void_reversal_id uuid,
  add column reverses_void_id uuid,
  add constraint stock_movement_void_fields_v50215 check (
    (voided_at is null and voided_by is null and void_reversal_id is null)
    or (voided_at is not null and voided_by is not null and void_reversal_id is not null and reverses_void_id is null)
  ),
  add foreign key(company_id,void_reversal_id) references keystock.stock_events(company_id,id),
  add foreign key(company_id,reverses_void_id) references keystock.stock_events(company_id,id);

create function keystock.protect_voided_movement_v50215() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op<>'INSERT' and (old.voided_at is not null or old.reverses_void_id is not null) then
    raise exception 'Voided movements and their reversal records cannot be changed';
  end if;
  if tg_op='DELETE' then return old; end if;
  if new.return_of is not null and exists (
    select 1 from keystock.stock_events e where e.company_id=new.company_id
      and e.id=new.return_of and e.voided_at is not null
  ) then raise exception 'This Stock Out was voided'; end if;
  return new;
end $$;
revoke all on function keystock.protect_voided_movement_v50215() from public,anon,authenticated;
create trigger protect_voided_movement_v50215 before insert or update or delete on keystock.stock_events
for each row execute function keystock.protect_voided_movement_v50215();

create function public.keysuite_void_stock_movement_v50215(p_event_id uuid,p_revision integer,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  c text:=public.keysuite_current_company_id();
  r text:=lower(public.keysuite_current_role());
  uid uuid:=auth.uid();
  perms jsonb;
  e keystock.stock_events%rowtype;
  src keystock.positions%rowtype;
  dest keystock.positions%rowtype;
  lot keystock.lots%rowtype;
  reservation keystock.reservations%rowtype;
  family text;
  needed text;
  physical_serials text[];
  serial_total bigint;
  reversal uuid;
  event_date date;
  reason constant text:='Void incorrect stock movement';
begin
  if uid is null or nullif(c,'') is null or public.keysuite_has_access() is not true or not coalesce((
    select p.permissions->>'delete_stock_movement'='full' from public.ks_role_permissions p
      where p.company_id::text=c and p.role=r
  ),r='owner',false) then
    raise exception 'Delete Stock Movement permission required' using errcode='42501';
  end if;
  perms:=keystock.ledger_permissions(c,r);
  if perms->>'view_stock' is distinct from 'true' then raise exception 'KeyStock permission required' using errcode='42501'; end if;
  if p_event_id is null or p_revision is null or p_request_id is null then raise exception 'Select an original stock movement'; end if;

  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  select * into e from keystock.stock_events where company_id=c and id=p_event_id for update;
  if not found then raise exception 'Stock movement is unavailable'; end if;
  select i.family into family from keystock.items i where i.company_id=c and i.key=e.item_key;
  if keystock.allowed_family(family) is not true
    or (family='BSI' and keystock.bsi_in_scope() is not true)
    or (family='BHI' and keystock.bhi_in_scope() is not true) then
    raise exception 'This product is outside your stock authority' using errcode='42501';
  end if;
  needed:=case e.kind when 'receive' then 'receive_stock' when 'issue' then 'confirm_stock_out'
    when 'transfer' then 'move_stock' when 'reserve' then 'reserve_stock' end;
  if needed is null then raise exception 'This movement type has no verified complete reversal'; end if;
  if perms->>needed is distinct from 'true' then raise exception 'Original movement permission required' using errcode='42501'; end if;
  if e.voided_at is not null then
    return jsonb_build_object('already_voided',true,'event_id',e.id,'reversal_id',e.void_reversal_id);
  end if;
  if e.reverses_void_id is not null then raise exception 'The stock reconciliation cannot be voided'; end if;
  if coalesce((to_jsonb(e)->>'edit_revision')::integer,0)<>p_revision then
    raise exception 'The movement changed. Refresh before voiding.';
  end if;
  if exists(select 1 from keystock.stock_events x where x.company_id=c and
    (x.request_id=p_request_id or (x.request_id=e.request_id and x.id<>e.id)))
    or exists(select 1 from keystock.stock_requests x where x.company_id=c and x.id=p_request_id) then
    raise exception 'This movement belongs to a multi-row transaction or the reversal reference is already in use';
  end if;
  if exists (
    select 1 from keystock.stock_events x where x.company_id=c and x.id<>e.id
    and (x.return_of=e.id or (x.recorded_at>=e.recorded_at and (
      x.source_id in(e.source_id,e.destination_id) or x.destination_id in(e.source_id,e.destination_id)
    )))
  ) then raise exception 'A later movement uses this batch or refers to this transaction'; end if;

  event_date:=greatest(e.effective_on,(now() at time zone 'Asia/Kuala_Lumpur')::date);
  if e.kind='reserve' then
    select * into strict reservation from keystock.reservations where company_id=c and id=e.reservation_id for update;
    if reservation.fulfilled<>0 or reservation.released_at is not null
      or reservation.quantity<>e.quantity
      or (select coalesce(sum(a.remaining),0) from keystock.allocations a
        where a.company_id=c and a.reservation_id=e.reservation_id)<>e.quantity
      or exists(select 1 from keystock.stock_events x where x.company_id=c and x.reservation_id=e.reservation_id and x.id<>e.id)
    then raise exception 'Reservation was fulfilled, released or changed'; end if;
    perform keystock.release_stock(c,p_request_id,jsonb_build_object('reservation_id',e.reservation_id),event_date);
  else
    if e.reservation_id is not null then raise exception 'This movement has reservation effects; reconcile the linked transaction first'; end if;
    if e.source_id is not null then
      select * into strict src from keystock.positions where company_id=c and id=e.source_id for update;
    end if;
    if e.destination_id is not null then
      select * into strict dest from keystock.positions where company_id=c and id=e.destination_id for update;
    end if;
    select * into strict lot from keystock.lots where company_id=c and id=coalesce(src.lot_id,dest.lot_id);
    if exists(select 1 from keystock.allocations a where a.company_id=c and a.position_id in(src.id,dest.id) and a.remaining>0)
      or exists(select 1 from keystock.incomplete_units_v105 u where u.company_id=c
        and u.position_id in(src.id,dest.id) and u.closed_at is null)
      or exists(select 1 from keystock.receipt_corrections_v105 x where x.company_id=c and x.position_id in(src.id,dest.id))
    then raise exception 'A reservation, incomplete unit or quantity correction depends on this batch'; end if;
    if e.kind='issue' then
      if src.id is null or dest.id is not null or (lot.serialised and (
        select count(*) from keystock.serial_units u where u.company_id=c and u.issued_by_event=e.id
          and u.lot_id=lot.id and u.position_id is null
      )<>e.quantity) then raise exception 'The original issued stock or serial numbers cannot be reconciled'; end if;
      perform keystock.return_stock(c,p_request_id,jsonb_build_object('movement_id',e.id,'quantity',e.quantity,
        'location_id',src.location_id,'serials',to_jsonb(e.serials),'reason',reason,'reference',e.id::text),event_date);
    else
      if dest.id is null or dest.quantity<e.quantity then raise exception 'Insufficient stock remains at the original destination'; end if;
      if e.kind='receive' and (src.id is not null or dest.quantity<>e.quantity or exists(
        select 1 from keystock.positions p where p.company_id=c and p.lot_id=lot.id and p.id<>dest.id
      )) then raise exception 'The original receipt has been split or changed'; end if;
      if e.kind='transfer' and (src.id is null or src.id=dest.id or src.lot_id<>dest.lot_id
        or src.configuration_id<>dest.configuration_id) then raise exception 'The original batch or configuration changed'; end if;
      if lot.serialised then
        select count(*),array_agg(u.serial order by u.serial_key) into serial_total,physical_serials
          from keystock.serial_units u where u.company_id=c and u.lot_id=lot.id and u.position_id=dest.id
            and u.issued_by_event is null and (e.kind='receive' or u.serial_key in (select lower(n) from unnest(e.serials) n));
        if serial_total<>e.quantity or cardinality(e.serials)<>e.quantity or exists (
          select 1 from unnest(physical_serials) n where not (lower(n)=any(array(select lower(s) from unnest(e.serials) s)))
        ) then raise exception 'The original serial numbers are unavailable or have changed'; end if;
      end if;
      reversal:=keystock.ledger_event(c,p_request_id,case when e.kind='receive' then 'write_off' else 'transfer' end,
        event_date,dest.id,src.id,e.quantity,e.serials,null,null,e.customer,reason,e.id::text,'');
      if reversal is null then raise exception 'The reversal could not be recorded'; end if;
      update keystock.positions set quantity=quantity-e.quantity where company_id=c and id=dest.id;
      if src.id is not null then
        update keystock.positions set quantity=quantity+e.quantity where company_id=c and id=src.id;
      end if;
      if lot.serialised then
        update keystock.serial_units set position_id=src.id,
          issued_by_event=case when src.id is null then reversal end
        where company_id=c and lot_id=lot.id and position_id=dest.id and serial=any(physical_serials);
      end if;
    end if;
  end if;

  if reversal is null then
    select x.id into strict reversal from keystock.stock_events x where x.company_id=c and x.request_id=p_request_id;
  end if;
  update keystock.stock_events set reverses_void_id=e.id where company_id=c and id=reversal;
  update keystock.stock_events set voided_at=now(),voided_by=uid,void_reversal_id=reversal,
    edit_revision=edit_revision+1 where company_id=c and id=e.id;
  insert into keystock.audit(company_id,actor,action,detail) values(c,uid,'stock_movement_voided',
    jsonb_build_object('event_id',e.id,'reversal_id',reversal,'original',to_jsonb(e),'request_id',p_request_id));
  return jsonb_build_object('event_id',e.id,'reversal_id',reversal);
end $$;
revoke all on function public.keysuite_void_stock_movement_v50215(uuid,integer,uuid) from public,anon,authenticated;
grant execute on function public.keysuite_void_stock_movement_v50215(uuid,integer,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
