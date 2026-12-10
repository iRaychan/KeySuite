-- V5.01.15 corrective candidate: additive configuration and movement metadata.
-- Apply only on a verified isolated copy after the complete V5.01.14.003 migration chain.
begin;
-- Preserve every existing variant amount and rarity verbatim. No stock is created.
update public.ks_products_es p
set variants = (
  select jsonb_agg(val order by pos,added)
  from (
    select a.val,a.pos,0 as added
    from jsonb_array_elements(p.variants) with ordinality a(val,pos)
    union all
    select jsonb_build_object('material',v.material,'priceUsd',null,'priceRmb',null,'priceMyr',null,'rarity','many'),
      coalesce((select pos from jsonb_array_elements(p.variants) with ordinality a(val,pos)
        where val->>'material'='CI / CI / SS / GP' limit 1),jsonb_array_length(p.variants)::bigint),v.added
    from (values ('CI / BZ / SS / MS',1),('CI / BZ / SS / GP',2)) v(material,added)
    where not exists(select 1 from jsonb_array_elements(p.variants) a where a->>'material'=v.material)
  ) entries
)
where jsonb_typeof(p.variants)='array' and not (
  exists(select 1 from jsonb_array_elements(p.variants) a where a->>'material'='CI / BZ / SS / MS')
  and exists(select 1 from jsonb_array_elements(p.variants) a where a->>'material'='CI / BZ / SS / GP'));
 
alter table keystock.options add column prefix text check(prefix is null or char_length(prefix)<=16);
alter table keystock.stock_events add column configuration_snapshot text,
 add column label_snapshot text, add column operator_name text, add column customer_id text, add column invoice_no text;
alter table keystock.reservations alter column customer_id drop not null;
alter table keystock.reservations add column invoice_no text;
alter table keystock.parts_v105 add column normal_quantity_group uuid,
 add column legacy_critical_option uuid,
 add column suboptions jsonb not null default '[]'::jsonb check(jsonb_typeof(suboptions)='array');
alter table keystock.parts_v105 add foreign key(company_id,normal_quantity_group) references keystock.groups,
 add foreign key(company_id,legacy_critical_option) references keystock.options;
-- Existing critical options are definitions, not additional inventory. Connect matching
-- part definitions and create only missing definitions, default one per pump.
update keystock.parts_v105 x set legacy_critical_option=o.id
 from keystock.options o join keystock.groups g on (g.company_id,g.id)=(o.company_id,o.group_id)
 where x.company_id=g.company_id and x.series_key=g.series_key and g.kind='critical' and lower(x.label)=lower(o.label)
 and not o.retired and not g.retired and x.legacy_critical_option is null;
insert into keystock.parts_v105(company_id,series_key,label,units_per_pump,legacy_critical_option)
 select o.company_id,g.series_key,o.label,1,o.id
 from keystock.options o join keystock.groups g on (g.company_id,g.id)=(o.company_id,o.group_id)
 where g.kind='critical' and g.series_key is not null and not g.retired and not o.retired
 on conflict do nothing;
create table keystock.reservation_serials_v50115(
 company_id text not null, serial_key text not null, reservation_id uuid not null, position_id uuid not null,
 primary key(company_id,serial_key),
 foreign key(company_id,serial_key) references keystock.serial_units,
 foreign key(company_id,reservation_id) references keystock.reservations,
 foreign key(company_id,position_id) references keystock.positions
);
alter table keystock.reservation_serials_v50115 enable row level security;
revoke all on keystock.reservation_serials_v50115 from public,anon,authenticated;

create function keystock.movement_customer_v50115(c text,p jsonb) returns text
language plpgsql stable set search_path='' as $$
declare customer_id text:=nullif(btrim(p->>'customer_id'),''); result text; email text;
begin
 if customer_id is null then return coalesce(nullif(btrim(p->>'customer_name'),''),''); end if;
 select u.email into email from auth.users u where u.id=auth.uid();
 if (public.keysuite_v41803_keybot_customer_access(email,customer_id)->>'allowed') is distinct from 'true' then
   raise exception 'This customer is not available to your account' using errcode='42501'; end if;
 select x.company_name into result from public.ks_customers x where x.company_id::text=c and x.id::text=customer_id and coalesce(x.status,'active')='active';
 if not found then raise exception 'Select an active customer in this company'; end if;
 return result;
end $$;

