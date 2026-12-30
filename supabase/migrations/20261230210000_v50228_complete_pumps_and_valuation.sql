begin;
set local lock_timeout = '5s';

create table keystock.v50228_function_baseline (
  signature text primary key, previous_ddl text not null, installed_ddl text not null,
  acl aclitem[], function_owner oid not null
);
alter table keystock.v50228_function_baseline enable row level security;
revoke all on keystock.v50228_function_baseline from public,anon,authenticated;

do $baseline$
declare target record; fn pg_proc%rowtype; definition text;
begin
  if (select count(*) from keystock.v50227_function_baseline) <> 12
    or exists (select from keystock.v50227_function_baseline
      where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature)))
    or md5(pg_get_functiondef(to_regprocedure('public.keysuite_receipt_status_v50226(uuid)')))
      is distinct from '6e6cb0cf519d4c801004aec75b1920a9'
    or (select jsonb_object_agg(family,n) from
      (select family,count(*) n from public.ks_horizontal_pump_configurations group by 1) counts)
      is distinct from '{"BGH":75,"BGCH":1,"BSW-G":12,"BWO":13,"DIVERTRON":2,"SLJ":2,"SLK":8,"DRAINAGE":6}'::jsonb
  then raise exception 'Expected the corrected, installed V5.02.27 baseline'; end if;

  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)','bf3a2ab2f65ed3a85c92d9b4fe7fc501',1),
    ('keysuite_staff.account_price_keys(text,uuid)','b1b3cf877f84feeeb769cee02f529cef',1),
    ('keysuite_staff.customer_price_access(text,text)','37a3b353714732a298c8fe8e76478432',1),
    ('keystock.horizontal_pump_in_scope(text)','d18dfc7de357f49b4771ac981c700c89',1),
    ('keystock.horizontal_pump_configuration_guard()','90e5b5b0d962df9c206df9f6ad8c960d',1),
    ('keystock.horizontal_pump_family_visible(text)','c72c487163227839347ab0711607cfd7',1),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)','e114f3850ac703051fc1de6135ab788b',2),
    ('keystock.dp_check_commercial(jsonb,text,text)','24a86ccd916badd5cd0aa7a642f33c2a',1),
    ('public.keysuite_quick_stock_v50210(text[])','d4b9bc0a345d93115ad4fef26f15db39',1),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','d2909305415dd312e8ef4bff879b5252',0),
    ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','26d95faf9c2b84c668b576a433d5ac3b',0),
    ('keystock.pump_model_name_v50226(text,text,integer)','4a5d4da1ab0304cf12b151a5e25fabcc',0),
    ('keystock.pump_slot_code_v50226(text,integer)','ab1e4e7d9314f98baa3f3218fd8ad224',0),
    ('keystock.reporting_v50205(text)','644894ca7734ebccbf18692054dbeae4',0)
  ) checked(signature,fingerprint,anchors) loop
    select * into fn from pg_proc where oid=to_regprocedure(target.signature);
    definition:=pg_get_functiondef(fn.oid);
    if md5(definition) is distinct from target.fingerprint then
      raise exception 'Unexpected installed definition for %',target.signature;
    end if;
    insert into keystock.v50228_function_baseline
      values(target.signature,definition,definition,fn.proacl,fn.proowner);
    if target.anchors > 0 then
      if (length(definition)-length(replace(definition,$a$,'SLK'$a$,'')))/6 <> target.anchors
      then raise exception 'Unexpected family allowlist for %',target.signature; end if;
      execute replace(definition,$a$,'SLK'$a$,$a$,'SLK','BKP-A','BPF','BSS','JET'$a$);
    end if;
  end loop;
end $baseline$;

