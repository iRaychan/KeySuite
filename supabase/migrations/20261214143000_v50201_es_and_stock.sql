begin;

-- Copy configuration identities only. The browser and KeyBot share the approved engineering source.
lock table public.ks_products_es in share row exclusive mode;
do $$
begin
  if (select count(*) from public.ks_products_es where upper(model)='ES 65-16')<>1 then
    raise exception 'Expected one original ES 65-16 catalogue record';
  end if;
end $$;
insert into public.ks_products_es(id,model,source_row,rarity,variants)
select 'es-es-65-16h','ES 65-16H',(select coalesce(max(source_row),0)+1 from public.ks_products_es),'many',
  (select coalesce(jsonb_agg(jsonb_build_object('material',v->>'material','rarity','many',
    'priceUsd',null,'priceRmb',null,'priceMyr',null) order by n),'[]')
   from jsonb_array_elements(variants) with ordinality as t(v,n))
from public.ks_products_es
where upper(model)='ES 65-16'
  and not exists(select 1 from public.ks_products_es where regexp_replace(upper(model),'[^A-Z0-9]','','g')='ES6516H');

create function keystock.trace_serials_v50201(input jsonb) returns text[]
language plpgsql immutable set search_path='' as $$
declare names text[];
begin
  if input is null then return '{}'; end if;
  if jsonb_typeof(input)<>'array' or jsonb_array_length(input)>10000 then raise exception 'Enter a valid serial number list'; end if;
  select coalesce(array_agg(btrim(value) order by n),'{}') into names
  from jsonb_array_elements_text(input) with ordinality as t(value,n);
  if exists(select 1 from unnest(names) n where n is null or length(n) not between 1 and 128) then
    raise exception 'Serial numbers must contain 1 to 128 characters';
  end if;
  return names;
end $$;
revoke all on function keystock.trace_serials_v50201(jsonb) from public,anon,authenticated;

-- Use the ISO catalogue's exact per-model availability. Historical ISO rows,
-- mappings, costs and stock movements retain their original identities.
create function keystock.iso_active_configurations_v50201() returns text[]
language sql immutable set search_path='' as $$
 select array['CI / SS / SS / MS','CI / SS / SS / GP','CI / CI / SS / MS','CI / CI / SS / GP',
 'SS304','SS316','Duplex 2205','Duplex 2507']::text[]
$$;
alter function keystock.catalog() rename to catalogue_before_v50201;
create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
 with source as materialized (select * from keystock.catalogue_before_v50201()),
 active_iso as (
   select s.key,s.model,s.brand,coalesce((select jsonb_agg(v order by rank)
     from jsonb_array_elements(s.choices) v
     join unnest(keystock.iso_active_configurations_v50201()) with ordinality as a(code,rank)
       on a.code=v->>'code'),'[]'::jsonb) choices
   from source s where s.family='ISO'
 )
 select * from source where family<>'ISO'
 union all select key,'ISO',model,brand,choices from active_iso
 union all select regexp_replace(key,'^ISO:iso-','SO:so-'),'SO',
   'SO '||regexp_replace(model,'^ISO\s+','','i'),brand,choices from active_iso
$$;
revoke all on function keystock.catalog(),keystock.catalogue_before_v50201(),keystock.iso_active_configurations_v50201() from public,anon,authenticated;
insert into keystock.catalogue_order_defaults_v50120(scope,codes)
values('ISO',keystock.iso_active_configurations_v50201()),('SO',keystock.iso_active_configurations_v50201())
on conflict(scope) do update set codes=excluded.codes;
update keystock.catalogue_order_defaults_v50120 set codes=array_append(codes,'SO')
where scope='@series' and not ('SO'=any(codes));
update keystock.catalogue_order_v50120 set
 codes=array(select code from unnest(codes) with ordinality as x(code,n)
   where code=any(keystock.iso_active_configurations_v50201()) order by n),revision=revision+1