create function keystock.configuration_label_v50115(c text,cfg uuid) returns text
language sql stable set search_path='' as $$
 select coalesce(string_agg(o.prefix,' / ' order by g.id,o.id),'')
 from keystock.configurations x
 join lateral jsonb_each(x.selections) s on true
 join keystock.groups g on g.company_id=x.company_id and g.id::text=s.key and g.kind='normal'
 join keystock.options o on o.company_id=x.company_id and o.group_id=g.id
 and (s.value ? o.id::text or s.value #>> '{}' = o.id::text)
 where x.company_id=c and x.id=cfg and nullif(o.prefix,'') is not null
$$;

create function keystock.operator_name_v50115(c text,actor uuid) returns text
language sql stable set search_path='' as $$
 select nullif(btrim(a.display_name),'') from auth.users u
 join public.ks_user_access a on lower(a.email)=lower(u.email)
 where u.id=actor and a.company_id::text=c limit 1
$$;

create function keystock.snapshot_event_v50115() returns trigger
language plpgsql set search_path='' as $$
declare cfg uuid;
begin
 select p.configuration_id into cfg from keystock.positions p where p.company_id=new.company_id and p.id=coalesce(new.source_id,new.destination_id);
 select x.variant into new.configuration_snapshot from keystock.configurations x where x.company_id=new.company_id and x.id=cfg;
 new.label_snapshot:=keystock.configuration_label_v50115(new.company_id,cfg);
 new.operator_name:=keystock.operator_name_v50115(new.company_id,new.actor);
 return new;
end $$;
create trigger stock_event_snapshot_v50115 before insert on keystock.stock_events
for each row execute function keystock.snapshot_event_v50115();


create or replace function keystock.take_stock(c text, req uuid, action text, p jsonb, d date)
returns jsonb language plpgsql volatile set search_path='' as $$
declare r record; pos keystock.positions%rowtype; reservation keystock.reservations%rowtype;
  res_id uuid; selected_position uuid:=(p->>'position_id')::uuid;
  cfg uuid:=(p->>'configuration_id')::uuid; loc uuid; destination uuid; dest_config uuid; target uuid;
  requested_qty numeric:=keystock.require_quantity(p->>'quantity'); pending numeric:=requested_qty; take numeric;
  submitted text[]:=keystock.serial_list(p->'serials'); names text[]; used int:=0; event_id uuid;
  customer_name text:=''; customer_id text:=nullif(p->>'customer_id','');
  reason text:=trim(coalesce(p->>'reason','')); reference text:=trim(coalesce(p->>'reference',''));
  remark text:=coalesce(p->>'remark',''); scoped boolean:=selected_position is not null;
begin
  if selected_position is not null then
    select * into pos from keystock.positions where company_id=c and id=selected_position and positions.quantity>0;
    if not found then raise exception 'Stock position is unavailable'; end if;
    cfg:=pos.configuration_id;
    loc:=pos.location_id;
  end if;
  if action='fulfill' then
    res_id:=(p->>'reservation_id')::uuid;
    select * into reservation from keystock.reservations where company_id=c and id=res_id and released_at is null;
    if not found or reservation.quantity-reservation.fulfilled<requested_qty then
      raise exception 'Quantity exceeds the open reservation';
    end if;
    if d<reservation.reserved_on then raise exception 'Stock-out date cannot precede the reservation'; end if;
    cfg:=reservation.configuration_id;
    customer_name:=reservation.customer;
    reason:=coalesce(nullif(reason,''),reservation.reason);
    scoped:=false;
  elsif action='reserve' then
    customer_name:=keystock.movement_customer_v50115(c,p);
    if cardinality(submitted)>0 and cardinality(submitted)<>requested_qty then raise exception 'Serial count must match quantity'; end if;
    insert into keystock.reservations(company_id,configuration_id,quantity,reserved_on,customer_id,customer,
      reference,reason,remark,actor) values(c,cfg,requested_qty,d,customer_id,customer_name,reference,reason,remark,auth.uid())
      returning id into res_id;
  elsif action='write_off' and reason='' then raise exception 'Movement reason required';
  elsif action='issue' then customer_name:=keystock.movement_customer_v50115(c,p);
  end if;
  -- For ordinary issues the delivery reference is optional.
  if action='transfer' then
    if not scoped then raise exception 'Select a source stock position'; end if;
    destination:=keystock.active_location(c,(p->>'location_id')::uuid);
    if destination=loc then raise exception 'Select a different location'; end if;
  elsif action='reconfigure' then
    if not scoped then raise exception 'Select a source stock position'; end if;
    dest_config:=keystock.reconfigured(c,cfg,(p->>'group_id')::uuid,(p->>'option_id')::uuid);
  end if;
  for r in
    select p0.*,l.serialised,
      case when action='fulfill' then coalesce(a.remaining,0) else p0.quantity-coalesce((
        select sum(h.remaining) from keystock.allocations h
        where h.company_id=c and h.position_id=p0.id and h.remaining>0),0) end as available
    from keystock.positions p0 join keystock.lots l on (l.company_id,l.id)=(p0.company_id,p0.lot_id)
    left join keystock.allocations a on a.company_id=c and a.position_id=p0.id and a.reservation_id=res_id
    where p0.company_id=c and p0.configuration_id=cfg and p0.quantity>0
      and (not scoped or p0.location_id is not distinct from loc)
      and (action<>'reserve' or p->>'batch_method' is distinct from 'manual' or p0.id=selected_position)
      and (action<>'fulfill' or a.remaining>0)
    order by coalesce(l.received_on,(l.fifo_at at time zone 'Asia/Kuala_Lumpur')::date),
      l.opening_id is null,l.fifo_at,l.id,p0.id
  loop
    exit when pending=0;
    take:=least(r.available,pending);
    continue when take<=0;
    if r.serialised and take<>trunc(take) then raise exception 'Serial-tracked stock uses whole units'; end if;
    if action='reserve' then
      names:='{}';
      if cardinality(submitted)>0 then
        select coalesce(array_agg(u.serial order by u.serial_key),'{}') into names
        from keystock.serial_units u where u.company_id=c and u.position_id=r.id
        and u.serial_key in (select lower(n) from unnest(submitted) n)
        and not exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.serial_key=u.serial_key);
        if cardinality(names)<>take then raise exception 'Enter exact eligible serials for the selected reservation batch'; end if;
      end if;
      insert into keystock.allocations values(c,res_id,r.id,take);
      insert into keystock.reservation_serials_v50115(company_id,serial_key,reservation_id,position_id)
        select c,lower(n),res_id,r.id from unnest(names) n;
      used:=used+cardinality(names);
      perform keystock.ledger_event(c,req,'reserve',d,r.id,null,take,names,res_id,null,customer_name,reason,reference,remark);
    else
      names:='{}';
      if r.serialised then
        select coalesce(array_agg(u.serial order by u.serial_key),'{}') into names
          from keystock.serial_units u where u.company_id=c and u.position_id=r.id
            and u.serial_key in (select lower(n) from unnest(submitted) n)
            and not exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.serial_key=u.serial_key and h.reservation_id is distinct from res_id)
            and (action<>'fulfill' or not exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.reservation_id=res_id and h.position_id=r.id)
              or exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.reservation_id=res_id and h.serial_key=u.serial_key));
        if cardinality(names)<>take then raise exception 'Enter the serials for the exact FIFO stock being moved'; end if;
      end if;
      used:=used+cardinality(names);
      update keystock.positions set quantity=keystock.positions.quantity-take where company_id=c and id=r.id;
      target:=null;
      if action='transfer' then target:=keystock.position_add(c,r.lot_id,r.configuration_id,destination,take);
      elsif action='reconfigure' then target:=keystock.position_add(c,r.lot_id,dest_config,r.location_id,take);
      elsif action='fulfill' then
        update keystock.allocations set remaining=remaining-take
          where company_id=c and reservation_id=res_id and position_id=r.id;
        delete from keystock.reservation_serials_v50115 h where h.company_id=c and h.reservation_id=res_id and h.serial_key in(select lower(n) from unnest(names) n);
      end if;
      event_id:=keystock.ledger_event(c,req,case when action='fulfill' then 'issue' else action end,
        d,r.id,target,take,names,res_id,null,customer_name,reason,reference,remark);
      update keystock.serial_units u set position_id=target,
        issued_by_event=case when action='issue' or action='fulfill' then event_id else null end
        where u.company_id=c and u.position_id=r.id and u.serial=any(names);
    end if;
    pending:=pending-take;
  end loop;
  if pending<>0 then raise exception 'Insufficient available stock for this exact configuration'; end if;
  if used<>cardinality(submitted) then raise exception 'Some serial numbers do not belong to this movement'; end if;
  if action='fulfill' then
    update keystock.reservations set fulfilled=fulfilled+requested_qty where company_id=c and id=res_id;
  end if;
  return jsonb_build_object('reservation_id',res_id);
