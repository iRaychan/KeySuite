begin;

create table public.ks_engine_catalogue (
  id text primary key,
  model text not null unique,
  hp numeric not null check (hp between 1 and 1000),
  rpm integer not null check (rpm in (1500,2900,3000)),
  cooling text not null check (cooling in ('Air Cooled','Water Cooled')),
  length_mm integer not null check (length_mm>0),
  width_mm integer not null check (width_mm>0),
  weight_kg numeric check (weight_kg>0),
  shaft_mm numeric check (shaft_mm>0),
  tank_size text check (tank_size in ('S','M','L','XL','XXL')),
  source_row integer not null unique
);
create table public.ks_engine_prices (
  product_id text not null references public.ks_engine_catalogue(id),
  currency text not null check (currency in ('USD','RMB','MYR')),
  price numeric(14,2) check (price>=0 and price<'Infinity'::numeric),
  rarity text not null check (rarity in ('many','common','rare','fixed')),
  primary key (product_id,currency)
);
create table public.ks_baseplate_tank_prices (
  tank_size text primary key check (tank_size in ('S','M','L','XL','XXL')),
  price numeric(14,2) check (price>=0 and price<'Infinity'::numeric)
);

alter table public.ks_engine_catalogue enable row level security;
alter table public.ks_engine_prices enable row level security;
alter table public.ks_baseplate_tank_prices enable row level security;
revoke all on public.ks_engine_catalogue,public.ks_engine_prices,public.ks_baseplate_tank_prices from public,anon,authenticated;
grant select on public.ks_engine_catalogue,public.ks_engine_prices,public.ks_baseplate_tank_prices to authenticated;
grant insert,update on public.ks_engine_prices,public.ks_baseplate_tank_prices to authenticated;
create policy engine_catalogue_read on public.ks_engine_catalogue for select to authenticated
  using ((select public.keysuite_has_access()) is true);
create policy engine_prices_read on public.ks_engine_prices for select to authenticated
  using ((select public.keysuite_has_access()) is true and
    ((select public.keysuite_permission_level('view_costing_breakdown')) in ('full','view')
      or (select public.keysuite_current_role())='owner'));
create policy engine_prices_insert on public.ks_engine_prices for insert to authenticated
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full');
create policy engine_prices_update on public.ks_engine_prices for update to authenticated
  using ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full')
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full');
create policy tank_prices_read on public.ks_baseplate_tank_prices for select to authenticated
  using ((select public.keysuite_has_access()) is true and
    ((select public.keysuite_permission_level('view_costing_breakdown')) in ('full','view')
      or (select public.keysuite_current_role())='owner'));
create policy tank_prices_insert on public.ks_baseplate_tank_prices for insert to authenticated
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full');
create policy tank_prices_update on public.ks_baseplate_tank_prices for update to authenticated
  using ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full')
  with check ((select public.keysuite_has_access()) is true and (select public.keysuite_current_role())='owner'
    and (select public.keysuite_permission_level('manage_price_list'))='full');

with source(source_row,model,hp,rpm,length_mm,width_mm,tank_size,usd,rarity) as (values
  (4,'BAC 40',4.7,2900,500,500,null,null,'many'),
  (5,'BAC 55',5,2900,500,500,null,null,'many'),
  (6,'BAC 75',6.7,2900,500,500,null,null,'many'),
  (7,'BAC 100',10,2900,500,500,null,null,'many'),
  (8,'BVAC 200',20,2900,800,800,null,null,'many'),
  (9,'BVAC 250',25,2900,800,800,null,null,'many'),
  (14,'BWC 3N25G',25,3000,950,600,'S',1170,'common'),
  (15,'BWC 3N30G',30,3000,950,600,'S',1201,'common'),
  (16,'BWC 4N40E',40,3000,1150,600,'S',1264,'common'),
  (17,'BWC 4N45E',45,3000,1150,600,'S',1302,'common'),
  (18,'BWC 4N55E',55,3000,1150,600,'M',1414,'common'),
  (19,'BWC 4N60E',60,3000,1150,600,'M',1494,'common'),
  (20,'BWC 4N85E',85,3000,1200,600,'M',1817,'common'),
  (21,'BWC 4N95E',95,3000,1200,600,'M',1932,'common'),
  (22,'BWC 4N100',100,3000,1200,600,'L',2015,'common'),
  (23,'BWC 4T120E',120,3000,1200,600,'L',2337,'common'),
  (24,'BWC 6T140B',140,3000,1950,1000,'L',4213,'rare'),
  (25,'BWC 6T170B',170,3000,1950,1000,'L',4452,'rare'),
  (26,'BWC 6I200B',200,3000,1950,1000,'L',4613,'rare'),
  (27,'BWC 6I240B',240,3000,1950,1000,'L',4855,'rare'),
  (28,'BWC 6I270A',270,3000,1950,1000,'XL',6032,'rare'),
  (29,'BWC 6I300W',300,3000,2400,1210,'XL',7960,'rare'),
  (30,'BWC 6I350W',350,3000,2400,1210,'XL',8283,'rare'),
  (36,'BWC 4I75DS',75,1500,1450,800,'L',2868,'common'),
  (37,'BWC 4I100DS',100,1500,1450,800,'L',3027,'common'),
  (38,'BWC 6N105BS',105,1500,1450,800,'L',3477,'common'),
  (39,'BWC 6I140BS',140,1500,1450,800,'L',3922,'rare'),
  (40,'BWC 6I160BS',160,1500,1450,800,'L',4097,'rare'),
  (41,'BWC 6I190JS',190,1500,1450,800,'L',4717,'rare'),
  (42,'BWC 6I200AS',200,1500,1450,800,'L',5815,'rare'),
  (43,'BWC 6I220AS',220,1500,1450,800,'L',6101,'rare'),
  (44,'BWC 6T270WS',270,1500,1680,920,'XL',6689,'rare'),
  (45,'BWC 6I325WS',325,1500,1680,920,'XL',6938,'rare'),
  (46,'BWC 6I350WS',350,1500,1680,920,'XL',7733,'rare'),
  (47,'BWC 6I400WS',400,1500,1680,920,'XL',8290,'rare'),
  (48,'BWC 6I475MS',475,1500,1680,920,'XL',11088,'rare'),
  (49,'BWC 6I540MS',540,1500,1680,920,'XL',13855,'rare')
), catalogue as (
  insert into public.ks_engine_catalogue(id,model,hp,rpm,cooling,length_mm,width_mm,tank_size,source_row)
  select 'engine-'||lower(replace(model,' ','-')),model,hp,rpm,
    case when rpm=2900 then 'Air Cooled' else 'Water Cooled' end,length_mm,width_mm,tank_size,source_row
  from source returning id,source_row
)
insert into public.ks_engine_prices(product_id,currency,price,rarity)
select catalogue.id,'USD',source.usd,source.rarity from catalogue join source using(source_row);

