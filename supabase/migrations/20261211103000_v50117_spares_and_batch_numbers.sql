begin;
-- Additive only. One date sequence per company shared by pump and loose-spare receipts.
create table if not exists keystock.batch_daily_sequence_v50117(
 company_id text not null, batch_date date not null,
 last_number integer not null check(last_number between 1 and 999),
 primary key(company_id,batch_date));
alter table keystock.batch_daily_sequence_v50117 enable row level security;
revoke all on keystock.batch_daily_sequence_v50117 from public,anon,authenticated;
create or replace function keystock.next_batch_number_v50117(c text,d date) returns text
language plpgsql set search_path='' as $$
declare n integer;
begin
 if d is null or not isfinite(d) or d<date '2000-01-01' or d>=date '2100-01-01' then
   raise exception 'Batch date must be within 2000–2099 for YYMMDD numbering'; end if;
 insert into keystock.batch_daily_sequence_v50117 as s(company_id,batch_date,last_number)
 values(c,d,1) on conflict(company_id,batch_date) do update set last_number=s.last_number+1
 where s.last_number<999 returning last_number into n;
 if n is null then raise exception 'Batch numbering capacity (999 receipts) reached for %; contact your administrator',d; end if;
 return to_char(d,'YYMMDD')||'-'||lpad(n::text,3,'0');
end $$;
revoke all on function keystock.next_batch_number_v50117(text,date) from public,anon,authenticated;
alter table keystock.lots add column if not exists batch_no text;
-- Lock receipt creation for the deterministic backfill. Preserve all IDs and timestamps.
lock table keystock.lots in share row exclusive mode;
do $$ declare b record; begin
 for b in select company_id,id,coalesce(received_on,(fifo_at at time zone 'Asia/Kuala_Lumpur')::date) d
  from keystock.lots where batch_no is null order by company_id,d,fifo_at,id loop
  update keystock.lots set batch_no=keystock.next_batch_number_v50117(b.company_id,b.d)
   where company_id=b.company_id and id=b.id and batch_no is null;
 end loop;
end $$;
alter table keystock.lots alter column batch_no set not null;
create unique index if not exists lots_batch_no_v50117 on keystock.lots(company_id,batch_no);
create or replace function keystock.assign_lot_batch_v50117() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
   new.batch_no:=keystock.next_batch_number_v50117(new.company_id,coalesce(new.received_on,(new.fifo_at at time zone 'Asia/Kuala_Lumpur')::date));
 elsif new.batch_no is distinct from old.batch_no or new.company_id is distinct from old.company_id then
   raise exception 'Permanent batch number and company cannot be changed';
 end if;
 return new;
end $$;
revoke all on function keystock.assign_lot_batch_v50117() from public,anon,authenticated;
drop trigger if exists lot_batch_no_v50117 on keystock.lots;
create trigger lot_batch_no_v50117 before insert or update of batch_no,company_id on keystock.lots
for each row execute function keystock.assign_lot_batch_v50117();

-- Loose receipts cannot be represented by the existing missing_components table:
-- every old record requires an incomplete pump and removal event. Retain those
-- donor records and their restoration links; model loose purchases separately.
create table if not exists keystock.spare_batches_v50117(
 company_id text not null,id uuid not null default gen_random_uuid(),batch_no text not null,
 item_key text not null,part_id uuid not null,part_label text not null,
 specifications jsonb not null check(jsonb_typeof(specifications)='object'),
 specification_labels jsonb not null,
 original_quantity integer not null check(original_quantity>0),
 quantity integer not null check(quantity>=0 and quantity<=original_quantity),
 unit_cost_myr numeric check(unit_cost_myr>=0 and unit_cost_myr<1000000000000),
 supplier_id uuid not null,supplier text not null,location_id uuid not null,
 received_on date not null,created_at timestamptz not null default clock_timestamp(),remark text not null default '',
 primary key(company_id,id),unique(company_id,batch_no),
 foreign key(company_id,item_key) references keystock.items,
 foreign key(company_id,part_id) references keystock.parts_v105,
 foreign key(company_id,supplier_id) references keystock.suppliers,
 foreign key(company_id,location_id) references keystock.locations);