end $$;

create or replace function keystock.release_stock(c text, req uuid, p jsonb, d date) returns void
language plpgsql volatile set search_path='' as $$
declare r keystock.reservations%rowtype; a record;
begin
  select * into r from keystock.reservations where company_id=c and id=(p->>'reservation_id')::uuid;
  if not found or r.released_at is not null or r.fulfilled=r.quantity then raise exception 'Reservation is already closed'; end if;
  for a in select * from keystock.allocations where company_id=c and reservation_id=r.id and remaining>0 loop
    perform keystock.ledger_event(c,req,'release',d,a.position_id,null,a.remaining,coalesce((select array_agg(u.serial) from keystock.reservation_serials_v50115 h join keystock.serial_units u on (h.company_id,h.serial_key)=(u.company_id,u.serial_key) where h.company_id=c and h.reservation_id=r.id and h.position_id=a.position_id),'{}'),r.id,null,r.customer,
      'Return to Available',r.reference,'');
  end loop;
  delete from keystock.reservation_serials_v50115 where company_id=c and reservation_id=r.id;
  update keystock.allocations set remaining=0 where company_id=c and reservation_id=r.id;
  update keystock.reservations set released_at=now() where company_id=c and id=r.id;
end $$;

create or replace function keystock.manual_movement_v105(c text, req uuid, action text, p jsonb, d date) returns jsonb
language plpgsql set search_path='' as $$
declare
  pos keystock.positions%rowtype; lot keystock.lots%rowtype;
  q numeric:=keystock.require_quantity(p->>'quantity');
  names text[]:=keystock.serial_list(p->'serials'); matched text[]; target uuid; destination uuid;
  dest_config uuid; event_id uuid;
begin
  select * into pos from keystock.positions where company_id=c and id=(p->>'position_id')::uuid for update;
  if not found or pos.configuration_id is distinct from (p->>'source_configuration')::uuid
    or pos.location_id is distinct from nullif(p->>'source_location','')::uuid then raise exception 'Source batch changed. Refresh KeyStock'; end if;
  if pos.location_id is not null then perform keystock.active_location(c,pos.location_id); end if;
  select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id;
  if q>pos.quantity-coalesce((select sum(remaining) from keystock.allocations where company_id=c and position_id=pos.id),0) then
    raise exception 'Insufficient available stock in the selected batch'; end if;
  if d<coalesce(lot.received_on,(lot.fifo_at at time zone 'Asia/Kuala_Lumpur')::date) then
    raise exception 'Movement date cannot precede the batch date'; end if;
  select coalesce(array_agg(u.serial order by u.serial_key),'{}') into matched from keystock.serial_units u
    where u.company_id=c and u.position_id=pos.id and u.serial_key in (select lower(n) from unnest(names) n)
    and not exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.serial_key=u.serial_key);
  if (lot.serialised and (cardinality(matched)<>q or cardinality(matched)<>cardinality(names)))
    or (not lot.serialised and cardinality(names)>0) then raise exception 'Enter the exact serials for the selected batch'; end if;
  if action='transfer' then
    destination:=keystock.active_location(c,(p->>'location_id')::uuid);
    if destination=pos.location_id then raise exception 'Select a different location'; end if;
    target:=keystock.position_add(c,pos.lot_id,pos.configuration_id,destination,q);
  elsif action='reconfigure' then
    dest_config:=keystock.reconfigured(c,pos.configuration_id,(p->>'group_id')::uuid,(p->>'option_id')::uuid);
    target:=keystock.position_add(c,pos.lot_id,dest_config,pos.location_id,q);

  end if;
  update keystock.positions set quantity=quantity-q where company_id=c and id=pos.id;
  event_id:=keystock.ledger_event(c,req,action,d,pos.id,target,q,matched,null,null,case when action='issue' then keystock.movement_customer_v50115(c,p) else '' end,
    coalesce(btrim(p->>'reason'),''),coalesce(p->>'reference',''),coalesce(p->>'remark',''));
  update keystock.serial_units set position_id=target,issued_by_event=case when action='issue' then event_id end
    where company_id=c and position_id=pos.id and serial=any(matched);
  return jsonb_build_object('event_id',event_id);
