begin;

alter table public.ks_app_settings add column if not exists bgj_usd_multiplier numeric,
  add column if not exists bgj_rmb_multiplier numeric;
create table public.ks_products_bgj (
  id text primary key,
  model text not null unique,
  shaft_mm numeric not null check (shaft_mm>0),
  length_mm integer not null check (length_mm>0),
  width_mm integer not null check (width_mm>0),
  inlet text not null,
  outlet text not null,
  source_row integer not null unique
);
alter table public.ks_products_bgj enable row level security;
revoke all on public.ks_products_bgj from public,anon,authenticated;
grant select on public.ks_products_bgj to authenticated;
create policy bgj_catalogue_read on public.ks_products_bgj for select to authenticated
  using ((select public.keysuite_has_access()) is true);

-- BGJ Data!B4:G11, available attachment 004 - BGJ 261201 - V1.0.xlsx.
insert into public.ks_products_bgj values
  ('bgj-2l','BGJ 2L',38.1,622,308,'DN50','DN50',4),
  ('bgj-3l','BGJ 3L',38.1,736,432,'DN80','DN80',5),
  ('bgj-4l','BGJ 4L',38.1,814,508,'DN100','DN100',6),
  ('bgj-6l','BGJ 6L',38.1,900,578,'DN150','DN150',7),
  ('bgj-8l','BGJ 8L',44.4,1025,705,'DN200','DN200',8),
  ('bgj-10l','BGJ 10L',44.4,1237,786,'DN250','DN250',9),
  ('bgj-12l','BGJ 12L',50,1163,925,'DN300','DN300',10),
  ('bgj-12v','BGJ 12V',50,1163,925,'DN300','DN300',11);

create table public.ks_bgj_prices (
  product_id text not null references public.ks_products_bgj(id),
  material text not null check (material in ('CI / DI / SS / MS','CI / SS / SS / MS')),
  currency text not null check (currency in ('USD','RMB','MYR')),
  price numeric not null check (price>=0 and price<'Infinity'::numeric),
  rarity text not null check (rarity in ('many','common','rare','fixed')),
  primary key(product_id,material,currency)
);
alter table public.ks_bgj_prices enable row level security;
revoke all on public.ks_bgj_prices from public,anon,authenticated;
grant select,insert,update on public.ks_bgj_prices to authenticated;
create policy bgj_price_read on public.ks_bgj_prices for select to authenticated
  using ((select public.keysuite_has_access()) is true);
create policy bgj_price_insert on public.ks_bgj_prices for insert to authenticated
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner');
create policy bgj_price_update on public.ks_bgj_prices for update to authenticated
  using ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner')
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner');

-- Price Column!C4:I11 has 0 / Many for every configuration and no currency
-- label. The UI defaults unsaved currencies to the same unpriced state.
insert into public.ks_bgj_prices
  select p.id,m.code,'MYR',0,'many' from public.ks_products_bgj p
  cross join (values ('CI / DI / SS / MS'),('CI / SS / SS / MS')) as m(code);

alter function keystock.catalog() rename to catalog_v50100_previous;
create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
  select * from keystock.catalog_v50100_previous()
  union all
  select 'BGJ:'||p.id,'BGJ',p.model,'B.G.Reich',
    '[{"code":"CI / DI / SS / MS","label":"CI / DI / SS / Mechanical Seal"},{"code":"CI / SS / SS / MS","label":"CI / SS / SS / Mechanical Seal"}]'::jsonb
  from public.ks_products_bgj p
$$;
revoke all on function keystock.catalog() from public,anon,authenticated;

alter function keystock.receipt_configuration_v102(text,text,jsonb,text) rename to receipt_configuration_before_bgj;
create function keystock.receipt_configuration_v102(c text,k text,sels jsonb,requested_variant text) returns uuid
language plpgsql volatile set search_path='' as $$
declare source record; config uuid;
begin
  if k not like 'BGJ:%' then return keystock.receipt_configuration_before_bgj(c,k,sels,requested_variant); end if;
  select * into source from keystock.catalog() where key=k;
  if not found or not exists(select 1 from jsonb_array_elements(source.choices) v where v->>'code'=requested_variant) then
    raise exception 'Select the exact BGJ pump material';
  end if;
  insert into keystock.items(company_id,key,family,model,brand) values(c,k,source.family,source.model,source.brand) on conflict do nothing;
  perform keystock.validate_selections(c,k,sels);
  insert into keystock.configurations(company_id,item_key,selections,variant)
    values(c,k,sels,requested_variant) on conflict do nothing;
  select id into strict config from keystock.configurations where company_id=c and item_key=k and selections=sels and variant=requested_variant;
  return config;
end;
$$;
revoke all on function keystock.receipt_configuration_v102(text,text,jsonb,text),
  keystock.receipt_configuration_before_bgj(text,text,jsonb,text) from public,anon,authenticated;

-- Extend the existing validated pricing writers without duplicating them.
do $$
declare f text;
begin
  f := pg_get_functiondef('keystock.category_rule_v50089(text,text,jsonb,text)'::regprocedure);
  if position(quote_literal('BGF') in f)=0 then raise exception 'Expected category writer prerequisite is missing'; end if;
  execute replace(f,quote_literal('BGF'),quote_literal('BGF')||','||quote_literal('BGJ'));
  f := pg_get_functiondef('keysuite_g_private.save_multiplier(text,text,numeric)'::regprocedure);
  if position(quote_literal('BGF') in f)=0 then raise exception 'Expected multiplier writer prerequisite is missing'; end if;
  execute replace(f,quote_literal('BGF'),quote_literal('BGF')||','||quote_literal('BGJ'));
  f := pg_get_functiondef('keystock.quotation_costs_v50088()'::regprocedure);
  if position('i.family not in ('||quote_literal('B')||','||quote_literal('BCP') in f)=0 then
    raise exception 'Expected B/BCP stock cost prerequisite is missing';
  end if;
  execute replace(f,'i.family not in ('||quote_literal('B')||','||quote_literal('BCP')||')',
    'i.family not in ('||quote_literal('B')||','||quote_literal('BCP')||','||quote_literal('BGJ')||')');
end;
$$;

commit;