insert into public.ks_baseplate_tank_prices(tank_size) values ('S'),('M'),('L'),('XL'),('XXL');

alter table public.ks_app_settings add column if not exists engine_usd_multiplier numeric,
  add column if not exists engine_rmb_multiplier numeric;

do $$
declare f text;
begin
  f := pg_get_functiondef('keysuite_staff.oem_price_groups()'::regprocedure);
  if position(quote_literal('MOTOR') in f)=0 then raise exception 'Expected commercial price groups prerequisite is missing'; end if;
  execute replace(f,quote_literal('MOTOR'),quote_literal('MOTOR')||','||quote_literal('ENGINE'));
  f := pg_get_functiondef('keysuite_staff.account_price_keys(text,uuid)'::regprocedure);
  if position(quote_literal('MOTOR') in f)=0 then raise exception 'Expected Staff commercial scope prerequisite is missing'; end if;
  execute replace(f,quote_literal('MOTOR'),quote_literal('MOTOR')||','||quote_literal('ENGINE'));
  f := pg_get_functiondef('keystock.category_rule_v50089(text,text,jsonb,text)'::regprocedure);
  if position(quote_literal('BGJ') in f)=0 then raise exception 'Expected BGJ category prerequisite is missing'; end if;
  execute replace(f,quote_literal('BGJ'),quote_literal('BGJ')||','||quote_literal('ENGINE'));
  f := pg_get_functiondef('keysuite_g_private.save_multiplier(text,text,numeric)'::regprocedure);
  if position(quote_literal('BGJ') in f)=0 then raise exception 'Expected BGJ multiplier prerequisite is missing'; end if;
  execute replace(f,quote_literal('BGJ'),quote_literal('BGJ')||','||quote_literal('ENGINE'));
  f := pg_get_functiondef('keystock.quotation_costs_v50088()'::regprocedure);
  if position('i.family not in (''B'',''BCP'',''BGJ'')' in f)=0 then
    raise exception 'Expected BGJ stock costing prerequisite is missing';
  end if;
  execute replace(f,'i.family not in (''B'',''BCP'',''BGJ'')',
    'i.family not in (''B'',''BCP'',''BGJ'',''ENGINE'')');
end;
$$;

alter function keystock.catalog() rename to catalog_v50104_previous;
create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
  select * from keystock.catalog_v50104_previous()
  union all
  select 'ENGINE:'||e.id,'ENGINE',e.model,'B.G.Reich',
    '[{"code":"SKU","label":"Standard"}]'::jsonb from public.ks_engine_catalogue e
$$;
revoke all on function keystock.catalog() from public,anon,authenticated;
alter function keystock.receipt_configuration_v102(text,text,jsonb,text) rename to receipt_configuration_before_engine;
create function keystock.receipt_configuration_v102(c text,k text,sels jsonb,requested_variant text) returns uuid
language plpgsql volatile set search_path='' as $$
declare source record; config uuid;
begin
  if k not like 'ENGINE:%' then return keystock.receipt_configuration_before_engine(c,k,sels,requested_variant); end if;
  select * into source from keystock.catalog() where key=k;
  if not found or requested_variant is distinct from 'SKU' then raise exception 'Select an exact Engine model'; end if;
  insert into keystock.items(company_id,key,family,model,brand) values(c,k,source.family,source.model,source.brand)
    on conflict do nothing;
  perform keystock.validate_selections(c,k,sels);
  insert into keystock.configurations(company_id,item_key,selections,variant)
    values(c,k,sels,'SKU') on conflict do nothing;
  select id into strict config from keystock.configurations where company_id=c and item_key=k and selections=sels and variant='SKU';
  return config;
end;
$$;
revoke all on function keystock.receipt_configuration_v102(text,text,jsonb,text),
  keystock.receipt_configuration_before_engine(text,text,jsonb,text) from public,anon,authenticated;
commit;