end $$;

-- Suboptions classify the same physical part by one real linked attribute; never allocate new units.
create function keystock.save_critical_suboptions_v50115(c text,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare part keystock.parts_v105%rowtype; rows jsonb:=p->'suboptions'; clean jsonb:='[]'; row jsonb;
 group_key uuid; option_key uuid; linked_group uuid; title text;
begin
 select x.* into part from keystock.parts_v105 x
 join keystock.options o on (o.company_id,o.id)=(x.company_id,x.legacy_critical_option)
 join keystock.groups g on (g.company_id,g.id)=(o.company_id,o.group_id)
 where x.company_id=c and x.id=(p->>'part_id')::uuid and not x.retired
 and g.kind='critical' and not o.retired and not g.retired for update of x;
 if not found or part.revision is distinct from (p->>'revision')::integer then raise exception 'Critical component changed. Refresh before editing'; end if;
 if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows)>100 then raise exception 'Enter a valid suboption list'; end if;
 for row in select value from jsonb_array_elements(rows) loop
   title:=regexp_replace(btrim(row->>'label'),'\s+',' ','g');
   group_key:=nullif(row->>'group_id','')::uuid; option_key:=nullif(row->>'option_id','')::uuid;
   if coalesce(length(title),0) not between 1 and 120 then raise exception 'Enter a suboption name'; end if;
   if not exists(select 1 from keystock.groups g join keystock.options o
     on (o.company_id,o.group_id)=(g.company_id,g.id)
     where g.company_id=c and g.series_key=part.series_key and g.id=group_key
       and g.kind in ('linked','normal') and o.id=option_key
       and (not g.retired and not o.retired or exists(
          select 1 from jsonb_array_elements(part.suboptions) old
          where old->>'group_id'=group_key::text and old->>'option_id'=option_key::text)))
     then raise exception 'Choose an actual same-series Pricelist Link or Normal Group option'; end if;
   if linked_group is not null and linked_group<>group_key then raise exception 'Use one linked attribute per component to avoid counting a physical unit twice'; end if;
   linked_group:=group_key;
   if exists(select 1 from jsonb_array_elements(clean) v where lower(v->>'label')=lower(title) or v->>'option_id'=option_key::text)
     then raise exception 'Suboption names and quantity mappings must be unique'; end if;
   clean:=clean||jsonb_build_array(jsonb_build_object('label',title,'group_id',group_key,'option_id',option_key));
 end loop;
 if linked_group is not null and not exists(select 1 from keystock.part_groups_v105 x where x.company_id=c and x.part_id=part.id and x.group_id=linked_group) then
   -- Existing removals/spares retain their specification identity. Do not revise their group structure.
   if exists(select 1 from keystock.missing_components_v105 m where m.company_id=c and m.part_id=part.id)
     then raise exception 'This component has recorded removals. Use its existing specification links to preserve history'; end if;
   insert into keystock.part_groups_v105 values(c,part.id,linked_group);
 end if;
 update keystock.parts_v105 set suboptions=clean,revision=revision+1 where company_id=c and id=part.id;
 insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'critical_suboptions_saved',
  jsonb_build_object('part_id',part.id,'before',part.suboptions,'after',clean));
 return jsonb_build_object('id',part.id,'suboptions',clean,'revision',part.revision+1);
end $$;