alter table public.ks_horizontal_pump_models drop constraint pump_family_v50227,
  add constraint pump_family_v50228 check (family in
    ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BGSH','BKP-A','BPF','BSS','JET')),
  alter column max_pressure drop not null,
  add constraint pump_pressure_v50228 check (max_pressure is not null or family='BSS');
alter table public.ks_horizontal_pump_configurations drop constraint pump_slot_v50227,
  add constraint pump_slot_v50228 check (
    (family in ('BGH','BWO','BPF','JET') and phase in (1,3))
    or (family='BSW-G' and phase in (11,1,3))
    or (family='BSS' and phase in (11,3))
    or (family in ('BGSH','BGCH','SLJ','SLK','DIVERTRON','DRAINAGE','BKP-A') and phase=1));
alter table public.ks_horizontal_pump_rates drop constraint pump_rate_family_v50227,
  add constraint pump_rate_family_v50228 check (family in
    ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BGSH','BKP-A','BPF','BSS','JET'));

with catalogue(family,model,product_group,kw,hp,max_pressure,inlet,outlet) as (values
  ('BKP-A','BKP-A 34','BKP-A',0.25,0.34,8,'G1','G1'),
  ('BKP-A','BKP-A 45','BKP-A',0.33,0.45,8,'G1','G1'),
  ('BKP-A','BKP-A 75','BKP-A',0.55,0.75,8,'G1','G1'),
  ('BKP-A','BKP-A 100','BKP-A',0.75,1,8,'G1','G1'),
  ('BKP-A','BKP-A 150','BKP-A',1.10,1.50,8,'G1½','G1½'),
  ('BPF','BPF 45','BPF',0.33,0.45,8,'G1','G1'),
  ('BPF','BPF 75','BPF',0.55,0.75,8,'G1','G1'),
  ('BPF','BPF 100','BPF',0.75,1,8,'G1','G1'),
  ('BSS','BSS G75','BSS G',0.55,0.75,null,null,'G1½'),
  ('BSS','BSS G100','BSS G',0.75,1,null,null,'G1½'),
  ('BSS','BSS G130','BSS G',0.90,1.25,null,null,'G1½'),
  ('BSS','BSS G150','BSS G',1.10,1.50,null,null,'G2'),
  ('BSS','BSS G200','BSS G',1.50,2,null,null,'G2'),
  ('BSS','BSS G300','BSS G',2.20,3,null,null,'G2'),
  ('BSS','BSS F75','BSS F',0.55,0.75,null,null,'DN40'),
  ('BSS','BSS F100','BSS F',0.75,1,null,null,'DN40'),
  ('BSS','BSS F130','BSS F',0.90,1.25,null,null,'DN40'),
  ('BSS','BSS F150','BSS F',1.10,1.50,null,null,'DN50'),
  ('BSS','BSS F200','BSS F',1.50,2,null,null,'DN50'),
  ('BSS','BSS F300','BSS F',2.20,3,null,null,'DN50'),
  ('JET','JET 80','JET',0.55,0.75,8,'G1','G1'),
  ('JET','JET 100','JET',0.75,1,8,'G1','G1'),
  ('JET','JET 150','JET',1.10,1.50,8,'G1','G1')
)
insert into public.ks_horizontal_pump_models(family,id,model,product_group,kw,hp,max_pressure,inlet,outlet)
select family,lower(replace(model,' ','-')),model,product_group,kw,hp,max_pressure,inlet,outlet from catalogue;

insert into public.ks_horizontal_pump_configurations(family,model_id,phase)
select m.family,m.id,slot
from public.ks_horizontal_pump_models m
cross join lateral unnest(case m.family when 'BKP-A' then array[1] when 'BSS' then array[11,3] else array[1,3] end) s(slot)
where m.family in ('BKP-A','BPF','BSS','JET');

do $patch$
declare target record; edit record; definition text;
begin
  for target in
    select signature, jsonb_agg(jsonb_build_object('anchor',anchor,'replacement',replacement)) as edits
    from (values
    ('keystock.pump_model_name_v50226(text,text,integer)', $a$family='BSW-G'$a$, $b$family in ('BSW-G','BSS','JET')$b$),
    ('keystock.pump_slot_code_v50226(text,integer)', $a$family='BSW-G'$a$, $b$family in ('BSW-G','BSS','JET')$b$),
    ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)',
      $a$when 'SLJ' then 'SS (Technopolymer)'$a$,
      $b$when 'SLJ' then 'SS (Technopolymer)' when 'BKP-A' then 'CI / Copper / SS'
        when 'BPF' then 'CI / Copper / SS' when 'JET' then 'CI / Alu / SS'$b$),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)',
      $a$@.product_family == "SLK"$a$,
      $b$@.product_family == "SLK" || @.product_family == "BKP-A" || @.product_family == "BPF" || @.product_family == "BSS" || @.product_family == "JET"$b$),
    ('keystock.horizontal_pump_in_scope(text)',
      $a$and public.keysuite_has_access() is true and exists ($a$,
      $b$and public.keysuite_has_access() is true and (
        (requested_family in ('BKP-A','BPF','BSS','JET') and lower(public.keysuite_current_role())='owner'
          and exists (select 1 from public.ks_oem_brands b
            where b.company_id::text=public.keysuite_current_company_id()::text
            and b.active is distinct from false and lower(trim(b.brand_name))='b.g.reich'))
        or exists ($b$),
    ('keystock.horizontal_pump_in_scope(text)',
      $a$b.id::text||'|*']
    )$a$, $b$b.id::text||'|*']
    ))$b$)
    ) patches(signature,anchor,replacement)
    group by signature
  loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    -- Validate the complete definition only after applying all edits for this function.
    for edit in select * from jsonb_to_recordset(target.edits) as e(anchor text,replacement text) loop
      if (length(definition)-length(replace(definition,edit.anchor,'')))/length(edit.anchor) <> 1 then
        raise exception 'Unexpected replacement anchor for %',target.signature;
      end if;
      definition:=replace(definition,edit.anchor,edit.replacement);
    end loop;
    execute definition;
  end loop;