where scope='ISO' and not codes<@keystock.iso_active_configurations_v50201();

create table public.ks_so_component_prices_v50201 (
 family text not null default 'SO' check (family='SO'),
 kind text not null check (kind in ('seal','oring')),
 size_group text not null check (size_group in ('24','32','37','42','48','65','75')),
 material text not null,
 price_myr numeric(12,2) check (price_myr>=0 and price_myr<'Infinity'::numeric),
 primary key(family,kind,size_group,material),
 check ((kind='seal' and material in ('Car/Cer','SiC/SiC','Tungsten')) or
   (kind='oring' and material in ('Viton','EPDM','NBR')))
);
alter table public.ks_so_component_prices_v50201 enable row level security;
revoke all on public.ks_so_component_prices_v50201 from public,anon,authenticated;
grant select,insert,update on public.ks_so_component_prices_v50201 to authenticated;
create policy so_component_read on public.ks_so_component_prices_v50201 for select to authenticated
  using ((select public.keysuite_has_access()));
create policy so_component_write on public.ks_so_component_prices_v50201 for all to authenticated
  using ((select public.keysuite_has_access()) and lower((select public.keysuite_current_role()))='owner')
  with check ((select public.keysuite_has_access()) and lower((select public.keysuite_current_role()))='owner');
insert into public.ks_so_component_prices_v50201(kind,size_group,material)
select kind,size_group,material from unnest(array['24','32','37','42','48','65','75']) size_group
cross join (values('seal','Car/Cer'),('seal','SiC/SiC'),('seal','Tungsten'),
 ('oring','Viton'),('oring','EPDM'),('oring','NBR')) p(kind,material);

create or replace function keystock.take_stock(c text, req uuid, action text, p jsonb, d date)
returns jsonb language plpgsql volatile set search_path='' as $$
declare r record; pos keystock.positions%rowtype; reservation keystock.reservations%rowtype;
  res_id uuid; selected_position uuid:=(p->>'position_id')::uuid;
  cfg uuid:=(p->>'configuration_id')::uuid; loc uuid; destination uuid; dest_config uuid; target uuid;
  requested_qty numeric:=keystock.require_quantity(p->>'quantity'); pending numeric:=requested_qty; take numeric;
  submitted text[]:=case when action='issue' then keystock.trace_serials_v50201(p->'serials') else keystock.serial_list(p->'serials') end;
  names text[]; trace_names text[]; used int:=0; event_id uuid;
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
  elsif action='issue' then
    customer_name:=keystock.movement_customer_v50115(c,p);
    if cardinality(submitted)>0 and cardinality(submitted)<>requested_qty then
      raise exception 'Serial number count must match quantity';
    end if;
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
          from (select s.serial,s.serial_key from keystock.serial_units s
            where s.company_id=c and s.position_id=r.id
            and not exists(select 1 from keystock.reservation_serials_v50115 held
              where held.company_id=c and held.serial_key=s.serial_key and held.reservation_id is distinct from res_id)
            and (action='issue' or s.serial_key in (select lower(n) from unnest(submitted) n))
            and (action<>'fulfill' or not exists(select 1 from keystock.reservation_serials_v50115 held
              where held.company_id=c and held.reservation_id=res_id and held.position_id=r.id)
              or exists(select 1 from keystock.reservation_serials_v50115 held
              where held.company_id=c and held.reservation_id=res_id and held.serial_key=s.serial_key))
            order by (s.serial_key in (select lower(n) from unnest(submitted) n)) desc,s.serial_key
            limit case when action='issue' then take::int end) u
          where true ;
        if cardinality(names)<>take then raise exception 'Enter the serials for the exact FIFO stock being moved'; end if;
      end if;
      trace_names:=names;
      if action='issue' and cardinality(submitted)>0 then
        trace_names:=submitted[used+1:used+take::int];
      end if;
      used:=used+cardinality(trace_names);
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
        d,r.id,target,take,trace_names,res_id,null,customer_name,reason,reference,remark);
      update keystock.serial_units u set position_id=target,
        issued_by_event=case when action='issue' or action='fulfill' then event_id else null end
        where u.company_id=c and u.position_id=r.id and u.serial=any(names);
    end if;
    pending:=pending-take;
  end loop;
  if pending<>0 then raise exception 'Insufficient available stock for this exact configuration'; end if;
  if (action<>'issue' or cardinality(submitted)>0) and used<>cardinality(submitted) then raise exception 'Some serial numbers do not belong to this movement'; end if;
  if action='fulfill' then
    update keystock.reservations set fulfilled=fulfilled+requested_qty where company_id=c and id=res_id;
  end if;
  return jsonb_build_object('reservation_id',res_id);
