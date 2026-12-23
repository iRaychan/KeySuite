begin;
set local lock_timeout = '5s';

create table public.ks_dp_models (
  id text primary key,
  family text not null check (family in ('DPV_A','DPV_B','DPHM','DRV')),
  model text not null unique,
  configuration text not null check (configuration in ('DPVF','DPVCF','DPHMC','DRV')),
  kw numeric not null check (kw>0),
  hp numeric not null check (hp>0),
  inlet text,
  outlet text not null,
  phase integer not null check (phase in (1,3)),
  voltage integer not null,
  pole integer not null,
  hz integer not null,
  check ((family='DRV')=(inlet is null))
);

-- DP rows 4–48, names reconciled with Product Panel and Pricelist.
-- Electrical fields come from the corresponding Description configuration.
insert into public.ks_dp_models values
  ('dpvf-4-30', 'DPV_A', 'DPVF 4-30', 'DPVF', 0.55, 0.75, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-4-110', 'DPV_A', 'DPVF 4-110', 'DPVF', 2.2, 3, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-4-250', 'DPV_A', 'DPVF 4-250', 'DPVF', 4, 5.5, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-10-40', 'DPV_A', 'DPVF 10-40', 'DPVF', 1.5, 2, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-10-160', 'DPV_A', 'DPVF 10-160', 'DPVF', 7.5, 10, 'DN40', 'DN40', 3, 415, 2, 50),
  ('dpvf-18-140', 'DPV_A', 'DPVF 18-140', 'DPVF', 15, 20, 'DN50', 'DN50', 3, 415, 2, 50),
  ('dpvf-32-10', 'DPV_A', 'DPVF 32-10', 'DPVF', 2.2, 3, 'DN65', 'DN65', 3, 415, 2, 50),
  ('dpvf-32-40', 'DPV_A', 'DPVF 32-40', 'DPVF', 7.5, 10, 'DN65', 'DN65', 3, 415, 2, 50),
  ('dpvf-45-10', 'DPV_A', 'DPVF 45-10', 'DPVF', 4, 5.5, 'DN80', 'DN80', 3, 415, 2, 50),
  ('dpvf-45-20', 'DPV_A', 'DPVF 45-20', 'DPVF', 7.5, 10, 'DN80', 'DN80', 3, 415, 2, 50),
  ('dpvf-45-30-1', 'DPV_A', 'DPVF 45-30-1', 'DPVF', 11, 15, 'DN80', 'DN80', 3, 415, 2, 50),
  ('dpvf-45-40-1', 'DPV_A', 'DPVF 45-40-1', 'DPVF', 11, 15, 'DN80', 'DN80', 3, 415, 2, 50),
  ('dpvf-45-50', 'DPV_A', 'DPVF 45-50', 'DPVF', 18.5, 25, 'DN80', 'DN80', 3, 415, 2, 50),
  ('dpvf-45-60-1', 'DPV_A', 'DPVF 45-60-1', 'DPVF', 18.5, 25, 'DN80', 'DN80', 3, 415, 2, 50),
  ('dpvf-2-5b', 'DPV_B', 'DPVF 2/5B', 'DPVF', 0.37, 0.5, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-2-7b', 'DPV_B', 'DPVF 2/7B', 'DPVF', 0.55, 0.75, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-2-16b', 'DPV_B', 'DPVF 2/16B', 'DPVF', 1.5, 2, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-2-30b', 'DPV_B', 'DPVF 2/30B', 'DPVF', 2.2, 3, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-4-4b', 'DPV_B', 'DPVF 4/4B', 'DPVF', 0.55, 0.75, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-4-6b', 'DPV_B', 'DPVF 4/6B', 'DPVF', 1.1, 1.5, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-4-7b', 'DPV_B', 'DPVF 4/7B', 'DPVF', 1.1, 1.5, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-4-8b', 'DPV_B', 'DPVF 4/8B', 'DPVF', 1.5, 2, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-4-9b', 'DPV_B', 'DPVF 4/9B', 'DPVF', 1.5, 2, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-4-11b', 'DPV_B', 'DPVF 4/11B', 'DPVF', 2.2, 3, 'DN25', 'DN25', 3, 415, 2, 50),
  ('dpvf-6-2b', 'DPV_B', 'DPVF 6/2B', 'DPVF', 0.37, 0.5, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-3b', 'DPV_B', 'DPVF 6/3B', 'DPVF', 0.75, 1, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-4b', 'DPV_B', 'DPVF 6/4B', 'DPVF', 1.1, 1.5, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-5b', 'DPV_B', 'DPVF 6/5B', 'DPVF', 1.1, 1.5, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-6b', 'DPV_B', 'DPVF 6/6B', 'DPVF', 1.5, 2, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-7b', 'DPV_B', 'DPVF 6/7B', 'DPVF', 1.5, 2, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-9b', 'DPV_B', 'DPVF 6/9B', 'DPVF', 2.2, 3, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-10b', 'DPV_B', 'DPVF 6/10B', 'DPVF', 2.2, 3, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-12b', 'DPV_B', 'DPVF 6/12B', 'DPVF', 3, 4, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-14b', 'DPV_B', 'DPVF 6/14B', 'DPVF', 3, 4, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-18b', 'DPV_B', 'DPVF 6/18B', 'DPVF', 4, 5.5, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-6-22b', 'DPV_B', 'DPVF 6/22B', 'DPVF', 5.5, 7.5, 'DN32', 'DN32', 3, 415, 2, 50),
  ('dpvf-10-3b', 'DPV_B', 'DPVF 10/3B', 'DPVF', 1.1, 1.5, 'DN40', 'DN40', 3, 415, 2, 50),
  ('dpvf-10-4b', 'DPV_B', 'DPVF 10/4B', 'DPVF', 1.5, 2, 'DN40', 'DN40', 3, 415, 2, 50),
  ('dpvf-10-6b', 'DPV_B', 'DPVF 10/6B', 'DPVF', 2.2, 3, 'DN40', 'DN40', 3, 415, 2, 50),
  ('dpvf-10-13b', 'DPV_B', 'DPVF 10/13B', 'DPVF', 5.5, 7.5, 'DN40', 'DN40', 3, 415, 2, 50),
  ('dpvf-15-9b', 'DPV_B', 'DPVF 15/9B', 'DPVF', 11, 15, 'DN50', 'DN50', 3, 415, 2, 50),
  ('dpvf-15-10b', 'DPV_B', 'DPVF 15/10B', 'DPVF', 11, 15, 'DN50', 'DN50', 3, 415, 2, 50),
  ('dpvcf-40-4b', 'DPV_B', 'DPVCF 40/4B', 'DPVCF', 15, 20, 'DN80', 'DN80', 3, 415, 2, 50),
  ('dphmc-2-6b', 'DPHM', 'DPHMC 2/6B', 'DPHMC', 0.55, 0.75, 'G1¼', 'G1', 1, 240, 2, 50),
  ('drv-20-3s', 'DRV', 'DRV 20-3S', 'DRV', 1.5, 2, null, 'G3', 3, 415, 2, 50);

create table public.ks_dp_prices (
  company_id text not null default public.keysuite_current_company_id(),
  model_id text not null references public.ks_dp_models(id),
  currency text not null check (currency in ('MYR','USD','RMB')),
  price numeric(14,2) check (price>0 and price<'Infinity'::numeric),
  rarity text not null default 'fixed' check (rarity in ('many','common','rare','fixed')),
  primary key(company_id,model_id,currency),
  check (rarity<>'fixed' or currency='MYR')
);
create table public.ks_dp_rates (
  company_id text not null default public.keysuite_current_company_id(),
  currency text not null check (currency in ('USD','RMB')),
  multiplier numeric(12,6) not null check (multiplier>0 and multiplier<'Infinity'::numeric),
  primary key(company_id,currency)
);

create function keystock.dp_in_scope(family text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.keysuite_has_access() is true and exists (
    select 1
    from public.ks_user_selection_scope_v41706 s
    join public.ks_oem_brands b on b.company_id=s.company_id
    where s.company_id=public.keysuite_current_company_id()
      and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
      and b.active is distinct from false and b.brand_key='dp'
      and (s.selection_scope->'keys') ?| array[b.id::text||'|'||family,b.id::text||'|*']
  )
$$;
revoke all on function keystock.dp_in_scope(text) from public,anon,authenticated;
grant execute on function keystock.dp_in_scope(text) to authenticated;

create function keystock.dp_any_scope() returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from unnest(array['DPV_A','DPV_B','DPHM','DRV']) f
    where keystock.dp_in_scope(f))
$$;
revoke all on function keystock.dp_any_scope() from public,anon,authenticated;
grant execute on function keystock.dp_any_scope() to authenticated;

alter table public.ks_dp_models enable row level security;
alter table public.ks_dp_prices enable row level security;
alter table public.ks_dp_rates enable row level security;
revoke all on public.ks_dp_models,public.ks_dp_prices,public.ks_dp_rates from public,anon,authenticated;
grant select on public.ks_dp_models to authenticated;
grant select,insert,update on public.ks_dp_prices,public.ks_dp_rates to authenticated;
create policy dp_catalogue_read on public.ks_dp_models for select to authenticated
using (keystock.dp_in_scope(family) and (
  (select public.keysuite_permission_level_textid_v40401('use_product')) in ('full','view')
  or (select public.keysuite_permission_level_textid_v40401('manage_price_list')) in ('full','view')
  or (select public.keysuite_can_view_costing_breakdown_v50031())));
create policy dp_price_read on public.ks_dp_prices for select to authenticated
using (company_id=(select public.keysuite_current_company_id())
  and exists(select 1 from public.ks_dp_models m where m.id=model_id and keystock.dp_in_scope(m.family))
  and ((select public.keysuite_permission_level_textid_v40401('manage_price_list')) in ('full','view')
    or (select public.keysuite_can_view_costing_breakdown_v50031())));
create policy dp_price_write on public.ks_dp_prices for all to authenticated
using (company_id=(select public.keysuite_current_company_id())
  and exists(select 1 from public.ks_dp_models m where m.id=model_id and keystock.dp_in_scope(m.family))
  and (select public.keysuite_permission_level_textid_v40401('manage_price_list'))='full')
with check (company_id=(select public.keysuite_current_company_id())
  and exists(select 1 from public.ks_dp_models m where m.id=model_id and keystock.dp_in_scope(m.family))
  and (select public.keysuite_permission_level_textid_v40401('manage_price_list'))='full');
create policy dp_rate_read on public.ks_dp_rates for select to authenticated
using (company_id=(select public.keysuite_current_company_id()) and (select keystock.dp_any_scope())
  and ((select public.keysuite_permission_level_textid_v40401('manage_price_list')) in ('full','view')
    or (select public.keysuite_can_view_costing_breakdown_v50031())));
create policy dp_rate_write on public.ks_dp_rates for all to authenticated
using (company_id=(select public.keysuite_current_company_id()) and (select keystock.dp_any_scope())
  and (select public.keysuite_permission_level_textid_v40401('manage_price_list'))='full')
with check (company_id=(select public.keysuite_current_company_id()) and (select keystock.dp_any_scope())
  and (select public.keysuite_permission_level_textid_v40401('manage_price_list'))='full');

create table keystock.dp_function_baseline (
  signature text primary key, previous_ddl text not null, installed_ddl text not null
);
alter table keystock.dp_function_baseline enable row level security;
revoke all on keystock.dp_function_baseline from public,anon,authenticated;

create function keystock.dp_configuration_guard() returns trigger
language plpgsql set search_path='' as $$
begin
  if split_part(new.item_key,':',1) in ('DPV_A','DPV_B','DPHM','DRV') and (
    not exists(select 1 from public.ks_dp_models m where new.item_key=m.family||':'||m.id
      and new.variant=m.configuration||':'||m.phase||'Ph')
    or exists(select 1 from keystock.groups g where g.company_id=new.company_id
      and g.kind='linked' and new.selections ? g.id::text)
  ) then
    raise exception 'Select the exact DP Pricelist configuration' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function keystock.dp_configuration_guard() from public,anon,authenticated;
create trigger dp_configuration_guard before insert or update on keystock.configurations
  for each row execute function keystock.dp_configuration_guard();

create function keystock.stock_audit_assembly_value(value jsonb, source jsonb, bundle jsonb, tenant text, customer text, is_source boolean)
returns jsonb language sql stable set search_path='' as $$
  select case
    when (keystock.bsi_cost_has_stock(jsonb_build_object('pricingSource',source,'pumpsetData',bundle))
      and keystock.bsi_can_stock_cost(tenant) is not true)
    or ((keystock.bsi_cost_has_stock(jsonb_build_object('pricingSource',source,'pumpsetData',bundle))
      or jsonb_path_exists(jsonb_build_array(source,bundle),
        '$.** ? (@.product_family == "DPV_A" || @.product_family == "DPV_B" || @.product_family == "DPHM" || @.product_family == "DRV")'))
      and (public.keysuite_can_view_costing_breakdown_v50031() is not true
        or keystock.quote_cost_scope_v50218(jsonb_build_object('pricingSource',source,'pumpsetData',bundle),customer) is not true))
    then keystock.quote_public_value_v50218(value,is_source)
    else value end
$$;
revoke all on function keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean) from public,anon,authenticated;

do $patch$
declare target record; definition text;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BFI-A','BHI','BGJ','BRH','BSI'$old$,
      $new$'BFI-A','BHI','BGJ','BRH','BSI','DPV_A','DPV_B','DPHM','DRV'$new$),
    ('keysuite_staff.account_price_keys(text,uuid)', $old$union all select 'GWS','GWS'$old$,
      $new$union all select 'GWS','GWS'
      union all select b.id::text,unnest(array['DPV_A','DPV_B','DPHM','DRV'])
      from public.ks_oem_brands b where b.company_id=p_company and b.active is distinct from false and b.brand_key='dp'$new$),
    ('keysuite_staff.customer_price_access(text,text)', $old$right(p_key,6)='|BFI-A')$old$,
      $new$right(p_key,6)='|BFI-A' or split_part(p_key,'|',2) in ('DPV_A','DPV_B','DPHM','DRV'))$new$),
    ('keystock.allowed_family(text)', $old$and (upper(trim(family))<>'BFI-A' or keystock.bfia_in_scope())$old$,
      $new$and (upper(trim(family))<>'BFI-A' or keystock.bfia_in_scope())
      and (upper(trim(family)) not in ('DPV_A','DPV_B','DPHM','DRV') or keystock.dp_in_scope(upper(trim(family))))$new$),
    ('keystock.catalog()', $old$from public.ks_bfia_models m where keystock.bfia_in_scope()$old$,
      $new$from public.ks_bfia_models m where keystock.bfia_in_scope()
      union all select m.family||':'||m.id,m.family,m.model,'DP',
        jsonb_build_array(jsonb_build_object('code',m.configuration||':'||m.phase||'Ph',
          'label',m.configuration||' · '||m.phase||' Phase'))
      from public.ks_dp_models m where keystock.dp_in_scope(m.family)$new$),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)', $old$if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS') then$old$,
      $new$if split_part(k,':',1) in ('DPV_A','DPV_B','DPHM','DRV') and not keystock.dp_in_scope(split_part(k,':',1)) then
        raise exception 'DP series is outside your stock authority' using errcode='42501';
      end if;
      if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS','DPV_A','DPV_B','DPHM','DRV') then$new$),
    ('public.keysuite_quick_stock_v50210(text[])', $old$and (family<>'BFI-A' or keystock.bfia_in_scope())$old$,
      $new$and (family<>'BFI-A' or keystock.bfia_in_scope())
      and (family not in ('DPV_A','DPV_B','DPHM','DRV') or keystock.dp_in_scope(family))$new$),
    ('keystock.reporting_v50205(text)', $old$from physical where family<>'BFI-A' or keystock.bfia_in_scope() group by family$old$,
      $new$from physical where (family<>'BFI-A' or keystock.bfia_in_scope())
      and (family not in ('DPV_A','DPV_B','DPHM','DRV') or keystock.dp_in_scope(family)) group by family$new$),
    ('keystock.reporting_v50205(text)', $old$select family from keystock.items where company_id=tenant and (family<>'BFI-A' or keystock.bfia_in_scope())$old$,
      $new$select family from keystock.items where company_id=tenant and (family<>'BFI-A' or keystock.bfia_in_scope())
      and (family not in ('DPV_A','DPV_B','DPHM','DRV') or keystock.dp_in_scope(family))$new$),
    ('keystock.reporting_v50205(text)', $old$from physical p where p.cost is null and (p.family<>'BFI-A' or keystock.bfia_in_scope())$old$,
      $new$from physical p where p.cost is null and (p.family<>'BFI-A' or keystock.bfia_in_scope())
      and (p.family not in ('DPV_A','DPV_B','DPHM','DRV') or keystock.dp_in_scope(p.family))$new$),
    ('keystock.quotation_costs_v50088()', $old$max(l.unit_cost_myr) as cost$old$,
      $new$max(l.unit_cost_myr) filter (where l.unit_cost_myr>0 and l.unit_cost_myr<'Infinity'::numeric) as cost$new$),
    ('public.keysuite_list_assemblies_v201()', $old$keystock.bfia_assembly_value(i.pricing_source,i.pricing_source,null,a.customer_id,true)$old$,
      $new$keystock.stock_audit_assembly_value(keystock.bfia_assembly_value(i.pricing_source,i.pricing_source,null,a.customer_id,true),i.pricing_source,null,a.company_id,a.customer_id,true)$new$),
    ('public.keysuite_list_assemblies_v218()', $old$keystock.bfia_assembly_value(i.pricing_source,i.pricing_source,i.item_data->'pumpsetData',a.customer_id,true)$old$,
      $new$keystock.stock_audit_assembly_value(keystock.bfia_assembly_value(i.pricing_source,i.pricing_source,i.item_data->'pumpsetData',a.customer_id,true),i.pricing_source,i.item_data->'pumpsetData',a.company_id,a.customer_id,true)$new$),
    ('public.keysuite_list_assemblies_v218()', $old$keystock.bfia_assembly_value(i.item_data->'pumpsetData',i.pricing_source,i.item_data->'pumpsetData',a.customer_id,false)$old$,
      $new$keystock.stock_audit_assembly_value(keystock.bfia_assembly_value(i.item_data->'pumpsetData',i.pricing_source,i.item_data->'pumpsetData',a.customer_id,false),i.pricing_source,i.item_data->'pumpsetData',a.company_id,a.customer_id,false)$new$)
  ) as changes(signature,anchor,replacement)
  loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    if definition is null or length(definition)-length(replace(definition,target.anchor,''))<>length(target.anchor) then
      raise exception 'Unexpected installed function: %',target.signature;
    end if;
    execute replace(definition,target.anchor,target.replacement);
    insert into keystock.dp_function_baseline values
      (target.signature,definition,pg_get_functiondef(to_regprocedure(target.signature)))
      on conflict (signature) do update set installed_ddl=excluded.installed_ddl;
  end loop;
