begin;
set local lock_timeout = '5s';

create table public.ks_bfia_models (
  id text primary key,
  model text not null unique,
  kw numeric not null,
  hp numeric not null,
  max_operating_pressure numeric not null,
  inlet text not null,
  outlet text not null,
  stages integer not null,
  weight_kg numeric not null
);
-- BFI-A workbook, BFI-A!B4:J8. Model-specific HP takes precedence over the sample.
insert into public.ks_bfia_models values
  ('bfia-2-2a','BFI 2-2A',.25,.34,8,'G1','G1',2,8.4),
  ('bfia-2-3a','BFI 2-3A',.37,.50,8,'G1','G1',3,8.5),
  ('bfia-2-4a','BFI 2-4A',.55,.75,8,'G1','G1',4,11),
  ('bfia-2-5a','BFI 2-5A',.55,.75,8,'G1','G1',5,11.5),
  ('bfia-2-6a','BFI 2-6A',.75,1.00,8,'G1','G1',6,13);

create table public.ks_bfia_prices (
  company_id text not null default public.keysuite_current_company_id(),
  model_id text not null references public.ks_bfia_models(id),
  currency text not null check (currency in ('MYR','USD','RMB')),
  price numeric(14,2) check (price>0 and price<'Infinity'::numeric),
  rarity text not null default 'many' check (rarity in ('many','common','rare','fixed')),
  primary key(company_id,model_id,currency),
  check (rarity<>'fixed' or currency='MYR')
);
create table public.ks_bfia_rates (
  company_id text not null default public.keysuite_current_company_id(),
  currency text not null check (currency in ('USD','RMB')),
  multiplier numeric(12,6) not null check (multiplier>0 and multiplier<'Infinity'::numeric),
  primary key(company_id,currency)
);

create function keystock.bfia_in_scope() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.keysuite_has_access() is true and exists (
    select 1
    from public.ks_user_selection_scope_v41706 s
    join public.ks_oem_brands b on b.company_id::text=s.company_id::text
    where s.company_id::text=public.keysuite_current_company_id()::text
      and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
      and coalesce(b.active,true) and lower(trim(b.brand_name))='b.g.reich'
      and (s.selection_scope->'keys') ?| array[b.id::text||'|BFI-A',b.id::text||'|*']
  )
$$;
revoke all on function keystock.bfia_in_scope() from public,anon,authenticated;
grant execute on function keystock.bfia_in_scope() to authenticated;

alter table public.ks_bfia_models enable row level security;
revoke all on public.ks_bfia_models from public,anon,authenticated;
grant select on public.ks_bfia_models to authenticated;
create policy bfia_catalogue_read on public.ks_bfia_models for select to authenticated
  using ((select keystock.bfia_in_scope()) and (
    (select public.keysuite_permission_level_textid_v40401('use_product')) in ('full','view')
    or (select public.keysuite_permission_level_textid_v40401('manage_price_list')) in ('full','view')
    or (select public.keysuite_can_view_costing_breakdown_v50031())));

