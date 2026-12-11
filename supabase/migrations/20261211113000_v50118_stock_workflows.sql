begin;
-- Preserve existing receipt and link APIs, changing only approved behaviour.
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
   -- Append the link; recorded specification JSON and group identities are never rewritten.
   insert into keystock.part_groups_v105 values(c,part.id,linked_group);
 end if;
 if (exists(select 1 from keystock.missing_components_v105 m where m.company_id=c and m.part_id=part.id) or exists(select 1 from keystock.spare_batches_v50117 b where b.company_id=c and b.part_id=part.id)) and exists(select 1 from jsonb_array_elements(part.suboptions) old where not exists(select 1 from jsonb_array_elements(clean) n where n->>'group_id'=old->>'group_id' and n->>'option_id'=old->>'option_id')) then raise exception 'Retain existing historical specification links; add new valid links instead'; end if;
 update keystock.parts_v105 set suboptions=clean,revision=revision+1 where company_id=c and id=part.id;
 insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),'critical_suboptions_saved',
  jsonb_build_object('part_id',part.id,'before',part.suboptions,'after',clean));
 return jsonb_build_object('id',part.id,'suboptions',clean,'revision',part.revision+1);
end $$;

-- Immutable source removals and separate allocation ledger. No backfill guesses.
create or replace function keystock.manage_part_v105(c text, action text, p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  part keystock.parts_v105%rowtype;
  part_id uuid:=nullif(p->>'id','')::uuid;
  series text:=p->>'series_key';
  name text:=regexp_replace(btrim(p->>'label'),'\s+',' ','g');
  units integer:=(p->>'units_per_pump')::integer;
  mappings uuid[]; historical boolean; physical_group uuid:=nullif(p->>'normal_quantity_group','')::uuid;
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
      historical:=exists(select 1 from keystock.missing_components_v105 m where m.company_id=c and m.part_id=part.id) or exists(select 1 from keystock.spare_batches_v50117 b where b.company_id=c and b.part_id=part.id);
      if historical and (units<>part.units_per_pump or physical_group is distinct from part.normal_quantity_group or exists(select 1 from keystock.part_groups_v105 g where g.company_id=c and g.part_id=part.id and not g.group_id=any(mappings))) then
        raise exception 'Preserve historical links, physical quantity mapping and units per pump; new valid specification links may be added';
      end if;
      update keystock.parts_v105 set label=name,units_per_pump=units,normal_quantity_group=physical_group,revision=revision+1 where company_id=c and id=part_id;
      delete from keystock.part_groups_v105 g where g.company_id=c and g.part_id=part.id and not g.group_id=any(mappings);
    end if;
    insert into keystock.part_groups_v105 select c,part_id,g from unnest(mappings) x(g) on conflict do nothing;
  end if;
  insert into keystock.audit(company_id,actor,action,detail) values(c,auth.uid(),action,jsonb_build_object('part_id',part_id,'series_key',series));
  return jsonb_build_object('id',part_id);
end $$;
alter table keystock.reservations add column if not exists po_no text;
create table if not exists keystock.restoration_allocations_v50118(
 company_id text not null,id uuid not null default gen_random_uuid(),request_id uuid not null,
 missing_id uuid not null,quantity integer not null check(quantity>0),batch_id uuid,retained_id uuid,
 specifications jsonb not null,reference text not null,reason text not null,remark text not null,
 effective_on date not null,recorded_at timestamptz not null default clock_timestamp(),actor uuid not null,
 completed_event uuid,primary key(company_id,id),
 foreign key(company_id,missing_id) references keystock.missing_components_v105,
 foreign key(company_id,request_id) references keystock.stock_requests(company_id,id) deferrable initially deferred,
 foreign key(company_id,batch_id) references keystock.spare_batches_v50117,
 foreign key(company_id,retained_id) references keystock.missing_components_v105,
 foreign key(company_id,completed_event) references keystock.stock_events,
 check(batch_id is null or retained_id is null));
create index if not exists restoration_missing_v50118 on keystock.restoration_allocations_v50118(company_id,missing_id);
create index if not exists restoration_retained_v50118 on keystock.restoration_allocations_v50118(company_id,retained_id) where retained_id is not null;
alter table keystock.restoration_allocations_v50118 enable row level security;
revoke all on keystock.restoration_allocations_v50118 from public,anon,authenticated;

-- Existing explicit values are authoritative. Only supplement missing values
-- from the affected unit's original immutable configuration, using actual IDs.
create or replace function keystock.effective_missing_specs_v50118(c text,ident uuid) returns jsonb
language sql stable set search_path='' as $$
 select m.specifications||coalesce((select jsonb_object_agg(pg.group_id::text,
   coalesce(nullif(m.specifications->pg.group_id::text,'null'::jsonb),
            case when g.kind in ('linked','normal') then cfg.selections->pg.group_id::text end,'null'::jsonb))
   from keystock.part_groups_v105 pg join keystock.groups g on (g.company_id,g.id)=(pg.company_id,pg.group_id)
   where pg.company_id=c and pg.part_id=m.part_id),'{}'::jsonb)
 from keystock.missing_components_v105 m join keystock.incomplete_units_v105 u on (u.company_id,u.id)=(m.company_id,m.unit_id)
 join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
 where m.company_id=c and m.id=ident
$$;
create or replace function keystock.outstanding_v50118(c text,ident uuid) returns integer
language sql stable set search_path='' as $$
 select case when m.restored_event is not null then 0 else m.quantity-coalesce((select sum(a.quantity) from keystock.restoration_allocations_v50118 a where a.company_id=c and a.missing_id=ident),0)::integer end
 from keystock.missing_components_v105 m where m.company_id=c and m.id=ident
$$;
create or replace function keystock.retained_available_v50117(c text,ident uuid) returns integer
language sql stable set search_path='' as $$
 select coalesce((select m.quantity
  -coalesce((select sum(r.quantity) from keystock.missing_components_v105 r where r.company_id=c and r.spare_source=ident),0)
  -coalesce((select sum(r.quantity) from keystock.spare_movements_v50117 r where r.company_id=c and r.retained_id=ident and r.movement_type in ('sale','adjust')),0)
  -coalesce((select sum(a.quantity) from keystock.restoration_allocations_v50118 a where a.company_id=c and a.retained_id=ident),0)
 from keystock.missing_components_v105 m where m.company_id=c and m.id=ident and m.purpose='spare'),0)::integer
$$;

-- Unified source identity for both purchased and retained components.
create or replace function keystock.spare_source_v50118(c text,bid uuid,rid uuid) returns jsonb
language sql stable set search_path='' as $$
 select case when bid is not null then (select to_jsonb(b)-'company_id' from keystock.spare_batches_v50117 b where b.company_id=c and b.id=bid)
 else (select jsonb_build_object('id',m.id,'item_key',cfg.item_key,'part_id',m.part_id,'part_label',m.part_label,
 'specifications',keystock.effective_missing_specs_v50118(c,m.id),'specification_labels',m.specification_labels,
 'quantity',keystock.retained_available_v50117(c,m.id),'batch_no',l.batch_no,'location_id',u.location_id,
 'supplier',l.supplier,'received_on',e.effective_on,'created_at',e.recorded_at)
 from keystock.missing_components_v105 m join keystock.incomplete_units_v105 u on (u.company_id,u.id)=(m.company_id,m.unit_id)
 join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
 join keystock.positions p on (p.company_id,p.id)=(u.company_id,u.position_id)
 join keystock.lots l on (l.company_id,l.id)=(p.company_id,p.lot_id)
 join keystock.stock_events e on (e.company_id,e.id)=(m.company_id,m.removed_event)
 where m.company_id=c and m.id=rid and m.purpose='spare') end
$$;
create or replace function keystock.assert_spare_fifo_v50118(c text,src jsonb,bid uuid,rid uuid) returns void
language plpgsql set search_path='' as $$
begin
 if exists(select 1 from (
  select to_jsonb(b)-'company_id' candidate from keystock.spare_batches_v50117 b where b.company_id=c and b.quantity>0 and b.item_key=src->>'item_key' and b.part_id=(src->>'part_id')::uuid
  union all select keystock.spare_source_v50118(c,null,m.id) from keystock.missing_components_v105 m where m.company_id=c and m.purpose='spare' and m.part_id=(src->>'part_id')::uuid and keystock.retained_available_v50117(c,m.id)>0
 ) q where candidate->>'item_key'=src->>'item_key' and candidate->'specifications'=src->'specifications'
 and candidate->>'location_id' is not distinct from src->>'location_id'
 and ((candidate->>'received_on')::date,(candidate->>'created_at')::timestamptz,(candidate->>'id')::uuid)<((src->>'received_on')::date,(src->>'created_at')::timestamptz,coalesce(bid,rid)))
 then raise exception 'Select the oldest available matching spare receipt in this location for FIFO'; end if;
end $$;

create or replace function keystock.restore_group_v50118(c text,req uuid,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare ids uuid[]; qty_num numeric; q integer; pending integer; outstanding integer; n integer; available integer;
 missing record; first_cfg uuid; first_part uuid; first_specs jsonb; first_key text; held keystock.incomplete_units_v105%rowtype;
 bid uuid:=nullif(p->>'batch_id','')::uuid; rid uuid:=nullif(p->>'retained_id','')::uuid; src jsonb;
 d date:=nullif(p->>'date','')::date; why text:=nullif(btrim(p->>'reason'),''); ref text:=nullif(btrim(p->>'replacement_reference'),'');
 remark text:=coalesce(p->>'remark',''); completed uuid; entry_id uuid; result jsonb; total bigint:=0;
begin
 if d is null or not isfinite(d) or why is null then raise exception 'Date and reason required'; end if;
 if jsonb_typeof(p->'missing_ids') is distinct from 'array' or jsonb_array_length(p->'missing_ids') not between 1 and 10000 then raise exception 'Select missing component records'; end if;
 select array_agg(v::uuid) into ids from jsonb_array_elements_text(p->'missing_ids') t(v);
 if cardinality(ids)<>(select count(distinct v) from unnest(ids) t(v)) then raise exception 'Duplicate missing records'; end if;
 qty_num:=(p->>'quantity')::numeric;
 if qty_num is null or not(qty_num between 1 and 1000000000) or qty_num<>trunc(qty_num) then raise exception 'Enter a positive whole restoration quantity'; end if;
 q:=qty_num::integer;pending:=q;
 if bid is not null and rid is not null then raise exception 'Select one replacement source'; end if;
 if coalesce(p->>'batch_method','manual') not in ('manual','fifo') then raise exception 'Invalid batch selection method'; end if;
 -- Caller holds the existing company transaction lock. Validate the entire group before any debits.
 for missing in select m.*,u.configuration_id,cfg.item_key,e.effective_on,keystock.effective_missing_specs_v50118(c,m.id) effective_specs,keystock.outstanding_v50118(c,m.id) remaining
  from keystock.missing_components_v105 m join keystock.incomplete_units_v105 u on (u.company_id,u.id)=(m.company_id,m.unit_id)
  join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
  join keystock.stock_events e on (e.company_id,e.id)=(m.company_id,m.removed_event)
  where m.company_id=c and m.id=any(ids) and m.restored_event is null and u.closed_at is null
  order by e.effective_on,e.recorded_at,m.id for update of m,u loop
  if first_cfg is null then first_cfg:=missing.configuration_id;first_part:=missing.part_id;first_specs:=missing.effective_specs;first_key:=missing.item_key;
  elsif first_cfg<>missing.configuration_id or first_part<>missing.part_id or first_specs is distinct from missing.effective_specs then raise exception 'Restoration records must have the same exact configuration, component and specifications'; end if;
  if d<missing.effective_on then raise exception 'Restoration cannot precede removal'; end if;
  total:=total+missing.remaining;
 end loop;
 if (select count(*) from keystock.missing_components_v105 m where m.company_id=c and m.id=any(ids) and m.restored_event is null)<>cardinality(ids) or first_cfg is null or q>total then raise exception 'Restoration exceeds outstanding missing quantity or records changed'; end if;
 if bid is not null or rid is not null then
  if bid is not null then perform 1 from keystock.spare_batches_v50117 where company_id=c and id=bid for update;else perform 1 from keystock.missing_components_v105 where company_id=c and id=rid for update;end if;
  src:=keystock.spare_source_v50118(c,bid,rid);
  if src is null or src->>'item_key' is distinct from first_key or (src->>'part_id')::uuid is distinct from first_part or src->'specifications' is distinct from first_specs then raise exception 'Replacement must match exact model, component and specifications'; end if;
  if exists(select 1 from jsonb_each(first_specs) x join keystock.groups g on g.company_id=c and g.id::text=x.key where g.kind in ('linked','normal') and x.value='null'::jsonb)
    or first_specs<>'{}'::jsonb and not exists(select 1 from jsonb_each(first_specs) x where x.value<>'null'::jsonb) then raise exception 'Required specification is unresolved; use a verified external replacement'; end if;
  available:=(src->>'quantity')::integer;
  if q>available then raise exception 'Insufficient compatible spare stock'; end if;
  if d<(src->>'received_on')::date then raise exception 'Restoration cannot precede spare receipt or removal'; end if;
  if p->>'batch_method'='fifo' then perform keystock.assert_spare_fifo_v50118(c,src,bid,rid);end if;
  ref:='Spare batch '||(src->>'batch_no');
 elsif ref is null then raise exception 'Enter the external replacement reference'; end if;
 for missing in select m.*,e.effective_on,keystock.outstanding_v50118(c,m.id) remaining from keystock.missing_components_v105 m join keystock.stock_events e on (e.company_id,e.id)=(m.company_id,m.removed_event) where m.company_id=c and m.id=any(ids) and m.restored_event is null order by e.effective_on,e.recorded_at,m.id loop
  exit when pending=0;
  n:=least(pending,missing.remaining);continue when n<=0;
  select * into strict held from keystock.incomplete_units_v105 where company_id=c and id=missing.unit_id and closed_at is null;
  entry_id:=gen_random_uuid();completed:=null;
  if n=missing.remaining then
   -- Complete the original removal once, without rewriting its snapshot. The
   -- existing routine closes the actual pump only when every part is restored.
   result:=keystock.restore_part_v105(c,req,jsonb_build_object('missing_id',missing.id,'part_id',missing.part_id,'quantity',missing.quantity,
    'specifications',missing.specifications,'replacement_reference',ref,'reason',why,'remark',remark),d);
   completed:=(result->>'event_id')::uuid;
  end if;
  insert into keystock.restoration_allocations_v50118(company_id,id,request_id,missing_id,quantity,batch_id,retained_id,specifications,reference,reason,remark,effective_on,actor,completed_event)
   values(c,entry_id,req,missing.id,n,bid,rid,first_specs,ref,why,remark,d,auth.uid(),completed);
  if src is not null then
   if bid is not null then update keystock.spare_batches_v50117 set quantity=quantity-n where company_id=c and id=bid;end if;
   insert into keystock.spare_movements_v50117(company_id,request_id,batch_id,retained_id,destination_missing_id,destination_unit_id,destination_lot_id,item_key,part_id,part_label,specifications,specification_labels,source_batch_no,location_id,destination_location_id,supplier,unit_cost_myr,movement_type,quantity,quantity_before,quantity_after,reason,remark,effective_on,actor)
    values(c,entry_id,bid,rid,missing.id,held.id,(select lot_id from keystock.positions where company_id=c and id=held.position_id),first_key,first_part,missing.part_label,first_specs,keystock.correction_selection_snapshot(c,first_specs),src->>'batch_no',nullif(src->>'location_id','')::uuid,held.location_id,coalesce(src->>'supplier',''),(src->>'unit_cost_myr')::numeric,'repair',n,available,available-n,why,remark,d,auth.uid());
   available:=available-n;
  end if;
  pending:=pending-n;
 end loop;
 if pending<>0 then raise exception 'Restoration allocation failed';end if;
 return jsonb_build_object('saved',true,'request_id',req,'restored_quantity',q,'remaining_quantity',available);
end $$;

-- Protect the older RPC surface as well: both legacy restoration forms and
-- grouped forms must pass the same transaction and compatibility checks.
do $$ begin
 if to_regprocedure('keystock.api_v50118_prior(text,jsonb)') is null then alter function keystock.api(text,jsonb) rename to api_v50118_prior;end if;
end $$;
revoke all on function keystock.api_v50118_prior(text,jsonb) from public,anon,authenticated;
create or replace function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare c text; perms jsonb; req uuid; prior keystock.stock_requests%rowtype; answer jsonb; payload jsonb; src jsonb;
begin
 if auth.uid() is null or public.keysuite_has_access() is not true then raise exception 'Access denied' using errcode='42501';end if;
 c:=public.keysuite_current_company_id();if nullif(c,'') is null then raise exception 'Company required';end if;
 perms:=keystock.ledger_permissions(c,lower(public.keysuite_current_role()));
 if perms->>'view_stock' is distinct from 'true' then raise exception 'View Stock permission required' using errcode='42501';end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>4000000 then raise exception 'Invalid stock request';end if;
 if p_action='state' then
  answer:=keystock.api_v50118_prior(p_action,p);
  if p->>'stock_client' is distinct from 'v105' then return answer;end if;
  return answer||jsonb_build_object('stock_workflows_version','v50118','missing_components',coalesce((select jsonb_agg(m||jsonb_build_object(
   'effective_specifications',keystock.effective_missing_specs_v50118(c,(m->>'id')::uuid),'outstanding_quantity',keystock.outstanding_v50118(c,(m->>'id')::uuid),
   'restoration_allocations',coalesce((select jsonb_agg(to_jsonb(a)-'company_id' order by a.recorded_at,a.id) from keystock.restoration_allocations_v50118 a where a.company_id=c and a.missing_id=(m->>'id')::uuid),'[]')))
   from jsonb_array_elements(coalesce(answer->'missing_components','[]')) t(m)),'[]'));
 end if;
 if p_action in ('restore_group','spare_repair','ledger_restore_parts') then
  if perms->>'move_stock' is distinct from 'true' or p->>'stock_client' is distinct from 'v105' then raise exception 'KeyStock permission required' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  req:=nullif(p->>'request_id','')::uuid;if req is null then raise exception 'Request ID required';end if;
  select * into prior from keystock.stock_requests where company_id=c and id=req;
  if found then
   if prior.actor<>auth.uid() or prior.action not in (p_action,case when p_action='ledger_restore_parts' then 'restore_parts' else p_action end) or prior.fingerprint<>md5(p::text) then raise exception 'Request ID already used for a different operation';end if;
   return prior.result||'{"already_saved":true}';
  end if;
  payload:=p;
  if p_action<>'restore_group' then payload:=payload||jsonb_build_object('missing_ids',jsonb_build_array(p->>'missing_id'));end if;
  if p_action='ledger_restore_parts' then
   if not exists(select 1 from keystock.missing_components_v105 m where m.company_id=c and m.id=(p->>'missing_id')::uuid and m.part_id=(p->>'part_id')::uuid and (m.specifications=p->'specifications' or keystock.effective_missing_specs_v50118(c,m.id)=p->'specifications')) then raise exception 'Replacement must match part and specifications';end if;
   payload:=payload||jsonb_build_object('retained_id',p->>'spare_source');
  end if;
  answer:=keystock.restore_group_v50118(c,req,payload);
  insert into keystock.stock_requests values(c,req,auth.uid(),p_action,md5(p::text),answer);
  return answer;
 end if;
 if p_action='ledger_reserve' then
  if perms->>'reserve_stock' is distinct from 'true' then raise exception 'KeyStock permission required' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  if exists(select 1 from keystock.stock_requests where company_id=c and id=nullif(p->>'request_id','')::uuid) then return keystock.api_v50118_prior(p_action,p);end if;
  if nullif(btrim(keystock.movement_customer_v50115(c,p)),'') is null then raise exception 'Customer required';end if;
  answer:=keystock.api_v50118_prior(p_action,p);
  if not coalesce((answer->>'already_saved')::boolean,false) and p?'po_no' then
   update keystock.reservations set po_no=nullif(btrim(p->>'po_no'),'') where company_id=c and id=(answer->>'reservation_id')::uuid;
  end if;
  return answer;
 end if;
 if p_action='part_save' then
  if perms->>'manage_stock_dropdowns' is distinct from 'true' or p->>'stock_client' is distinct from 'v105' then raise exception 'KeyStock permission required' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  return keystock.manage_part_v105(c,p_action,p);
 end if;
 if p_action='spare_remove' and p->>'batch_method'='fifo' then
  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  -- The earlier allocator checked the raw historical JSON. Validate the
  -- enriched identity first, then call its exact selected-source transaction.
  select * into prior from keystock.stock_requests where company_id=c and id=nullif(p->>'request_id','')::uuid;
  if found and prior.fingerprint=md5(p::text) then return keystock.api_v50118_prior(p_action,p);end if;
  if not found then
   src:=keystock.spare_source_v50118(c,nullif(p->>'batch_id','')::uuid,nullif(p->>'retained_id','')::uuid);
   if src is not null then perform keystock.assert_spare_fifo_v50118(c,src,nullif(p->>'batch_id','')::uuid,nullif(p->>'retained_id','')::uuid);end if;
  end if;
  return keystock.api_v50118_prior(p_action,p||'{"batch_method":"manual","original_batch_method":"fifo"}');
 end if;
 return keystock.api_v50118_prior(p_action,p);
end $$;
revoke all on function keystock.api(text,jsonb),keystock.effective_missing_specs_v50118(text,uuid),keystock.outstanding_v50118(text,uuid),keystock.retained_available_v50117(text,uuid),keystock.spare_source_v50118(text,uuid,uuid),keystock.assert_spare_fifo_v50118(text,jsonb,uuid,uuid),keystock.restore_group_v50118(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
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
    if coalesce(p->>'individual_rows','false')<>'true' and row_variant<>receipt_variant then raise exception 'Configuration mismatch for %',product; end if;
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
    if ((required and not (p ? 'shared_variant') and coalesce(p->>'individual_rows','false')<>'true') or cardinality(names)>0) and cardinality(names)<>q then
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
notify pgrst,'reload schema';
commit;

