begin;
set local lock_timeout = '5s';

create table public.ks_brh_models (
  id text primary key,
  model text not null unique,
  series integer not null check (series in (2,4)),
  kw numeric not null,
  hp numeric not null,
  max_operating_pressure numeric not null,
  source_model text not null,
  outlet text not null,
  stages integer not null,
  weight_kg numeric not null
);
-- Workbook BRH!B4:I8. The Description tab and user confirmation apply
-- Technopolymer, mechanical seal, 240 V / 1Ph / 50 Hz, 2 poles and pressure switch.
insert into public.ks_brh_models values
 ('brh-2-3','BRH 2-3',2,.55,.75,5,'1-2','G1',3,13.4),
 ('brh-2-4','BRH 2-4',2,.75,1,5,'1-3','G1',4,14.9),
 ('brh-4-2','BRH 4-2',4,.55,.75,5,'1-4','G1',2,13),
 ('brh-4-3','BRH 4-3',4,.75,1,5,'1-5','G1',3,14.6),
 ('brh-4-4','BRH 4-4',4,1,1.34,5,'2-2','G1',4,15.8);

create table public.ks_brh_prices (
  company_id text not null default public.keysuite_current_company_id(),
  model_id text not null references public.ks_brh_models(id),
  currency text not null check (currency in ('MYR','USD','RMB')),
  price numeric(14,2) check (price>0 and price<'Infinity'::numeric),
  rarity text not null default 'many' check (rarity in ('many','common','rare','fixed')),
  primary key(company_id,model_id,currency),
  check (rarity<>'fixed' or currency='MYR')
);
create table public.ks_brh_rates (
  company_id text not null default public.keysuite_current_company_id(),
  currency text not null check (currency in ('USD','RMB')),
  multiplier numeric(12,6) not null check (multiplier>0 and multiplier<'Infinity'::numeric),
  primary key(company_id,currency)
);

create function keystock.brh_in_scope() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.keysuite_has_access() is true and exists (
    select 1
    from public.ks_user_selection_scope_v41706 s
    join public.ks_oem_brands b on b.company_id::text=s.company_id::text
    where s.company_id::text=public.keysuite_current_company_id()::text
      and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
      and coalesce(b.active,true) and lower(trim(b.brand_name))='b.g.reich'
      and (s.selection_scope->'keys') ?| array[b.id::text||'|BRH',b.id::text||'|*']
  )
$$;
revoke all on function keystock.brh_in_scope() from public,anon,authenticated;
grant execute on function keystock.brh_in_scope() to authenticated;

alter table public.ks_brh_models enable row level security;
revoke all on public.ks_brh_models from public,anon,authenticated;
grant select on public.ks_brh_models to authenticated;
create policy brh_catalogue_read on public.ks_brh_models for select to authenticated
  using ((select keystock.brh_in_scope()) and (
    (select public.keysuite_permission_level_textid_v40401('use_product')) in ('full','view')
    or (select public.keysuite_permission_level_textid_v40401('manage_price_list')) in ('full','view')
    or (select public.keysuite_can_view_costing_breakdown_v50031())));

do $policy$
declare relation text;
begin
  foreach relation in array array['ks_brh_prices','ks_brh_rates'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select,insert,update on public.%I to authenticated',relation);
    execute format('create policy brh_price_read on public.%I for select to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.brh_in_scope()) and
        ((select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
          or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
    execute format('create policy brh_price_write on public.%I for all to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.brh_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')
      with check (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.brh_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')',relation);
  end loop;
end $policy$;

-- Record exactly the functions changed so a pre-use rollback can restore them.
create table keystock.brh_function_baseline (
  signature text primary key,
  previous_ddl text not null,
  installed_ddl text not null
);
alter table keystock.brh_function_baseline enable row level security;
revoke all on keystock.brh_function_baseline from public,anon,authenticated;

do $patch$
declare target record; definition text;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BHI','BGJ','BSI'$old$, $new$'BHI','BGJ','BRH','BSI'$new$),
    ('keysuite_staff.account_price_keys(text,uuid)', $old$'BHI','BGJ','BSI'$old$, $new$'BHI','BGJ','BRH','BSI'$new$),
    ('keysuite_staff.customer_price_access(text,text)', $old$right(p_key,4)='|BHI')$old$,
      $new$right(p_key,4)='|BHI' or right(p_key,4)='|BRH')$new$),
    ('keystock.allowed_family(text)', $old$not in ('BASEPLATE','COMPONENT','KEYPLC','MANIFOLD')$old$,
      $new$not in ('BASEPLATE','COMPONENT','KEYPLC','MANIFOLD')
        and (upper(trim(family))<>'BRH' or keystock.brh_in_scope())$new$),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)', $old$if split_part(k,':',1)<>'BHI' then$old$,
      $new$if split_part(k,':',1)='BRH' and not keystock.brh_in_scope() then
    raise exception 'BRH is outside your stock authority' using errcode='42501';
  end if;
  if split_part(k,':',1) not in ('BHI','BRH') then$new$),
    ('public.keysuite_quick_stock_v50210(text[])', $old$where company_id=tenant and (p_families is null or family=any(p_families))$old$,
      $new$where company_id=tenant and (p_families is null or family=any(p_families))
        and (family<>'BRH' or keystock.brh_in_scope())$new$),
    ('keystock.catalog()', $old$from public.ks_bhi_skus sku$old$,
      $new$from public.ks_bhi_skus sku
  union all
  select 'BRH:'||m.id,'BRH',m.model,'B.G.Reich',
    '[{"code":"BRH:1Ph","label":"BRH:1Ph"}]'::jsonb
  from public.ks_brh_models m where keystock.brh_in_scope()$new$)
  ) as changes(signature,anchor,replacement)
  loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    if definition is null or length(definition)-length(replace(definition,target.anchor,''))<>length(target.anchor) then
      raise exception 'Unexpected installed function: %',target.signature;
    end if;
    execute replace(definition,target.anchor,target.replacement);
    insert into keystock.brh_function_baseline values
      (target.signature,definition,pg_get_functiondef(to_regprocedure(target.signature)));
  end loop;
end $patch$;

create function keystock.brh_configuration_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if split_part(new.item_key,':',1)='BRH' and (
    new.variant is distinct from 'BRH:1Ph'
    or not exists (select 1 from public.ks_brh_models m where new.item_key='BRH:'||m.id)
    or exists (select 1 from keystock.groups g where g.company_id=new.company_id and g.kind='linked'
      and (g.series_key='BRH' or g.item_key=new.item_key) and new.selections ? g.id::text)
  ) then
    raise exception 'Select the exact BRH single-phase configuration' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function keystock.brh_configuration_guard() from public,anon,authenticated;
create trigger brh_configuration_guard before insert or update on keystock.configurations
  for each row execute function keystock.brh_configuration_guard();

notify pgrst,'reload schema';
commit;