end $$;

create or replace function keystock.manual_movement_v105(c text, req uuid, action text, p jsonb, d date) returns jsonb
language plpgsql set search_path='' as $$
declare
  pos keystock.positions%rowtype; lot keystock.lots%rowtype;
  q numeric:=keystock.require_quantity(p->>'quantity');
  names text[]:=case when action='issue' then keystock.trace_serials_v50201(p->'serials') else keystock.serial_list(p->'serials') end; matched text[]; target uuid; destination uuid;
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

  if action='issue' and cardinality(names)>0 and cardinality(names)<>q then raise exception 'Serial number count must match quantity'; end if;
  select coalesce(array_agg(u.serial order by u.serial_key),'{}') into matched
  from (select s.serial,s.serial_key from keystock.serial_units s
    where s.company_id=c and s.position_id=pos.id and (action='issue' or s.serial_key in (select lower(n) from unnest(names) n))
    and not exists(select 1 from keystock.reservation_serials_v50115 h where h.company_id=c and h.serial_key=s.serial_key)
    order by (s.serial_key in (select lower(n) from unnest(names) n)) desc,s.serial_key
    limit case when action='issue' and lot.serialised then q::int end) u;
  if (lot.serialised and (cardinality(matched)<>q or action<>'issue' and cardinality(matched)<>cardinality(names)))
    or (not lot.serialised and action<>'issue' and cardinality(names)>0) then raise exception 'Enter the exact serials for the selected batch'; end if;
  if action='transfer' then
    destination:=keystock.active_location(c,(p->>'location_id')::uuid);
    if destination=pos.location_id then raise exception 'Select a different location'; end if;
    target:=keystock.position_add(c,pos.lot_id,pos.configuration_id,destination,q);
  elsif action='reconfigure' then
    dest_config:=keystock.reconfigured(c,pos.configuration_id,(p->>'group_id')::uuid,(p->>'option_id')::uuid);
    target:=keystock.position_add(c,pos.lot_id,dest_config,pos.location_id,q);

  end if;
  update keystock.positions set quantity=quantity-q where company_id=c and id=pos.id;
  event_id:=keystock.ledger_event(c,req,action,d,pos.id,target,q,case when action='issue' and cardinality(names)>0 then names else matched end,null,null,case when action='issue' then keystock.movement_customer_v50115(c,p) else '' end,
    coalesce(btrim(p->>'reason'),''),coalesce(p->>'reference',''),coalesce(p->>'remark',''));
  update keystock.serial_units set position_id=target,issued_by_event=case when action='issue' then event_id end
    where company_id=c and position_id=pos.id and serial=any(matched);
  return jsonb_build_object('event_id',event_id);
end $$;

-- Untracked delivery trace numbers are event data. Returning a unit from an
-- untracked batch must not require a corresponding physical serial record.
alter function keystock.return_stock(text,uuid,jsonb,date) rename to return_stock_before_v50201;
create function keystock.return_stock(c text,req uuid,p jsonb,d date) returns void
language plpgsql volatile set search_path='' as $$
declare
  delivery keystock.stock_events%rowtype;
  pos keystock.positions%rowtype;
  lot keystock.lots%rowtype;
  q numeric:=keystock.require_quantity(p->>'quantity');
  names text[]:=keystock.trace_serials_v50201(p->'serials');
  returned numeric; destination uuid; target uuid;