create or replace function keystock.manage_part_v105(c text, action text, p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  part keystock.parts_v105%rowtype;
  part_id uuid:=nullif(p->>'id','')::uuid;
  series text:=p->>'series_key';
  name text:=regexp_replace(btrim(p->>'label'),'\s+',' ','g');
  units integer:=(p->>'units_per_pump')::integer;
  mappings uuid[]; physical_group uuid:=nullif(p->>'normal_quantity_group','')::uuid;
begin
  if not exists(select 1 from keystock.catalog() where family=series) then raise exception 'Unknown catalogue series'; end if;
  if part_id is not null then
    select * into part from keystock.parts_v105 where company_id=c and id=part_id and series_key=series and not retired;
    if not found or part.revision is distinct from (p->>'revision')::integer then raise exception 'Part changed. Refresh before editing'; end if;
  end if;
  if action='part_retire' then
    if part_id is null then raise exception 'Select a part'; end if;
    update keystock.parts_v105 set retired=true,revision=revision+1 where company_id=c and id=part_id;
  else
    if coalesce(length(name),0) not between 1 and 120 or units is null or units not between 1 and 10000 then
      raise exception 'Enter a part name and whole units per pump';
    end if;
    select array_agg(distinct v::uuid order by v::uuid) into mappings from jsonb_array_elements_text(p->'group_ids') x(v);
    mappings:=coalesce(mappings,'{}'::uuid[]);
    if part_id is not null and exists(select 1 from jsonb_array_elements(part.suboptions) v
      where not (v->>'group_id')::uuid=any(mappings)) then raise exception 'Remove the dependent Critical suboptions before removing this quantity link'; end if;

    if physical_group is not null and (not physical_group=any(mappings) or not exists(select 1 from keystock.groups g where g.company_id=c and g.id=physical_group and g.kind='normal' and not g.retired)) then raise exception 'Choose an active linked Normal group for physical quantity tracking'; end if;
    if exists(select 1 from unnest(mappings) x(id) where not exists(
      select 1 from keystock.groups g where g.company_id=c and g.id=x.id and g.series_key=series and not g.retired
        and g.kind in ('linked','critical','normal'))) then raise exception 'Select active groups from the same series'; end if;
    if exists(select 1 from keystock.parts_v105 where company_id=c and series_key=series and lower(label)=lower(name)
      and id is distinct from part_id) then raise exception 'A part with this name already exists'; end if;
    if part_id is null then
      insert into keystock.parts_v105(company_id,series_key,label,units_per_pump,normal_quantity_group)
        values(c,series,name,units,physical_group) returning id into part_id;
    else
      if exists(select 1 from keystock.missing_components_v105 m where m.company_id=c and m.part_id=part.id
        and m.restored_event is null) and (units<>part.units_per_pump or physical_group is distinct from part.normal_quantity_group or mappings is distinct from
          (select coalesce(array_agg(g.group_id order by g.group_id),'{}'::uuid[]) from keystock.part_groups_v105 g where g.company_id=c and g.part_id=part.id)) then
        raise exception 'Restore outstanding components before changing the stock mappings or unit count';
      end if;
      update keystock.parts_v105 set label=name,units_per_pump=units,normal_quantity_group=physical_group,revision=revision+1 where company_id=c and id=part_id;
      delete from keystock.part_groups_v105 g where g.company_id=c and g.part_id=part.id;
    end if;
    insert into keystock.part_groups_v105 select c,part_id,g from unnest(mappings) x(g);
  end if;
  insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),action,jsonb_build_object('part_id',part_id,'series_key',series));
  return jsonb_build_object('id',part_id);
end $$;

create or replace function keystock.cannibalise_v105(c text, req uuid, p jsonb, d date) returns jsonb
language plpgsql set search_path='' as $$
declare
  pos keystock.positions%rowtype; lot keystock.lots%rowtype; cfg keystock.configurations%rowtype;
  part keystock.parts_v105%rowtype; held keystock.incomplete_units_v105%rowtype;
  specs jsonb; labels jsonb; names text[]:=keystock.serial_list(p->'serials'); serial_keys text[];
  pumps numeric:=keystock.require_quantity(p->>'quantity');
  target_unit uuid:=nullif(p->>'unit_id','')::uuid; event_id uuid; i integer;
begin
  select * into pos from keystock.positions where company_id=c and id=(p->>'position_id')::uuid for update;
  if not found then raise exception 'Select a source batch'; end if;
  select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id;
  select * into strict cfg from keystock.configurations where company_id=c and id=pos.configuration_id;
  select x.* into part from keystock.parts_v105 x join keystock.items i
    on i.company_id=x.company_id and i.family=x.series_key
    where x.company_id=c and x.id=(p->>'part_id')::uuid and i.key=cfg.item_key and not x.retired;
  if not found or part.revision is distinct from (p->>'part_revision')::integer then
    raise exception 'Select an active part from this series and refresh if its definition changed';
  end if;
  if coalesce(p->>'purpose','') not in ('customer','repair','spare') then raise exception 'Select a purpose'; end if;
  if d<coalesce(lot.received_on,(lot.fifo_at at time zone 'Asia/Kuala_Lumpur')::date) then
    raise exception 'Cannibalisation date cannot precede the batch date'; end if;
  if pumps<>trunc(pumps) or pumps>10000
    or (p->>'part_quantity')::numeric is distinct from pumps*part.units_per_pump then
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
  -- The historical snapshot function retains the original display names.
  if target_unit is not null then
    select * into held from keystock.incomplete_units_v105
      where company_id=c and id=target_unit and position_id=pos.id and closed_at is null;
    if not found or pumps<>1 or cardinality(names)>0 then raise exception 'Select one open incomplete pump'; end if;
    if exists(select 1 from keystock.missing_components_v105 where company_id=c and unit_id=held.id
      and part_id=part.id and restored_event is null) then raise exception 'This component is already missing'; end if;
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
      values(c,held.id,part.id,part.label,specs,labels,part.units_per_pump,p->>'purpose',event_id);
  end loop;
  return jsonb_build_object('event_id',event_id);
end $$;

create or replace function keystock.receive_stock(c text, req uuid, p jsonb, d date, can_cost boolean)
returns void language plpgsql volatile set search_path='' as $$
declare row_data jsonb; config uuid; location uuid; supplier_id uuid; supplier text; lot uuid;
  position uuid; q numeric; cost numeric; names text[]; product text; family text; required boolean; receipt_variant text:=p->>'shared_variant'; row_variant text;
