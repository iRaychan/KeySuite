begin;

alter table public.ks_engine_catalogue add column starting_voltages smallint[]
  check (starting_voltages <@ array[12,24]::smallint[] and array_position(starting_voltages,null) is null);

create table public.ks_engine_battery_prices (
  voltage smallint primary key check (voltage in (12,24)),
  price numeric(14,2) check (price>=0 and price<'Infinity'::numeric)
);
insert into public.ks_engine_battery_prices(voltage) values (12),(24);

create table public.ks_hsc_catalogue (
  id text primary key,
  model text not null unique
);
insert into public.ks_hsc_catalogue values
  ('hsc-125-80-210','HSC 125-80-210'),
  ('hsc-100-80-240','HSC 100-80-240'),
  ('hsc-125-80-270','HSC 125-80-270'),
  ('hsc-125-80-370','HSC 125-80-370'),
  ('hsc-150-100-250','HSC 150-100-250'),
  ('hsc-150-100-310','HSC 150-100-310'),
  ('hsc-150-100-375','HSC 150-100-375'),
  ('hsc-200-125-230','HSC 200-125-230'),
  ('hsc-200-125-290','HSC 200-125-290'),
  ('hsc-200-125-365','HSC 200-125-365'),
  ('hsc-200-125-500','HSC 200-125-500'),
  ('hsc-200-150-290','HSC 200-150-290'),
  ('hsc-200-150-360','HSC 200-150-360'),
  ('hsc-200-150-400','HSC 200-150-400'),
  ('hsc-200-150-460','HSC 200-150-460'),
  ('hsc-200-150-605','HSC 200-150-605'),
  ('hsc-250-200-320','HSC 250-200-320'),
  ('hsc-250-200-420','HSC 250-200-420'),
  ('hsc-250-200-520','HSC 250-200-520'),
  ('hsc-250-200-670','HSC 250-200-670'),
  ('hsc-300-250-370','HSC 300-250-370'),
  ('hsc-300-250-420','HSC 300-250-420'),
  ('hsc-300-250-480','HSC 300-250-480'),
  ('hsc-300-250-600','HSC 300-250-600'),
  ('hsc-300-250-710','HSC 300-250-710'),
  ('hsc-300-250-800','HSC 300-250-800'),
  ('hsc-350-300-300','HSC 350-300-300'),
  ('hsc-350-300-390','HSC 350-300-390'),
  ('hsc-400-300-435','HSC 400-300-435'),
  ('hsc-350-300-445','HSC 350-300-445'),
  ('hsc-400-300-560','HSC 400-300-560'),
  ('hsc-400-300-700','HSC 400-300-700'),
  ('hsc-400-300-800','HSC 400-300-800'),
  ('hsc-400-350-360','HSC 400-350-360'),
  ('hsc-450-350-430','HSC 450-350-430'),
  ('hsc-400-350-510','HSC 400-350-510'),
  ('hsc-500-350-590','HSC 500-350-590'),
  ('hsc-400-350-620','HSC 400-350-620'),
  ('hsc-500-350-690','HSC 500-350-690'),
  ('hsc-500-400-540','HSC 500-400-540'),
  ('hsc-500-400-620','HSC 500-400-620'),
  ('hsc-500-400-750','HSC 500-400-750'),
  ('hsc-600-500-510','HSC 600-500-510'),
  ('hsc-600-500-640','HSC 600-500-640'),
  ('hsc-600-500-700','HSC 600-500-700'),
  ('hsc-600-500-790','HSC 600-500-790'),
  ('hsc-600-500-890','HSC 600-500-890'),
  ('hsc-600-500-1050','HSC 600-500-1050'),
  ('hsc-700-600-540','HSC 700-600-540'),
  ('hsc-700-600-620','HSC 700-600-620'),
  ('hsc-700-600-710','HSC 700-600-710'),
  ('hsc-700-600-830','HSC 700-600-830'),
  ('hsc-700-600-1100','HSC 700-600-1100'),
  ('hsc-800-700-590','HSC 800-700-590'),
  ('hsc-800-700-710','HSC 800-700-710'),
  ('hsc-800-700-820','HSC 800-700-820'),
  ('hsc-900-800-740','HSC 900-800-740'),
  ('hsc-900-800-840','HSC 900-800-840'),
  ('hsc-900-800-970','HSC 900-800-970'),
  ('hsc-1000-900-1000','HSC 1000-900-1000'),
  ('hsc-1000-900-1050','HSC 1000-900-1050'),
  ('hsc-1000-900-1200','HSC 1000-900-1200'),
  ('hsc-1200-1000-1200','HSC 1200-1000-1200');