end $patch$;

create function keystock.dp_check_commercial(item jsonb, tenant text, customer text) returns void
language plpgsql stable set search_path='' as $$
declare source jsonb:=keystock.quote_source_v50218(coalesce(item->'pricingSource',item->'pricing_source',item->'source'));
  wanted_family text:=coalesce(source->>'product_family',item->>'productFamily');
  parts jsonb:=coalesce(source->'assembly_items',item#>'{pumpsetData,bom}');
  part jsonb;
begin
  if jsonb_typeof(parts)='array' then
    for part in select value from jsonb_array_elements(parts) loop
      perform keystock.dp_check_commercial(part,tenant,customer);
    end loop;
  end if;
  if wanted_family in ('DPV_A','DPV_B','DPHM','DRV') then
    if not exists (
      select 1 from public.ks_dp_models m join public.ks_oem_brands b on b.company_id=tenant
      where m.id=source->>'product_id' and m.family=wanted_family
        and source->>'variant'=m.configuration||':'||m.phase||'Ph'
        and b.brand_key='dp' and b.active is distinct from false
        and b.id::text=source->>'v391_brand_id'
        and keysuite_staff.customer_price_access(customer,b.id::text||'|'||wanted_family)
    ) then
      raise exception 'DP model, configuration or customer pricing access is invalid' using errcode='42501';
    end if;
  end if;
end $$;
revoke all on function keystock.dp_check_commercial(jsonb,text,text) from public,anon,authenticated;

create function keystock.dp_quote_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare item jsonb; customer text;
begin
  if jsonb_typeof(new.quote_data->'items') is distinct from 'array' then return new; end if;
  customer:=coalesce(nullif(new.quote_data->>'pricingCustomerId',''),new.customer_id);
  for item in select value from jsonb_array_elements(new.quote_data->'items') loop
    if tg_op='UPDATE' and old.company_id=new.company_id and old.customer_id is not distinct from new.customer_id
      and old.quote_data->>'pricingCustomerId' is not distinct from new.quote_data->>'pricingCustomerId'
      and (old.quote_data->'items') @> jsonb_build_array(item) then continue; end if;
    perform keystock.dp_check_commercial(item,new.company_id,customer);
  end loop;
  return new;
end $$;
revoke all on function keystock.dp_quote_guard() from public,anon,authenticated;
create trigger dp_quote_guard before insert or update of quote_data,customer_id,company_id on public.ks_quotations
  for each row execute function keystock.dp_quote_guard();

create function keystock.dp_assembly_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare scope record;
begin
  select a.company_id,a.customer_id into scope from public.ks_assemblies a where a.id=new.assembly_id;
  perform keystock.dp_check_commercial(
    jsonb_build_object('pricingSource',new.pricing_source,'pumpsetData',new.item_data->'pumpsetData'),
    scope.company_id,scope.customer_id);
  return new;
end $$;
revoke all on function keystock.dp_assembly_guard() from public,anon,authenticated;
create trigger dp_assembly_guard before insert or update of pricing_source,item_data,assembly_id on public.ks_assembly_items
  for each row execute function keystock.dp_assembly_guard();

-- Create an independent brand identity for tenants that already have a catalogue.
-- The legacy brand table stores non-master brands as 'oem'. No OEM mapping is created.
insert into public.ks_oem_brands(company_id,brand_name,brand_key,brand_code,brand_type)
select distinct company_id,'DP','dp','DP','oem'
from public.ks_oem_brands existing
where not exists(select 1 from public.ks_oem_brands b
  where b.company_id=existing.company_id and b.brand_key='dp')
on conflict (company_id,brand_key) do nothing;

notify pgrst,'reload schema';
commit;