begin
  if jsonb_typeof(p->'rows') is distinct from 'array' then raise exception 'Add at least one receiving row'; end if;
  if jsonb_array_length(p->'rows') not between 1 and 200 then raise exception 'Add 1 to 200 receiving rows'; end if;
  supplier_id:=(p->>'supplier_id')::uuid;
  select s.label into supplier from keystock.suppliers s where s.company_id=c and s.id=supplier_id and not s.retired;
  if not found then raise exception 'Select an active supplier'; end if;
  for row_data in select value from jsonb_array_elements(p->'rows') loop
    product:=row_data->>'item_key';
    config:=keystock.receipt_configuration(c,product,coalesce(row_data->'selections','{}'),coalesce(row_data->>'variant',''));
    select coalesce(variant,'') into strict row_variant from keystock.configurations where company_id=c and id=config;
    receipt_variant:=coalesce(receipt_variant,row_variant);
    if row_variant<>receipt_variant then raise exception 'Configuration mismatch for %',product; end if;
    select i.family into strict family from keystock.items i where i.company_id=c and i.key=product;
    if family is distinct from p->>'family' then raise exception 'All rows must belong to the selected series'; end if;
    q:=keystock.require_quantity(row_data->>'quantity');
    location:=keystock.active_location(c,(row_data->>'location_id')::uuid);
    cost:=(row_data->>'unit_cost_myr')::numeric;
    if cost is not null and not can_cost then raise exception 'Costing permission required' using errcode='42501'; end if;
    names:=keystock.serial_list(row_data->'serials');
    select coalesce(
      (select sp.required from keystock.serial_policy sp where sp.company_id=c and sp.scope='product' and sp.subject=product),
      (select sp.required from keystock.serial_policy sp where sp.company_id=c and sp.scope='series' and sp.subject=family),false)
      into required;
    if ((required and not (p ? 'shared_variant')) or cardinality(names)>0) and cardinality(names)<>q then
      raise exception 'Enter one serial number per unit for this receiving row';
    end if;
    insert into keystock.lots(company_id,received_on,fifo_at,supplier_id,supplier,remarks,serialised,unit_cost_myr)
      values(c,d,clock_timestamp(),supplier_id,supplier,coalesce(row_data->>'remark',''),
        cardinality(names)>0,cost) returning id into lot;
    position:=keystock.position_add(c,lot,config,location,q);
    insert into keystock.serial_units(company_id,serial_key,serial,lot_id,position_id)
      select c,lower(n),n,lot,position from unnest(names) n;
    perform keystock.ledger_event(c,req,'receive',d,null,position,q,names,null,null,keystock.movement_customer_v50115(c,p),coalesce(p->>'reason',''),
      coalesce(p->>'reference',''),coalesce(row_data->>'remark',''));
  end loop;
end $$;

create or replace function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  c text; permissions jsonb; needed text; req uuid; act text; d date;
  prior keystock.stock_requests%rowtype; pos keystock.positions%rowtype; answer jsonb;
  new_client boolean:=p->>'stock_client' is not distinct from 'v105';
begin
  if auth.uid() is null or public.keysuite_has_access() is not true then raise exception 'Access denied' using errcode='42501'; end if;
  c:=public.keysuite_current_company_id();
  if nullif(c,'') is null then raise exception 'Company required'; end if;
  permissions:=keystock.ledger_permissions(c,lower(public.keysuite_current_role()));
  if permissions->>'view_stock' is distinct from 'true' then raise exception 'View Stock permission required' using errcode='42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>4000000 then raise exception 'Invalid stock request'; end if;
  if p_action='state' then
    answer:=keystock.api_v104(p_action,p);
    if new_client then return keystock.state_v105(c,answer,permissions->>'view_stock_cost'='true'); end if;
    return answer;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  if p_action='cancel_batch' or (p_action='edit_batch' and not (p?'corrected_quantity')) then
    select * into pos from keystock.positions where company_id=c and id=(p->>'position')::uuid;
    if exists(select 1 from keystock.incomplete_units_v105 u join keystock.positions x
      on (x.company_id,x.id)=(u.company_id,u.position_id)
      where x.company_id=c and x.lot_id=pos.lot_id and u.closed_at is null) then
      raise exception 'Restore incomplete stock in this lot before editing or cancelling its batch';
    end if;
    if p_action='cancel_batch' and (exists(select 1 from keystock.receipt_corrections_v105 r
      where r.company_id=c and r.position_id=pos.id) or exists(select 1 from keystock.incomplete_units_v105 u
      where u.company_id=c and u.position_id=pos.id)) then raise exception 'This batch requires a controlled stock correction'; end if;
  elsif p_action='delete_location' or p_action='location' and coalesce((p->>'retired')::boolean,false) then
    if exists(select 1 from keystock.incomplete_units_v105 u where u.company_id=c
      and u.location_id=(p->>'id')::uuid and u.closed_at is null) then raise exception 'Location contains incomplete stock'; end if;
  end if;
  act:=substr(p_action,8);
  needed:=case
    when p_action='edit_batch' and p?'corrected_quantity' then 'edit_stock_batch'
    when p_action in ('part_save','part_retire') then 'manage_stock_dropdowns'
    when p_action in ('ledger_cannibalise','ledger_restore_parts') then 'move_stock'
    when new_client and p_action in ('ledger_transfer','ledger_reconfigure') and p->>'batch_method'='manual' then 'move_stock'
    when new_client and p_action='ledger_write_off' and p->>'batch_method'='manual' then 'adjust_stock'
    when new_client and p_action='ledger_issue' and p->>'batch_method'='manual' then 'confirm_stock_out'
  end;
  if needed is null then
    if new_client and p_action in ('ledger_transfer','ledger_reconfigure','ledger_write_off','ledger_issue') and p->>'batch_method'='fifo'
      and not exists(select 1 from keystock.stock_requests where company_id=c and id=(p->>'request_id')::uuid) then
      if not exists(select 1 from keystock.positions x where x.company_id=c and x.id=(p->>'position_id')::uuid
        and x.quantity>0 and x.configuration_id=(p->>'source_configuration')::uuid
        and x.location_id is not distinct from nullif(p->>'source_location','')::uuid) then raise exception 'Source stock changed. Refresh KeyStock'; end if;
      if nullif(p->>'source_location','') is not null then perform keystock.active_location(c,(p->>'source_location')::uuid); end if;
    end if;
    return keystock.api_v104(p_action,p);
  end if;
  if not new_client or permissions->>needed is distinct from 'true' then raise exception 'KeyStock permission required' using errcode='42501'; end if;
  if p_action in ('part_save','part_retire') then return keystock.manage_part_v105(c,p_action,p); end if;
  req:=(p->>'request_id')::uuid;
  if req is null then raise exception 'Request ID required'; end if;
  if p_action='edit_batch' then act:=p_action; end if;
  select * into prior from keystock.stock_requests where company_id=c and id=req;
  if found then
    if prior.actor<>auth.uid() or prior.action<>act or prior.fingerprint<>md5(p::text) then
      raise exception 'Request ID already used for a different operation'; end if;
    return prior.result||'{"already_saved":true}'::jsonb;
  end if;
  if (p_action='edit_batch' or act in ('write_off','restore_parts')) and nullif(btrim(p->>'reason'),'') is null then raise exception 'Reason required'; end if;
  d:=coalesce(nullif(p->>'date','')::date,(now() at time zone 'Asia/Kuala_Lumpur')::date);
  if not isfinite(d) then raise exception 'Select a valid transaction date'; end if;
  if p_action='edit_batch' then answer:=keystock.correct_receipt_v105(c,p);
  elsif act='cannibalise' then answer:=keystock.cannibalise_v105(c,req,p,d);
  elsif act='restore_parts' then answer:=keystock.restore_part_v105(c,req,p,d);
  else answer:=keystock.manual_movement_v105(c,req,act,p,d);
  end if;
  answer:=answer||jsonb_build_object('saved',true,'request_id',req);
  insert into keystock.stock_requests values(c,req,auth.uid(),act,md5(p::text),answer);
  return answer;