create table public.ks_hsc_price_overrides (
  product_id text references public.ks_hsc_catalogue(id),
  material text check (material in ('CI / CI / SS / GP','CI / CI / SS / MS','CI / SS / SS / GP','CI / SS / SS / MS','CI / BR / SS / GP','CI / BR / SS / MS')),
  currency text check (currency in ('USD','RMB','MYR')),
  price numeric(14,2) check (price>=0 and price<'Infinity'::numeric),
  rarity text not null check (rarity in ('many','common','rare','fixed')),
  primary key (product_id,material,currency)
);
create table public.ks_hsc_baseplate_costing (
  id text primary key check (id='default'),
  costing jsonb not null default '{"family":"HSC"}' check (jsonb_typeof(costing)='object')
);
insert into public.ks_hsc_baseplate_costing(id) values ('default');

alter table public.ks_engine_battery_prices enable row level security;
alter table public.ks_hsc_catalogue enable row level security;
alter table public.ks_hsc_price_overrides enable row level security;
alter table public.ks_hsc_baseplate_costing enable row level security;

revoke all on public.ks_engine_battery_prices, public.ks_hsc_price_overrides,
  public.ks_hsc_baseplate_costing, public.ks_hsc_catalogue from public, anon, authenticated;
grant select on public.ks_engine_battery_prices, public.ks_hsc_price_overrides,
  public.ks_hsc_baseplate_costing to authenticated;
grant insert, update on public.ks_engine_battery_prices, public.ks_hsc_price_overrides to authenticated;
grant update on public.ks_hsc_baseplate_costing to authenticated;