create index if not exists spare_batch_model_v50117 on keystock.spare_batches_v50117(company_id,item_key,part_id,received_on,created_at,id);
create table if not exists keystock.spare_movements_v50117(
 company_id text not null,id uuid not null default gen_random_uuid(),request_id uuid not null,
 batch_id uuid,retained_id uuid,destination_missing_id uuid,destination_unit_id uuid,destination_lot_id uuid,
 item_key text not null,part_id uuid not null,part_label text not null,specifications jsonb not null,
 specification_labels jsonb not null,source_batch_no text not null,location_id uuid,
 destination_location_id uuid,supplier text not null default '',unit_cost_myr numeric,
 movement_type text not null check(movement_type in ('receive','sale','adjust','repair')),
 quantity integer not null check(quantity>0),quantity_before integer not null check(quantity_before>=0),
 quantity_after integer not null check(quantity_after>=0),reason text not null,remark text not null default '',
 effective_on date not null,recorded_at timestamptz not null default clock_timestamp(),actor uuid not null,
 primary key(company_id,id),unique(company_id,request_id),
 check((batch_id is not null)<>(retained_id is not null)),
 check(quantity_after=quantity_before+case when movement_type='receive' then quantity else -quantity end),
 foreign key(company_id,batch_id) references keystock.spare_batches_v50117,
 foreign key(company_id,retained_id) references keystock.missing_components_v105,
 foreign key(company_id,destination_missing_id) references keystock.missing_components_v105,
 foreign key(company_id,destination_unit_id) references keystock.incomplete_units_v105,
 foreign key(company_id,destination_lot_id) references keystock.lots);
create index if not exists spare_move_retained_v50117 on keystock.spare_movements_v50117(company_id,retained_id) where retained_id is not null;
alter table keystock.spare_batches_v50117 enable row level security;
alter table keystock.spare_movements_v50117 enable row level security;
revoke all on keystock.spare_batches_v50117,keystock.spare_movements_v50117 from public,anon,authenticated;
create or replace function keystock.retained_available_v50117(c text,ident uuid) returns integer
language sql stable set search_path='' as $$
 select coalesce((select m.quantity
  -coalesce((select sum(r.quantity) from keystock.missing_components_v105 r where r.company_id=c and r.spare_source=ident),0)
  -coalesce((select sum(r.quantity) from keystock.spare_movements_v50117 r where r.company_id=c and r.retained_id=ident and r.movement_type in ('sale','adjust')),0)
 from keystock.missing_components_v105 m where m.company_id=c and m.id=ident and m.purpose='spare'),0)::integer
$$;
revoke all on function keystock.retained_available_v50117(text,uuid) from public,anon,authenticated;