do $policy$
declare relation text;
begin
  foreach relation in array array['ks_bfia_prices','ks_bfia_rates'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select,insert,update on public.%I to authenticated',relation);
    execute format('create policy bfia_price_read on public.%I for select to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bfia_in_scope()) and
        ((select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
          or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
    execute format('create policy bfia_price_write on public.%I for all to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bfia_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')
      with check (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bfia_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')',relation);
  end loop;
end $policy$;

create table keystock.bfia_function_baseline (
  signature text primary key, previous_ddl text not null, installed_ddl text not null
);
alter table keystock.bfia_function_baseline enable row level security;
revoke all on keystock.bfia_function_baseline from public,anon,authenticated;

-- Apply the quotation evidence rules to BFI-A in saved assembly drafts too.
create function keystock.bfia_assembly_value(value jsonb, source jsonb, bundle jsonb, customer text, is_source boolean)
returns jsonb language sql stable set search_path='' as $$
  select case when strpos(coalesce(source::text,'')||coalesce(bundle::text,''),'"BFI-A"')>0 and
    (public.keysuite_can_view_costing_breakdown_v50031() is not true or
      keystock.quote_cost_scope_v50218(jsonb_build_object('pricingSource',source,'pumpsetData',bundle),customer) is not true)
    then keystock.quote_public_value_v50218(value,is_source) else value end
$$;
revoke all on function keystock.bfia_assembly_value(jsonb,jsonb,jsonb,text,boolean) from public,anon,authenticated;

do $patch$
declare target record; definition text;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BHI','BGJ','BRH','BSI'$old$,
      $new$'BFI-A','BHI','BGJ','BRH','BSI'$new$,false),
    ('keysuite_staff.account_price_keys(text,uuid)', $old$'BHI','BGJ','BRH','BSI'$old$,
      $new$'BFI-A','BHI','BGJ','BRH','BSI'$new$,false),
    ('keysuite_staff.customer_price_access(text,text)', $old$right(p_key,4)='|BRH')$old$,
      $new$right(p_key,4)='|BRH' or right(p_key,6)='|BFI-A')$new$,false),
    ('keystock.allowed_family(text)', $old$(upper(trim(family))<>'BRH' or keystock.brh_in_scope())$old$,
      $new$(upper(trim(family))<>'BRH' or keystock.brh_in_scope())
        and (upper(trim(family))<>'BFI-A' or keystock.bfia_in_scope())$new$,true),
    ('keystock.receivable_family_v50120(text)', $old$'GWS','COUPLING','GENERAL','KEYLAB'$old$,
      $new$'COUPLING','GENERAL','KEYLAB'$new$,true),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)', $old$if split_part(k,':',1) not in ('BHI','BRH') then$old$,
      $new$if split_part(k,':',1)='BFI-A' and not keystock.bfia_in_scope() then
    raise exception 'BFI-A is outside your stock authority' using errcode='42501';
  end if;
  if split_part(k,':',1)='GWS' and requested_variant is distinct from 'SKU' then
    raise exception 'Select the exact GWS catalogue configuration' using errcode='23514';
  end if;
  if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS') then$new$,false),
    ('public.keysuite_quick_stock_v50210(text[])', $old$and (family<>'BRH' or keystock.brh_in_scope())$old$,
      $new$and (family<>'BRH' or keystock.brh_in_scope())
        and (family<>'BFI-A' or keystock.bfia_in_scope())$new$,false),
    ('keystock.reporting_v50205(text)', $old$from physical group by family$old$,
      $new$from physical where family<>'BFI-A' or keystock.bfia_in_scope() group by family$new$,false),
    ('keystock.reporting_v50205(text)', $old$select family from keystock.items where company_id=tenant$old$,
      $new$select family from keystock.items where company_id=tenant and (family<>'BFI-A' or keystock.bfia_in_scope())$new$,false),
    ('keystock.reporting_v50205(text)', $old$from physical p where p.cost is null$old$,
      $new$from physical p where p.cost is null and (p.family<>'BFI-A' or keystock.bfia_in_scope())$new$,false),
    ('public.keysuite_list_assemblies_v201()', $old$'pricingSource',i.pricing_source,$old$,
      $new$'pricingSource',keystock.bfia_assembly_value(i.pricing_source,i.pricing_source,null,a.customer_id,true),$new$,false),
    ('public.keysuite_list_assemblies_v218()', $old$'pricingSource',i.pricing_source,$old$,
      $new$'pricingSource',keystock.bfia_assembly_value(i.pricing_source,i.pricing_source,i.item_data->'pumpsetData',a.customer_id,true),$new$,false),
    ('public.keysuite_list_assemblies_v218()', $old$'pumpsetData',i.item_data->'pumpsetData'$old$,
      $new$'pumpsetData',keystock.bfia_assembly_value(i.item_data->'pumpsetData',i.pricing_source,i.item_data->'pumpsetData',a.customer_id,false)$new$,false),
    ('keystock.catalog()', $old$select * from keystock.catalogue_before_v50215_bhi()$old$,
      $new$select c.* from keystock.catalogue_before_v50215_bhi() c where c.family<>'GWS'
  union all
  select 'GWS:'||g.id,'GWS',g.model||' · '||g.series_code||' · '||g.pressure_bar||' Bar','GWS',
    jsonb_build_array(jsonb_build_object('code','SKU','label',g.series_code||' · '||g.pressure_bar||' Bar'))
  from public.ks_products_gws g
  where g.status in ('active','inactive') and nullif(trim(g.series_code),'') is not null and g.pressure_bar>0
    and starts_with(upper(trim(g.model)),upper(trim(g.series_code))||' ')
  union all
  select 'BFI-A:'||m.id,'BFI-A',m.model,'B.G.Reich',
    '[{"code":"BFI-A:1Ph","label":"BFI-A:1Ph"}]'::jsonb
  from public.ks_bfia_models m where keystock.bfia_in_scope()$new$,false)
  ) as changes(signature,anchor,replacement,make_stable)
  loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    if definition is null or length(definition)-length(replace(definition,target.anchor,''))<>length(target.anchor) then
      raise exception 'Unexpected installed function: %',target.signature;
    end if;
    execute replace(case when target.make_stable then replace(definition,'IMMUTABLE','STABLE')
                         else definition end,target.anchor,target.replacement);
    insert into keystock.bfia_function_baseline values
      (target.signature,definition,pg_get_functiondef(to_regprocedure(target.signature)))
      on conflict (signature) do update set installed_ddl=excluded.installed_ddl;
  end loop;
end $patch$;

create function keystock.bfia_configuration_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if split_part(new.item_key,':',1)='BFI-A' and (
    new.variant is distinct from 'BFI-A:1Ph'
    or not exists (select 1 from public.ks_bfia_models m where new.item_key='BFI-A:'||m.id)
    or exists (select 1 from keystock.groups g where g.company_id=new.company_id and g.kind='linked'
      and (g.series_key='BFI-A' or g.item_key=new.item_key) and new.selections ? g.id::text)
  ) then
    raise exception 'Select the exact BFI-A single-phase configuration' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function keystock.bfia_configuration_guard() from public,anon,authenticated;
create trigger bfia_configuration_guard before insert or update on keystock.configurations
  for each row execute function keystock.bfia_configuration_guard();

notify pgrst,'reload schema';
commit;