end $patch$;

CREATE OR REPLACE FUNCTION keystock.reporting_v50205(report text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  tenant text := public.keysuite_current_company_id();
  role_name text := lower(public.keysuite_current_role());
  result jsonb;
  can_cost boolean;
begin
  if auth.uid() is null or public.keysuite_has_access() is not true or nullif(tenant,'') is null then
    raise exception 'Stock reporting access denied' using errcode='42501';
  end if;
  if report='availability' then
    if keystock.ledger_permissions(tenant,role_name)->>'view_stock' is distinct from 'true' then
      raise exception 'Stock viewing permission required' using errcode='42501';
    end if;
    with allocated as (
      select position_id,sum(remaining) as reserved from keystock.allocations
      where company_id=tenant and remaining>0 group by position_id
    ), available as (
      select cfg.item_key,cfg.variant,sum(p.quantity-coalesce(a.reserved,0)) as quantity
      from keystock.positions p
      join keystock.configurations cfg on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
      left join allocated a on a.position_id=p.id
      where p.company_id=tenant group by cfg.item_key,cfg.variant
    ), models as (
      select key,family,model from keystock.catalog()
      union
      select key,family,model from keystock.items where company_id=tenant and independent
    )
    select coalesce(jsonb_agg(jsonb_build_object('key',m.key,'family',m.family,'model',m.model,'variants',coalesce(v.quantities,'{}'::jsonb))), '[]'::jsonb) into result
    from models m
    left join lateral (select jsonb_object_agg(coalesce(a.variant,''),a.quantity) as quantities from available a where a.item_key=m.key) v on true;
    return result;
  end if;
  if (report is distinct from 'summary' and report is distinct from 'valuation') or coalesce(
    (select permissions->>'view_stock_summary' from public.ks_role_permissions where company_id::text=tenant and lower(role)=role_name limit 1),
    case when role_name='owner' then 'full' else 'none' end
  ) is distinct from 'full' then
    raise exception 'Stock Summary permission required' using errcode='42501';
  end if;
  can_cost := keystock.ledger_permissions(tenant,role_name)->>'view_stock_cost' = 'true';
  with physical as (
    select i.family,i.model,i.key,cfg.id as config_id,'Complete stock' as kind,p.id as record_id,
      p.quantity,case when can_cost then l.unit_cost_myr end as cost,l.supplier_id,l.supplier,''::text as part
    from keystock.positions p
    join keystock.lots l on (l.company_id,l.id)=(p.company_id,p.lot_id)
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
    join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
    where p.company_id=tenant and p.quantity>0
    union all
    select i.family,i.model,i.key,cfg.id,'Incomplete pump',u.id,1,null,l.supplier_id,l.supplier,''
    from keystock.incomplete_units_v105 u
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
    join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
    left join keystock.positions p on (p.company_id,p.id)=(u.company_id,u.position_id)
    left join keystock.lots l on (l.company_id,l.id)=(p.company_id,p.lot_id)
    where u.company_id=tenant and u.closed_at is null
    union all
    select i.family,i.model,i.key,null,'Spare batch',b.id,b.quantity,
      case when can_cost then b.unit_cost_myr end,b.supplier_id,b.supplier,
      concat_ws(' · ',b.part_label,nullif(b.specification_labels::text,'{}'))
    from keystock.spare_batches_v50117 b
    join keystock.items i on (i.company_id,i.key)=(b.company_id,b.item_key)
    where b.company_id=tenant and b.quantity>0
    union all
    select i.family,i.model,i.key,cfg.id,'Retained spare',m.id,held.quantity,null,l.supplier_id,l.supplier,
      concat_ws(' · ',m.part_label,nullif(m.specification_labels::text,'{}'))
    from keystock.missing_components_v105 m
    join keystock.incomplete_units_v105 u on (u.company_id,u.id)=(m.company_id,m.unit_id)
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
    join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
    left join keystock.positions p on (p.company_id,p.id)=(u.company_id,u.position_id)
    left join keystock.lots l on (l.company_id,l.id)=(p.company_id,p.lot_id)
    cross join lateral (select keystock.retained_available_v50117(m.company_id,m.id) as quantity) held
    where m.company_id=tenant and m.purpose='spare' and held.quantity>0
  ), scoped as materialized (
    select p.* from physical p where (p.family<>'BDX' or keystock.bdx_in_scope())
      and (p.family<>'BFI-A' or keystock.bfia_in_scope())
      and (p.family<>'BRH' or keystock.brh_in_scope())
      and keystock.horizontal_pump_family_visible(p.family)
      and (p.family not in ('DPV_A','DPV_B','DPHM','DRV','HU2') or keystock.dp_in_scope(p.family))
  ), series as (
    select family from keystock.catalog()
    union
    select distinct family from scoped
    union
    select family from keystock.items where company_id=tenant
      and (family<>'BDX' or keystock.bdx_in_scope()) and (family<>'BFI-A' or keystock.bfia_in_scope())
      and (family<>'BRH' or keystock.brh_in_scope())
      and keystock.horizontal_pump_family_visible(family)
      and (family not in ('DPV_A','DPV_B','DPHM','DRV','HU2') or keystock.dp_in_scope(family))
  ), totals as (
    select family,sum(quantity) as quantity,round(sum(quantity*cost),2) as value,
      sum(quantity) filter (where cost is null) as unvalued_quantity
    from scoped group by family
  ), cards as (
    select s.family,coalesce(t.quantity,0) as quantity,
      case when can_cost then coalesce(t.value,0) end as value,
      case when can_cost then coalesce(t.unvalued_quantity,0) end as unvalued_quantity
    from series s left join totals t using (family)
  ), with_supplier as (
    select p.*,
      case when p.supplier_id is not null then 'id:'||p.supplier_id
        when nullif(trim(p.supplier),'') is not null then 'legacy:'||trim(p.supplier)
        else 'unassigned' end as supplier_key,
      coalesce(nullif(trim(s.label),''),nullif(trim(p.supplier),''),
        case when p.supplier_id is not null then 'Supplier '||p.supplier_id end,
        'Unassigned Supplier') as supplier_name
    from scoped p left join keystock.suppliers s on (s.company_id,s.id)=(tenant,p.supplier_id)
    where report='valuation'
  ), supplier_totals as (
    select supplier_key as id,min(supplier_name) as label,sum(quantity) as quantity,
      case when can_cost then coalesce(round(sum(quantity*cost),2),0) end as value,
      case when can_cost then coalesce(sum(quantity) filter (where cost is null),0) end as unvalued_quantity
    from with_supplier group by supplier_key
  ), limited_detail as materialized (
    select family,supplier_key as supplier,key,config_id,kind,part,min(model) as model,
      cost,sum(quantity) as quantity,sum(quantity*cost) as value
    from with_supplier where can_cost
    group by family,supplier_key,key,config_id,kind,part,cost
    order by family,supplier_key,key,config_id,kind,part,cost
    limit 20001
  ), details as (
    select d.family,d.supplier,d.kind,d.quantity,d.cost::text as cost,d.value::text as value,
      concat_ws(' · ',
        coalesce((
          select keystock.pump_model_name_v50226(c.family,d.model,c.phase)
          from public.ks_horizontal_pump_configurations c
          where d.key=c.family||':'||c.model_id and cfg.variant=keystock.pump_slot_code_v50226(c.family,c.phase)
        ),case
          when d.family in ('CHC','CHC_G1','CHC_G2') and cfg.variant in ('CHC','CHCN','CHCS')
            then regexp_replace(d.model,'^CHC[NS]? ',cfg.variant||' ')
          else concat_ws(' · ',d.model,nullif(cfg.variant,'')) end),
        nullif(labels.labels,''),
        nullif(oem.stock_code,''),nullif(d.part,''),
        case when d.kind<>'Complete stock' then d.kind end) as model
    from limited_detail d
    left join keystock.configurations cfg on (cfg.company_id,cfg.id)=(tenant,d.config_id)
    left join keystock.model_stock_codes oem on (oem.company_id,oem.item_key)=(tenant,d.key)
    left join lateral (
      select string_agg(concat_ws(': ',g.label,coalesce(o.label,opt.id)),', ' order by g.sort_order,sel.key,opt.id) as labels
      from jsonb_each(cfg.selections) sel
      left join keystock.groups g on g.company_id=tenant and g.id::text=sel.key
      cross join lateral jsonb_array_elements_text(case jsonb_typeof(sel.value)
        when 'array' then sel.value else jsonb_build_array(sel.value) end) opt(id)
      left join keystock.options o on (o.company_id,o.group_id)=(tenant,g.id) and o.id::text=opt.id
    ) labels on true
    where (select count(*) from limited_detail)<=20000
  )
  select jsonb_build_object(
    'can_cost',can_cost,
    'series',coalesce((select jsonb_agg(to_jsonb(c) order by c.family) from cards c),'[]'::jsonb),
    'suppliers',coalesce((select jsonb_agg(to_jsonb(s) order by s.label,s.id) from supplier_totals s),'[]'::jsonb),
    'details',coalesce((select jsonb_agg(to_jsonb(d) order by d.family,d.model,d.cost) from details d),'[]'::jsonb),
    'detail_limit',(select count(*) from limited_detail)>20000,
    'unvalued',coalesce((select jsonb_agg(to_jsonb(u) order by u.family,u.model,u.record_id)
      from (select family,model,kind,record_id,quantity from scoped
        where can_cost and cost is null order by family,model,record_id limit 1000) u),'[]'::jsonb)
  ) into result;
  return result;
end $function$;

update keystock.v50228_function_baseline
set installed_ddl=pg_get_functiondef(to_regprocedure(signature));

do $verify$
begin
  if (select count(*) from keystock.v50228_function_baseline where previous_ddl<>installed_ddl)<>14
    or exists (select from keystock.v50228_function_baseline b
      join pg_proc p on p.oid=to_regprocedure(b.signature)
      where (b.acl,b.function_owner) is distinct from (p.proacl,p.proowner))
    or (select jsonb_object_agg(family,n) from
      (select family,count(*) n from public.ks_horizontal_pump_configurations group by 1) counts)
      is distinct from '{"BGH":75,"BGCH":1,"BSW-G":12,"BWO":13,"DIVERTRON":2,"SLJ":2,"SLK":8,"DRAINAGE":6,"BKP-A":5,"BPF":6,"BSS":24,"JET":6}'::jsonb
    or (select count(*) from public.ks_horizontal_pump_models where family in ('BKP-A','BPF','BSS','JET'))<>23
  then raise exception 'V5.02.28 function, ACL or catalogue verification failed'; end if;
end $verify$;

notify pgrst,'reload schema';
commit;