begin
  select * into delivery from keystock.stock_events where company_id=c and id=(p->>'movement_id')::uuid and kind='issue';
  if not found then raise exception 'Select an original stock-out record'; end if;
  select * into strict pos from keystock.positions where company_id=c and id=delivery.source_id;
  select * into strict lot from keystock.lots where company_id=c and id=pos.lot_id;
  if lot.serialised then
    perform keystock.return_stock_before_v50201(c,req,p,d);
    return;
  end if;
  if d<delivery.effective_on then raise exception 'Return date cannot precede delivery'; end if;
  select coalesce(sum(quantity),0) into returned from keystock.stock_events where company_id=c and return_of=delivery.id;
  if q>delivery.quantity-returned then raise exception 'Quantity exceeds the unreturned delivery'; end if;
  if nullif(trim(p->>'reason'),'') is null or nullif(trim(p->>'reference'),'') is null then
    raise exception 'Return reason and reference required';
  end if;
  if cardinality(names)>0 and cardinality(names)<>q then raise exception 'Serial number count must match quantity'; end if;
  if exists(select 1 from (select lower(n) key,count(*) occurrences from unnest(names) n group by lower(n)) incoming
    where incoming.occurrences > (select count(*) from unnest(delivery.serials) issued where lower(issued)=incoming.key)
       - (select count(*) from keystock.stock_events e cross join lateral unnest(e.serials) s
          where e.company_id=c and e.return_of=delivery.id and lower(s)=incoming.key)) then
    raise exception 'Return serials must match outstanding trace records on the original delivery';
  end if;
  destination:=keystock.active_location(c,(p->>'location_id')::uuid);
  target:=keystock.position_add(c,pos.lot_id,pos.configuration_id,destination,q);
  perform keystock.ledger_event(c,req,'return',d,null,target,q,names,delivery.reservation_id,delivery.id,delivery.customer,
    trim(p->>'reason'),trim(p->>'reference'),coalesce(p->>'remark',''));
end $$;
revoke all on function keystock.return_stock(text,uuid,jsonb,date),
  keystock.return_stock_before_v50201(text,uuid,jsonb,date) from public,anon,authenticated;

alter function keystock.api(text,jsonb) rename to api_before_v50201;
revoke all on function keystock.api_before_v50201(text,jsonb) from public,anon,authenticated;

create function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  c text; permissions jsonb; result jsonb; needed text;
  original keystock.stock_events%rowtype; revised keystock.stock_events%rowtype;
  pos keystock.positions%rowtype; src keystock.positions%rowtype; lot keystock.lots%rowtype;
  delivery keystock.stock_events%rowtype;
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
  update keystock.stock_events set serials=case when p?'serials' then names else original.serials end,
    customer=buyer, customer_id=case when p?'customer_id' then nullif(p->>'customer_id','') else original.customer_id end,
    invoice_no=invoice,reason=coalesce(p->>'reason',original.reason), reference=coalesce(p->>'reference',original.reference),
    remark=coalesce(p->>'remark',original.remark),quantity=q,edit_revision=original.edit_revision+1,
    destination_location=case when p?'location_id' then (select label from keystock.locations where company_id=c and id=loc) else original.destination_location end
  where company_id=c and id=original.id returning * into revised;
  insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'movement_edited',
    jsonb_build_object('event_id',original.id,'before',to_jsonb(original),'after',to_jsonb(revised)));
  return jsonb_build_object('event_id',original.id,'revision',revised.edit_revision);
end $$;
alter table keystock.stock_events add column edit_revision integer not null default 0;
revoke all on function keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;

commit;