-- Build a receipt from an exact component mapping. NULL is the existing
-- explicit unassigned specification, not a wildcard for repair.
create or replace function keystock.validate_spare_specs_v50117(c text,k text,part uuid,s jsonb) returns void
language plpgsql set search_path='' as $$
declare g record; v jsonb; ids text[];
begin
 if jsonb_typeof(s) is distinct from 'object' then raise exception 'Supply exact component specifications'; end if;
 if (select count(*) from jsonb_object_keys(s))<>(select count(*) from keystock.part_groups_v105 x where x.company_id=c and x.part_id=part) then
  raise exception 'Supply every linked component specification'; end if;
 for g in select grp.* from keystock.part_groups_v105 x join keystock.groups grp on (grp.company_id,grp.id)=(x.company_id,x.group_id)
  where x.company_id=c and x.part_id=part loop
  if g.retired or not (s ? g.id::text) or not exists(select 1 from keystock.effective_groups(c,k) e where e.id=g.id) then
   raise exception 'Invalid or retired component specification group'; end if;
  v:=s->g.id::text;
  if v='null'::jsonb then continue; end if;
  if g.series_key is not null and g.kind='normal' then
   if jsonb_typeof(v)<>'array' then raise exception 'Select Normal Group options'; end if;
   select coalesce(array_agg(a order by a),'{}') into ids from jsonb_array_elements_text(v) z(a);
   if to_jsonb(ids)<>v or cardinality(ids)<>(select count(distinct a) from unnest(ids) z(a)) then raise exception 'Invalid specification list'; end if;
  else
   if jsonb_typeof(v)<>'string' then raise exception 'Select one specification option'; end if;
   ids:=array[v#>>'{}'];
  end if;
  if exists(select 1 from unnest(ids) z(a) where not exists(select 1 from keystock.options o where o.company_id=c and o.group_id=g.id and o.id::text=z.a and not o.retired)) then
   raise exception 'Invalid or retired specification option'; end if;
 end loop;
end $$;
revoke all on function keystock.validate_spare_specs_v50117(text,text,uuid,jsonb) from public,anon,authenticated;

-- Wrap rather than rewrite the prior APIs. All new mutations acquire the same
-- tenant transaction lock as pump operations; duplicate requests are idempotent.
do $$ begin
 if to_regprocedure('keystock.api_v50117_prior(text,jsonb)') is null then
  alter function keystock.api(text,jsonb) rename to api_v50117_prior;
 end if;
end $$;
revoke all on function keystock.api_v50117_prior(text,jsonb) from public,anon,authenticated;
create or replace function keystock.api(p_action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare c text; perms jsonb; req uuid; oldreq keystock.stock_requests%rowtype; answer jsonb;
 d date; why text; typ text; q integer; qty_num numeric; before_qty integer; after_qty integer;
 b keystock.spare_batches_v50117%rowtype; donor keystock.missing_components_v105%rowtype;
 missing keystock.missing_components_v105%rowtype; held keystock.incomplete_units_v105%rowtype;
 part keystock.parts_v105%rowtype; item record; source_pos keystock.positions%rowtype;
 source_lot keystock.lots%rowtype; donor_unit keystock.incomplete_units_v105%rowtype;
 source_id uuid; retained_id uuid; loc uuid; dest_loc uuid; supplier_id uuid; supplier_label text;
 cost numeric; k text; specs jsonb; labels jsonb; batch_number text; dest_key text;
 movement_id uuid; source_date date; source_time timestamptz; source_tie uuid;
begin
 if auth.uid() is null or public.keysuite_has_access() is not true then raise exception 'Access denied' using errcode='42501'; end if;
 c:=public.keysuite_current_company_id();
 if nullif(c,'') is null then raise exception 'Company required'; end if;
 perms:=keystock.ledger_permissions(c,lower(public.keysuite_current_role()));
 if perms->>'view_stock' is distinct from 'true' then raise exception 'View Stock permission required' using errcode='42501'; end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>4000000 then raise exception 'Invalid stock request'; end if;
 if p_action='state' then
  answer:=keystock.api_v50117_prior(p_action,p);
  if p->>'stock_client' is distinct from 'v105' then return answer; end if;
  return answer||jsonb_build_object('spare_stock_version','v50117',
   'missing_components',coalesce((select jsonb_agg(m||jsonb_build_object('spare_available',keystock.retained_available_v50117(c,(m->>'id')::uuid)))
      from jsonb_array_elements(coalesce(answer->'missing_components','[]')) t(m)),'[]'),
   'spare_batches',coalesce((select jsonb_agg(case when perms->>'view_stock_cost'='true' then to_jsonb(x)-'company_id'
      else to_jsonb(x)-'company_id'-'unit_cost_myr' end order by x.received_on,x.created_at,x.id)
      from keystock.spare_batches_v50117 x where x.company_id=c),'[]'),
   'spare_movements',coalesce((select jsonb_agg((case when perms->>'view_stock_cost'='true' then to_jsonb(x)-'company_id'
      else to_jsonb(x)-'company_id'-'unit_cost_myr' end)||jsonb_build_object('operator_name',keystock.operator_name_v50115(c,x.actor))
      order by x.recorded_at desc,x.id) from keystock.spare_movements_v50117 x where x.company_id=c),'[]'));
 end if;
 -- Guard the old retained donor consumption paths against independent disposals.
 if p_action in ('ledger_restore_parts','ledger_replace_normal') and nullif(p->>'spare_source','') is not null then
  perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
  if not exists(select 1 from keystock.stock_requests where company_id=c and id=nullif(p->>'request_id','')::uuid) then
   if p_action='ledger_restore_parts' then
    select quantity into q from keystock.missing_components_v105 where company_id=c and id=(p->>'missing_id')::uuid;
   else select units_per_pump into q from keystock.parts_v105 where company_id=c and id=(p->>'part_id')::uuid; end if;
   if q is null or keystock.retained_available_v50117(c,(p->>'spare_source')::uuid)<q then raise exception 'Insufficient retained spare stock'; end if;
  end if;
 end if;
 if p_action not in ('spare_receive','spare_remove','spare_repair') then
  -- Do not retire locations or part definitions with independent spares still on hand.
  if p_action in ('delete_location','location','part_retire','part_save') then
   perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
   if (p_action='delete_location' or p_action='location' and p->>'retired'='true') and
     exists(select 1 from keystock.spare_batches_v50117 x where x.company_id=c and x.location_id=nullif(p->>'id','')::uuid and x.quantity>0) then
     raise exception 'Location contains loose spare stock'; end if;
   if p_action='part_retire' and exists(select 1 from keystock.spare_batches_v50117 x where x.company_id=c and x.part_id=nullif(p->>'id','')::uuid and x.quantity>0) then
     raise exception 'Reconcile loose spare stock before retiring the component'; end if;
   if p_action='part_save' and nullif(p->>'id','') is not null and
     exists(select 1 from keystock.spare_batches_v50117 x where x.company_id=c and x.part_id=(p->>'id')::uuid and x.quantity>0) and
     (select coalesce(array_agg(v::uuid order by v::uuid),'{}'::uuid[]) from jsonb_array_elements_text(coalesce(p->'group_ids','[]')) t(v))
        is distinct from (select coalesce(array_agg(x.group_id order by x.group_id),'{}'::uuid[]) from keystock.part_groups_v105 x where x.company_id=c and x.part_id=(p->>'id')::uuid) then
     raise exception 'Reconcile loose spare stock before changing component specification links'; end if;
  end if;
  return keystock.api_v50117_prior(p_action,p);
 end if;
 typ:=case p_action when 'spare_receive' then 'receive' when 'spare_repair' then 'repair' else p->>'movement_type' end;
 if typ is null or typ not in ('receive','sale','adjust','repair') or p_action='spare_remove' and typ not in ('sale','adjust') then raise exception 'Invalid spare movement type'; end if;
 if perms->>(case typ when 'receive' then 'receive_stock' when 'sale' then 'confirm_stock_out' when 'adjust' then 'adjust_stock' else 'move_stock' end) is distinct from 'true' then
  raise exception 'KeyStock permission required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('keystock:'||c,0));
 req:=nullif(p->>'request_id','')::uuid;
 if req is null then raise exception 'Request ID required'; end if;
 select * into oldreq from keystock.stock_requests where company_id=c and id=req;
 if found then
  if oldreq.actor<>auth.uid() or oldreq.action<>p_action or oldreq.fingerprint<>md5(p::text) then raise exception 'Request ID already used for a different operation'; end if;
  return oldreq.result||'{"already_saved":true}';
 end if;
 d:=nullif(p->>'date','')::date; why:=nullif(btrim(p->>'reason'),'');
 if d is null or not isfinite(d) or why is null then raise exception 'Date and reason required'; end if;
 qty_num:=(p->>'quantity')::numeric;
 if qty_num is null or not(qty_num between 1 and 1000000000) or qty_num<>trunc(qty_num) then raise exception 'Enter a positive whole spare quantity'; end if;
 q:=qty_num::integer;
 if typ='receive' then
  k:=p->>'item_key';
  select * into item from keystock.catalog() x where x.key=k;
  if not found then select * into item from keystock.items x where x.company_id=c and x.key=k; end if;
  if item.key is null then raise exception 'Unknown stock model'; end if;
  insert into keystock.items(company_id,key,family,model,brand) values(c,k,item.family,item.model,item.brand) on conflict do nothing;
  select * into part from keystock.parts_v105 x where x.company_id=c and x.id=(p->>'part_id')::uuid and x.series_key=item.family and not x.retired;
  if not found then raise exception 'Select an active component for this model'; end if;
  specs:=p->'specifications'; perform keystock.validate_spare_specs_v50117(c,k,part.id,specs);
  labels:=keystock.correction_selection_snapshot(c,specs);
  loc:=keystock.active_location(c,(p->>'location_id')::uuid);
  supplier_id:=(p->>'supplier_id')::uuid;
  select s.label into supplier_label from keystock.suppliers s where s.company_id=c and s.id=supplier_id and not s.retired;
  if not found then raise exception 'Select an active supplier'; end if;
  if p?'unit_cost_myr' and nullif(p->>'unit_cost_myr','') is not null then
   if perms->>'view_stock_cost' is distinct from 'true' then raise exception 'Stock cost permission required' using errcode='42501'; end if;
   cost:=(p->>'unit_cost_myr')::numeric;
   if not(cost>=0 and cost<1000000000000) then raise exception 'Invalid unit cost'; end if;
  end if;
  batch_number:=keystock.next_batch_number_v50117(c,d);
  insert into keystock.spare_batches_v50117(company_id,batch_no,item_key,part_id,part_label,specifications,specification_labels,
   original_quantity,quantity,unit_cost_myr,supplier_id,supplier,location_id,received_on,remark)
   values(c,batch_number,k,part.id,part.label,specs,labels,q,q,cost,supplier_id,supplier_label,loc,d,coalesce(p->>'remark',''))
   returning * into b;
  source_id:=b.id;before_qty:=0;after_qty:=q;
 else
  source_id:=nullif(p->>'batch_id','')::uuid;retained_id:=nullif(p->>'retained_id','')::uuid;
  if (source_id is null)=(retained_id is null) then raise exception 'Select exactly one spare batch'; end if;
  if coalesce(p->>'batch_method','manual') not in ('manual','fifo') then raise exception 'Invalid batch selection method'; end if;
  if source_id is not null then
   select * into b from keystock.spare_batches_v50117 x where x.company_id=c and x.id=source_id for update;
   if not found then raise exception 'Spare batch unavailable'; end if;
   if d<b.received_on then raise exception 'Movement cannot precede spare receipt'; end if;
   source_date:=b.received_on;source_time:=b.created_at;source_tie:=b.id;
   k:=b.item_key;specs:=b.specifications;labels:=b.specification_labels;loc:=b.location_id;cost:=b.unit_cost_myr;
   supplier_label:=b.supplier;batch_number:=b.batch_no;before_qty:=b.quantity;part.id:=b.part_id;part.label:=b.part_label;
  else
   select * into donor from keystock.missing_components_v105 x where x.company_id=c and x.id=retained_id and x.purpose='spare' for update;
   if not found then raise exception 'Retained spare batch unavailable'; end if;
   if d<(select effective_on from keystock.stock_events where company_id=c and id=donor.removed_event) then raise exception 'Movement cannot precede component removal'; end if;
   select * into strict donor_unit from keystock.incomplete_units_v105 where company_id=c and id=donor.unit_id;
   select * into strict source_pos from keystock.positions where company_id=c and id=donor_unit.position_id;
   select * into strict source_lot from keystock.lots where company_id=c and id=source_pos.lot_id;
   select item_key into k from keystock.configurations where company_id=c and id=donor_unit.configuration_id;
   specs:=donor.specifications;labels:=donor.specification_labels;loc:=donor_unit.location_id;
   -- A pump landed cost is not a component cost. Do not invent a retained spare cost.
   batch_number:=source_lot.batch_no;before_qty:=keystock.retained_available_v50117(c,retained_id);
   part.id:=donor.part_id;part.label:=donor.part_label;supplier_label:=source_lot.supplier;
   select effective_on,recorded_at into source_date,source_time from keystock.stock_events where company_id=c and id=donor.removed_event;
   source_tie:=donor.id;
  end if;
  if p->>'batch_method'='fifo' and exists(
    select 1 from (
     select x.received_on d,x.created_at t,x.id from keystock.spare_batches_v50117 x
      where x.company_id=c and x.item_key=k and x.part_id=part.id and x.specifications=specs and x.location_id is not distinct from loc and x.quantity>0
     union all
     select e.effective_on,e.recorded_at,m.id from keystock.missing_components_v105 m
      join keystock.incomplete_units_v105 u on (u.company_id,u.id)=(m.company_id,m.unit_id)
      join keystock.configurations cf on (cf.company_id,cf.id)=(u.company_id,u.configuration_id)
      join keystock.stock_events e on (e.company_id,e.id)=(m.company_id,m.removed_event)
      where m.company_id=c and cf.item_key=k and m.part_id=part.id and m.specifications=specs
       and u.location_id is not distinct from loc and m.purpose='spare' and keystock.retained_available_v50117(c,m.id)>0
    ) candidates where (candidates.d,candidates.t,candidates.id)<(source_date,source_time,source_tie)
  ) then raise exception 'Select the oldest available matching spare receipt in this location for FIFO'; end if;
  if q>before_qty then raise exception 'Insufficient spare stock'; end if;
  after_qty:=before_qty-q;
  if typ='repair' then
   select * into missing from keystock.missing_components_v105 x where x.company_id=c and x.id=(p->>'missing_id')::uuid and x.restored_event is null for update;
   if not found then raise exception 'Component is no longer missing'; end if;
   select * into strict held from keystock.incomplete_units_v105 where company_id=c and id=missing.unit_id and closed_at is null;
   select item_key into dest_key from keystock.configurations where company_id=c and id=held.configuration_id;
   if dest_key is distinct from k or missing.part_id is distinct from part.id or missing.specifications is distinct from specs or missing.quantity<>q then
    raise exception 'Repair must match exact model, component, specifications and missing quantity'; end if;
   dest_loc:=held.location_id;
   answer:=keystock.restore_part_v105(c,req,jsonb_build_object('missing_id',missing.id,'part_id',part.id,
     'specifications',specs,'quantity',q,'replacement_reference','Spare batch '||batch_number,
     'spare_source',retained_id,'reason',why,'remark',coalesce(p->>'remark','')),d);
  end if;
  if source_id is not null then update keystock.spare_batches_v50117 x set quantity=after_qty where x.company_id=c and x.id=source_id; end if;
 end if;
 insert into keystock.spare_movements_v50117(company_id,request_id,batch_id,retained_id,destination_missing_id,destination_unit_id,destination_lot_id,
  item_key,part_id,part_label,specifications,specification_labels,source_batch_no,location_id,destination_location_id,supplier,unit_cost_myr,
  movement_type,quantity,quantity_before,quantity_after,reason,remark,effective_on,actor)
 values(c,req,source_id,retained_id,missing.id,held.id,(select lot_id from keystock.positions where company_id=c and id=held.position_id),
  k,part.id,part.label,specs,labels,batch_number,loc,dest_loc,coalesce(supplier_label,''),cost,
  typ,q,before_qty,after_qty,why,coalesce(p->>'remark',''),d,auth.uid()) returning id into movement_id;
 answer:=coalesce(answer,'{}')||jsonb_build_object('saved',true,'movement_id',movement_id,'batch_no',batch_number,'remaining_quantity',after_qty);
 insert into keystock.stock_requests values(c,req,auth.uid(),p_action,md5(p::text),answer);
 return answer;
end $$;
revoke all on function keystock.api(text,jsonb) from public,anon,authenticated;
grant execute on function keystock.api(text,jsonb) to authenticated;
create or replace function public.keysuite_stock_v100(p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select keystock.api(p_action,p_payload) $$;
notify pgrst,'reload schema';
commit;
