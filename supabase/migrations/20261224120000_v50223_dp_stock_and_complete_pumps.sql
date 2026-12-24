begin;
set local lock_timeout = '5s';

lock table keystock.items, keystock.configurations, keystock.model_stock_codes in share row exclusive mode;
do $preflight$
begin
  if not exists (
    select 1 from public.ks_dp_models where id='dpvf-6-2b'
      and family='DPV_B' and model='DPVF 6/2B' and configuration='DPVF'
  ) then raise exception 'The expected V5.02.22 DP model is missing'; end if;
  if exists (select 1 from keystock.items where key='DPV_B:dpvf-6-2b')
    or exists (select 1 from keystock.configurations where item_key='DPV_B:dpvf-6-2b')
    or exists (select 1 from keystock.model_stock_codes where item_key='DPV_B:dpvf-6-2b')
  then raise exception 'Review physical DPVF 6/2B stock and links before changing the active catalogue'; end if;
end $preflight$;

alter table public.ks_dp_models
  drop constraint ks_dp_models_family_check,
  drop constraint ks_dp_models_configuration_check,
  add constraint ks_dp_models_family_check check (family in ('DPV_A','DPV_B','DPHM','DRV','HU2')),
  add constraint ks_dp_models_configuration_check check (configuration in ('DPVF','DPVCF','DPHMC','DRV','DPVE')),
  add constraint ks_dp_models_hu2_check check ((family='HU2')=(configuration='DPVE'));

-- Keep the existing row key and its price and rarity relationships.
update public.ks_dp_models set model='DPVCF 6/2B', configuration='DPVCF' where id='dpvf-6-2b';
insert into public.ks_dp_models(id,family,model,configuration,kw,hp,inlet,outlet,phase,voltage,pole,hz) values
  ('dpvf-4-20b','DPV_B','DPVF 4/20B','DPVF',3,4,'DN25','DN25',3,415,2,50),
  ('dpve-15-4b','HU2','DPVE 15/4B','DPVE',4,5.5,'G2½','G2½',3,415,2,50);