do $$
declare relation regclass;
begin
  foreach relation in array array['public.ks_engine_battery_prices'::regclass,
    'public.ks_hsc_price_overrides'::regclass,'public.ks_hsc_baseplate_costing'::regclass] loop
    execute format('create policy costing_read on %s for select to authenticated using
      ((select public.keysuite_has_access()) is true and
      ((select public.keysuite_permission_level(''view_costing_breakdown'')) in (''full'',''view'')
        or (select public.keysuite_permission_level(''manage_price_list'')) = ''full''))', relation);
    execute format('create policy costing_update on %s for update to authenticated using
      ((select public.keysuite_has_access()) is true and
       (select public.keysuite_permission_level(''manage_price_list'')) = ''full'')
      with check ((select public.keysuite_has_access()) is true and
       (select public.keysuite_permission_level(''manage_price_list'')) = ''full'')',relation);
  end loop;
end $$;

create policy hsc_price_insert on public.ks_hsc_price_overrides for insert to authenticated
  with check ((select public.keysuite_has_access()) is true and
    (select public.keysuite_permission_level('manage_price_list'))='full');
drop policy costing_update on public.ks_engine_battery_prices;
create policy battery_price_update on public.ks_engine_battery_prices for update to authenticated
  using ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full')
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full');
create policy battery_price_insert on public.ks_engine_battery_prices for insert to authenticated
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full');

create function public.keysuite_save_hsc_baseplate_panel_v50107(p_panel text,p_values jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare saved jsonb;
begin
  if p_panel is null or p_panel not in ('cChannels','general','engineGeneral')
    or jsonb_typeof(p_values) is distinct from 'object' then
    raise exception 'Invalid HSC Baseplate panel';
  end if;
  update public.ks_hsc_baseplate_costing
  set costing=jsonb_set(costing,array[p_panel],p_values)
  where id='default' returning costing into saved;
  if not found then raise exception 'HSC Baseplate costing could not be saved'; end if;
  return saved;
end $$;
revoke all on function public.keysuite_save_hsc_baseplate_panel_v50107(text,jsonb) from public,anon;
grant execute on function public.keysuite_save_hsc_baseplate_panel_v50107(text,jsonb) to authenticated;

do $$
declare f text; target regprocedure;
begin
  foreach target in array array['keysuite_staff.oem_price_groups()'::regprocedure,
    'keysuite_staff.account_price_keys(text,uuid)'::regprocedure,
    'keystock.category_rule_v50089(text,text,jsonb,text)'::regprocedure] loop
    f:=pg_get_functiondef(target);
    if position(quote_literal('ENGINE') in f)=0 then
      raise exception 'V5.01.04 Engine commercial prerequisite missing for %',target;
    end if;
    execute replace(f,quote_literal('ENGINE'),quote_literal('ENGINE')||','||quote_literal('HSC'));
  end loop;
  f:=pg_get_functiondef('keystock.quotation_costs_v50088()'::regprocedure);
  if position('i.family not in (''B'',''BCP'',''BGJ'',''ENGINE'')' in f)=0 then
    raise exception 'V5.01.04 Engine Stock pricing prerequisite missing';
  end if;
  execute replace(f,'i.family not in (''B'',''BCP'',''BGJ'',''ENGINE'')',
    'i.family not in (''B'',''BCP'',''BGJ'',''ENGINE'',''HSC'')');
end $$;

alter function keystock.catalog() rename to catalog_before_hsc;
create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
  select * from keystock.catalog_before_hsc()
  union all
  select 'HSC:'||p.id,'HSC',p.model,'B.G.Reich',
    '[{"code":"CI / CI / SS / GP","label":"CI / CI / SS / GP"},{"code":"CI / CI / SS / MS","label":"CI / CI / SS / MS"},{"code":"CI / SS / SS / GP","label":"CI / SS / SS / GP"},{"code":"CI / SS / SS / MS","label":"CI / SS / SS / MS"},{"code":"CI / BR / SS / GP","label":"CI / BR / SS / GP"},{"code":"CI / BR / SS / MS","label":"CI / BR / SS / MS"}]'::jsonb
  from public.ks_hsc_catalogue p
$$;
revoke all on function keystock.catalog() from public,anon,authenticated;

alter function keystock.receipt_configuration_v102(text,text,jsonb,text) rename to receipt_configuration_before_hsc;
create function keystock.receipt_configuration_v102(c text,k text,sels jsonb,requested_variant text) returns uuid
language plpgsql volatile set search_path='' as $$
declare src record; config uuid;
begin
  if k not like 'HSC:%' then return keystock.receipt_configuration_before_hsc(c,k,sels,requested_variant); end if;
  select * into src from keystock.catalog() where key=k;
  if not found or not exists(select 1 from jsonb_array_elements(src.choices) v where v->>'code'=requested_variant) then
    raise exception 'Select the exact HSC material and seal configuration';
  end if;
  insert into keystock.items(company_id,key,family,model,brand) values(c,k,src.family,src.model,src.brand) on conflict do nothing;
  perform keystock.validate_selections(c,k,sels);
  insert into keystock.configurations(company_id,item_key,selections,variant)
    values(c,k,sels,requested_variant) on conflict do nothing;
  select id into strict config from keystock.configurations
    where company_id=c and item_key=k and selections=sels and variant=requested_variant;
  return config;
end $$;
revoke all on function keystock.receipt_configuration_v102(text,text,jsonb,text),
  keystock.receipt_configuration_before_hsc(text,text,jsonb,text) from public,anon,authenticated;
commit;
