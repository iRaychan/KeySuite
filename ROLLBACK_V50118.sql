-- Guarded rollback *before* Phase 004-specific records / specification enrichment.
-- Never delete tables, PO fields, receipt lots or historical records.
begin;
lock table keystock.restoration_allocations_v50118,keystock.reservations,keystock.part_groups_v105,keystock.missing_components_v105 in share row exclusive mode;
do $$ begin
 if exists(select 1 from keystock.restoration_allocations_v50118) or exists(select 1 from keystock.reservations where po_no is not null) or exists(select 1 from keystock.missing_components_v105 m where m.specifications is distinct from keystock.effective_missing_specs_v50118(m.company_id,m.id)) then
  raise exception 'Phase 004 transactions or enriched history exist; retain the new schema and use forward recovery instead of reverting the API';
 end if;
end $$;
create or replace function keystock.save_critical_suboptions_v50115(c text,p jsonb) returns jsonb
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
create or replace function keystock.retained_available_v50117(c text,ident uuid) returns integer
language sql stable set search_path='' as $$
 select coalesce((select m.quantity
  -coalesce((select sum(r.quantity) from keystock.missing_components_v105 r where r.company_id=c and r.spare_source=ident),0)
  -coalesce((select sum(r.quantity) from keystock.spare_movements_v50117 r where r.company_id=c and r.retained_id=ident and r.movement_type in ('sale','adjust')),0)
 from keystock.missing_components_v105 m where m.company_id=c and m.id=ident and m.purpose='spare'),0)::integer
$$;
create or replace function keystock.api(p_action text,p jsonb default '{}') returns jsonb language sql security definer set search_path='' as $$ select keystock.api_v50118_prior(p_action,p) $$;
revoke all on function keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;