-- Assembly entries use the existing protected quotation evidence store/read
-- path. Validate the commercial leaf rather than interpreting the assembly
-- description as a standalone pump. Direct quotation protection is retained.
create function keystock.v50223_complete_pump_bill(
  item jsonb, target_family text, tenant text, customer text, check_identity boolean
) returns boolean
language plpgsql stable set search_path='' as $$
declare src jsonb:=keystock.bsi_source(item);
  family text:=upper(coalesce(src->>'product_family',''));
  part jsonb;
  matched boolean:=false;
  parts jsonb:=coalesce(src->'assembly_items',item#>'{pumpsetData,bom}');
begin
  if family=target_family then
    if (case family when 'BHI' then keystock.bhi_can_quote(tenant,customer,src->>'v391_brand_id')
                   else keystock.bsi_can_quote(tenant,customer,src->>'v391_brand_id') end) is not true
    then raise exception 'Complete pump assembly requires Costing, Quotation and customer pricing authority' using errcode='42501'; end if;
    if check_identity and (
      jsonb_typeof(parts)='array'
      or src ?| array['bhi_audit_ref','bsi_audit_ref']
      or nullif(src->>'customer_id','') is not null and src->>'customer_id'<>customer
      or (keystock.bsi_cost_has_stock(item) and keystock.bsi_can_stock_cost(tenant) is not true)
      or case family when 'BHI' then not exists (
          select 1 from public.ks_bhi_skus sku cross join public.ks_bhi_seals seal
          where sku.id=src->>'product_id' and seal.code=src->>'variant'
            and sku.material=src->>'pump_material'
            and sku.phase=src->>'motor_phase'
            and seal.face=src->>'seal_faces' and seal.elastomer=src->>'seal_elastomer'
        )
        else not exists (
          select 1 from public.ks_bsi_skus sku cross join public.ks_bsi_seals seal
          where sku.id=src->>'product_id' and seal.code=src->>'variant'
            and sku.material=src->>'pump_material'
            and sku.phase=src->>'motor_phase'
            and seal.face=src->>'seal_faces' and seal.elastomer=src->>'seal_elastomer'
        ) end
    ) then raise exception 'Invalid complete pump assembly costing identity' using errcode='23514'; end if;
    return true;
  end if;
  if jsonb_typeof(parts)='array' then
    for part in select value from jsonb_array_elements(parts) loop
      if keystock.v50223_complete_pump_bill(part,target_family,tenant,customer,check_identity) then matched:=true; end if;
    end loop;
  end if;
  return matched;
end $$;
revoke all on function keystock.v50223_complete_pump_bill(jsonb,text,text,text,boolean) from public,anon,authenticated;

create table keystock.v50223_function_baseline(signature text primary key, previous_ddl text not null, installed_ddl text not null);
alter table keystock.v50223_function_baseline enable row level security;
revoke all on keystock.v50223_function_baseline from public,anon,authenticated;

do $patch$
declare
  target record;
  definition text;
  revised text;
  family text;
  prefix text;
  anchor text;
begin
  for target in select * from (values
    ('keystock.dp_any_scope()'),
    ('keystock.dp_configuration_guard()'),
    ('keystock.dp_check_commercial(jsonb,text,text)'),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)'),
    ('keystock.category_rule_v50089(text,text,jsonb,text)'),
    ('keysuite_staff.account_price_keys(text,uuid)'),
    ('keysuite_staff.customer_price_access(text,text)'),
    ('keystock.allowed_family(text)'),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)'),
    ('keystock.reporting_v50205(text)'),
    ('public.keysuite_quick_stock_v50210(text[])')
  ) as t(signature) loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    revised:=replace(definition,$literal$'DPV_A','DPV_B','DPHM','DRV'$literal$,
      $literal$'DPV_A','DPV_B','DPHM','DRV','HU2'$literal$);
    if target.signature like 'keystock.stock_audit_assembly_value%' then
      revised:=replace(revised,$literal$@.product_family == "DRV"$literal$,
        $literal$@.product_family == "DRV" || @.product_family == "HU2" || @.product_family == "BHI" || @.product_family == "BSI"$literal$);
    end if;
    if revised is null or revised=definition then raise exception 'Unexpected V5.02.22 definition %',target.signature; end if;
    execute revised;
    insert into keystock.v50223_function_baseline values(target.signature,definition,pg_get_functiondef(to_regprocedure(target.signature)));
  end loop;

  -- Normal Group describes stock attributes outside the Pricelist Link
  -- (ES housing shape). Unknown nonlinked groups require an explicit ID.
  definition:=pg_get_functiondef('keystock.quotation_costs_v50088()'::regprocedure);
  revised:=replace(definition,$literal$and g.kind='linked')) as variant_only$literal$,
    $literal$and (g.kind='linked' or (g.kind='normal' and lower(trim(g.label))='normal group')))) as variant_only$literal$);
  if revised=definition then raise exception 'Unexpected V5.02.22 stock costing definition'; end if;
  execute revised;
  insert into keystock.v50223_function_baseline values ('keystock.quotation_costs_v50088()',definition,pg_get_functiondef('keystock.quotation_costs_v50088()'::regprocedure));

  foreach family in array array['BHI','BSI'] loop
    prefix:=lower(family);
    anchor:=format('keystock.%s_quote_guard()',prefix);
    definition:=pg_get_functiondef(to_regprocedure(anchor));
    revised:=replace(definition,format('if not keystock.%s_quote_item(item) then',prefix),format(
      $sql$if upper(coalesce(keystock.bsi_source(item)->>'product_family',''))='ASSEMBLY'
        or not keystock.%s_quote_item(item) then$sql$,prefix));
    revised:=replace(revised,format('if keystock.%s_nested_item(item) then raise exception ''Use the standalone %s quotation item'' using errcode=''23514''; end if;',prefix,family),
      format($sql$if keystock.%s_nested_item(item) and not (
        upper(coalesce(keystock.bsi_source(item)->>'product_family',''))='ASSEMBLY'
        and (coalesce(previous->'items','[]') @> jsonb_build_array(item)
           and previous->>'customerId' is not distinct from doc->>'customerId'
           and previous->>'pricingCustomerId' is not distinct from doc->>'pricingCustomerId'
         or keystock.v50223_complete_pump_bill(item,%L,new.company_id,actor_customer,true))
      ) then raise exception 'Invalid complete pump assembly quotation' using errcode='23514'; end if;$sql$,prefix,family));
    revised:=replace(revised,$sql$actor_customer:=nullif(doc->>'customerId','');$sql$,format($sql$
      actor_customer:=nullif(doc->>'customerId','');
      if (select jsonb_agg(x order by n) from jsonb_array_elements(coalesce(previous->'items','[]')) with ordinality i(x,n)
          where keystock.bsi_source(x)->>'product_family'='ASSEMBLY' and keystock.%s_nested_item(x))
        is distinct from
        (select jsonb_agg(x order by n) from jsonb_array_elements(coalesce(doc->'items','[]')) with ordinality i(x,n)
         where keystock.bsi_source(x)->>'product_family'='ASSEMBLY' and keystock.%s_nested_item(x))
        or previous->'adjustments' is distinct from doc->'adjustments'
        or previous->>'customerId' is distinct from doc->>'customerId'
        or previous->>'pricingCustomerId' is distinct from doc->>'pricingCustomerId'
      then
        for safe in select value from jsonb_array_elements(coalesce(previous->'items','[]')||coalesce(doc->'items','[]')) loop
          if upper(coalesce(keystock.bsi_source(safe)->>'product_family',''))='ASSEMBLY'
            and keystock.%s_nested_item(safe)
            and (actor_customer is null or coalesce(nullif(doc->>'pricingCustomerId',''),actor_customer)<>actor_customer
              or keystock.v50223_complete_pump_bill(safe,%L,new.company_id,actor_customer,false) is not true)
          then raise exception 'Complete pump assembly quotation requires matching customer authority' using errcode='42501'; end if;
        end loop;
      end if;$sql$,prefix,prefix,prefix,family));
    if revised is null or position('Use the standalone' in revised)>0
      or position('matching customer authority' in revised)=0
    then raise exception 'Unexpected installed quotation guard %',anchor; end if;
    execute revised;
    insert into keystock.v50223_function_baseline values(anchor,definition,pg_get_functiondef(to_regprocedure(anchor)));

    -- The grouped description can contain the pump's standalone model line.
    anchor:=format('keystock.%s_commercial_lines(jsonb)',prefix);
    definition:=pg_get_functiondef(to_regprocedure(anchor));
    revised:=replace(definition,format('where keystock.%s_quote_item(x.item)',prefix),
      format($sql$where keystock.%s_quote_item(x.item)
        and upper(coalesce(keystock.bsi_source(x.item)->>'product_family',''))<>'ASSEMBLY'$sql$,prefix));
    if revised is null or revised=definition then raise exception 'Unexpected quotation line filter %',anchor; end if;
    execute revised;
    insert into keystock.v50223_function_baseline values(anchor,definition,pg_get_functiondef(to_regprocedure(anchor)));
  end loop;
end $patch$;

create function keystock.v50223_complete_assembly_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare bill jsonb:=jsonb_build_object('pricingSource',new.pricing_source,'pumpsetData',new.item_data->'pumpsetData');
  tenant text; customer text; family text;
begin
  if not (keystock.bhi_nested_item(bill) or keystock.bsi_nested_item(bill)) then return new; end if;
  select a.company_id,a.customer_id into tenant,customer from public.ks_assemblies a where a.id=new.assembly_id;
  foreach family in array array['BHI','BSI'] loop
    if (case family when 'BHI' then keystock.bhi_nested_item(bill) else keystock.bsi_nested_item(bill) end)
      and keystock.v50223_complete_pump_bill(bill,family,tenant,customer,true) is not true
    then raise exception 'Invalid complete pump Assembly' using errcode='23514'; end if;
  end loop;
  return new;
end $$;
revoke all on function keystock.v50223_complete_assembly_guard() from public,anon,authenticated;
create trigger v50223_complete_assembly_guard before insert or update of assembly_id,pricing_source,item_data
  on public.ks_assembly_items for each row execute function keystock.v50223_complete_assembly_guard();

notify pgrst,'reload schema';
commit;