end $$;

-- Opening balances are immutable source records; cancellation records a reversal, not a deletion.
create function keystock.cancel_batch_v50115(c text,p jsonb) returns jsonb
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

-- Selected Normal option replacement is distinct from removing a part permanently.
-- Consume a real, compatible recorded spare; preserve every other selection and original lot.
create function keystock.replace_normal_v50115(c text,req uuid,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 pos keystock.positions%rowtype; lot keystock.lots%rowtype; cfg keystock.configurations%rowtype;
 part keystock.parts_v105%rowtype; donor keystock.missing_components_v105%rowtype; normal_group uuid;
 old_option uuid:=(p->>'old_option')::uuid; new_option uuid:=(p->>'new_option')::uuid;
 new_sels jsonb; chosen jsonb; before_specs jsonb; after_specs jsonb; new_cfg uuid; target uuid;
 names text[]; chosen_serial_key text; held uuid; event_id uuid; d date;
begin
 if keystock.require_quantity(p->>'quantity')<>1 then raise exception 'Replace one pump at a time to retain exact component trace'; end if;
 select * into pos from keystock.positions where company_id=c and id=(p->>'position_id')::uuid for update;
 if not found or pos.configuration_id is distinct from (p->>'source_configuration')::uuid
   or pos.location_id is distinct from nullif(p->>'source_location','')::uuid then raise exception 'Source batch changed; refresh'; end if;
 if pos.quantity-coalesce((select sum(remaining) from keystock.allocations where company_id=c and position_id=pos.id),0)<1 then raise exception 'No unreserved complete pump in the selected batch'; end if;
 select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id;
 select * into strict cfg from keystock.configurations where company_id=c and id=pos.configuration_id;
 select * into part from keystock.parts_v105 where company_id=c and id=(p->>'part_id')::uuid and not retired;
 if not found or part.revision is distinct from (p->>'part_revision')::integer then raise exception 'Part selection changed'; end if;
 select o.group_id into normal_group from keystock.options o join keystock.groups g on (g.company_id,g.id)=(o.company_id,o.group_id)
  where o.company_id=c and o.id=old_option and g.kind='normal' and not g.retired
    and exists(select 1 from keystock.part_groups_v105 link where link.company_id=c and link.part_id=part.id and link.group_id=g.id);
 if normal_group is null or old_option=new_option or not exists(select 1 from keystock.options o where o.company_id=c and o.group_id=normal_group and o.id=new_option and not o.retired) then raise exception 'Select linked old and replacement Normal options'; end if;
 chosen:=coalesce(cfg.selections->normal_group::text,'[]');
 if jsonb_typeof(chosen)<>'array' or not (chosen ? old_option::text) or chosen ? new_option::text then raise exception 'The old option must be assigned and the replacement unassigned'; end if;
 chosen:=chosen-old_option::text||jsonb_build_array(new_option::text);
 select jsonb_agg(x order by x) into chosen from jsonb_array_elements(chosen) t(x);
 new_sels:=cfg.selections||jsonb_build_object(normal_group::text,chosen);
 select coalesce(jsonb_object_agg(g.group_id::text,coalesce(cfg.selections->g.group_id::text,'null')),'{}'),
        coalesce(jsonb_object_agg(g.group_id::text,coalesce(new_sels->g.group_id::text,'null')),'{}')
    into before_specs,after_specs from keystock.part_groups_v105 g where g.company_id=c and g.part_id=part.id;
 select * into donor from keystock.missing_components_v105 where company_id=c and id=(p->>'spare_source')::uuid and purpose='spare' for update;
 if not found or donor.part_id<>part.id or donor.specifications<>after_specs or donor.quantity-coalesce((select sum(m.quantity) from keystock.missing_components_v105 m where m.company_id=c and m.spare_source=donor.id),0)<part.units_per_pump
   or (select x.item_key from keystock.incomplete_units_v105 u join keystock.configurations x on (x.company_id,x.id)=(u.company_id,u.configuration_id) where u.company_id=c and u.id=donor.unit_id) is distinct from cfg.item_key then
   raise exception 'Select available spare stock with the exact replacement specifications and model';
 end if;
 d:=coalesce(nullif(p->>'date','')::date,(now() at time zone 'Asia/Kuala_Lumpur')::date);
 if d<coalesce(lot.received_on,(lot.fifo_at at time zone 'Asia/Kuala_Lumpur')::date)
    or d<(select effective_on from keystock.stock_events where company_id=c and id=donor.removed_event) then raise exception 'Replacement date cannot precede source stock or spare'; end if;
 names:=keystock.serial_list(p->'serials');
 if lot.serialised then
   if cardinality(names)<>1 then raise exception 'Enter the exact serial for the selected pump'; end if;
   select u.serial_key into chosen_serial_key from keystock.serial_units u where u.company_id=c and u.position_id=pos.id and u.serial_key=lower(names[1])
     and not exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.serial_key=u.serial_key);
   if chosen_serial_key is null then raise exception 'Selected serial is not eligible'; end if;
 elsif cardinality(names)>0 then raise exception 'The selected batch does not track serials'; end if;
 new_cfg:=keystock.receipt_configuration(c,cfg.item_key,new_sels,cfg.variant);
 target:=keystock.position_add(c,pos.lot_id,new_cfg,pos.location_id,1);
 update keystock.positions set quantity=quantity-1,edit_revision=edit_revision+1 where company_id=c and id=pos.id;
 event_id:=keystock.ledger_event(c,req,'reconfigure',d,pos.id,target,1,names,null,null,'',coalesce(p->>'reason',''),coalesce(p->>'reference',''),coalesce(p->>'remark',''));
 update keystock.serial_units u set position_id=target where u.company_id=c and u.serial_key=chosen_serial_key;
 insert into keystock.incomplete_units_v105(company_id,position_id,configuration_id,location_id,serial_key,closed_at)
  values(c,pos.id,cfg.id,pos.location_id,chosen_serial_key,now()) returning id into held;
 insert into keystock.missing_components_v105(company_id,unit_id,part_id,part_label,specifications,specification_labels,quantity,purpose,removed_event,restored_event,spare_source)
  values(c,held,part.id,part.label,before_specs,keystock.correction_selection_snapshot(c,before_specs),part.units_per_pump,'spare',event_id,event_id,donor.id);
 return jsonb_build_object('event_id',event_id,'destination_id',target);
end $$;

alter function keystock.api(text,jsonb) rename to api_v50115_prior;
revoke all on function keystock.api_v50115_prior(text,jsonb) from public,anon,authenticated;
create function keystock.api(p_action text,p jsonb default '{}') returns jsonb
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
revoke all on function keystock.save_critical_suboptions_v50115(text,jsonb),keystock.api(text,jsonb),keystock.movement_customer_v50115(text,jsonb),keystock.configuration_label_v50115(text,uuid),keystock.operator_name_v50115(text,uuid),keystock.snapshot_event_v50115(),keystock.cancel_batch_v50115(text,jsonb),keystock.replace_normal_v50115(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
create or replace function keystock.quotation_costs_v50088() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare tenant text:=public.keysuite_current_company_id(); result jsonb;
begin
 if auth.uid() is null or public.keysuite_has_access() is not true or nullif(tenant,'') is null
 or (keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock')::boolean is not true
 or (keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock_cost')::boolean is not true
 or coalesce(public.keysuite_permission_level('view_costing_breakdown'),'none')='none'
 then return '[]'; end if;
 select coalesce(jsonb_agg(to_jsonb(cost_row)),'[]') into result from (
 select cfg.item_key,i.model,i.brand,cfg.id,cfg.variant,
 not exists(select 1 from jsonb_object_keys(cfg.selections) s where not exists
 (select 1 from keystock.groups g where g.company_id=tenant and g.id::text=s and g.kind='linked')) as variant_only,
 max(l.unit_cost_myr) as cost,
 sum(available.quantity) as available
 from keystock.positions p join keystock.lots l on (l.company_id,l.id)=(p.company_id,p.lot_id)
 join keystock.configurations cfg on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
 join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
 cross join lateral (select p.quantity-coalesce((select sum(a.remaining) from keystock.allocations a
   where a.company_id=tenant and a.position_id=p.id),0) as quantity) available
 where p.company_id=tenant and available.quantity>0 and not i.independent and keystock.allowed_family(i.family)
 group by cfg.company_id,cfg.id,cfg.item_key,cfg.variant,cfg.selections,i.brand,i.model
 ) cost_row;
 return result;
end $$;
notify pgrst,'reload schema';
commit;
