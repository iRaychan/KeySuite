begin;

-- This migration depends on the installed Option A entry points. Match their
-- saved definitions and grants before wrapping them a second time.
do $$
declare
  entrypoint text;
begin
  foreach entrypoint in array array['keystock.catalog()','keystock.receipt_configuration_v102(text,text,jsonb,text)'] loop
    if not exists (
      select 1 from keystock.bsi_function_baseline b join pg_proc p on p.oid=to_regprocedure(b.signature)
      where b.signature=entrypoint and b.installed_ddl=pg_get_functiondef(p.oid)
        and b.installed_acl is not distinct from p.proacl and b.installed_owner=p.proowner
    ) then
      raise exception 'Installed Option A entry point differs: %',entrypoint;
    end if;
  end loop;
end $$;

-- BHI sheet, rows 4–44. Use the displayed Column B identity, including every
-- suffix. Power and connections use columns C, D, H and I respectively.
create table public.ks_bhi_models (
  id text primary key check (id ~ '^[0-9]+-[0-9]+(B|-[0-9]+)?$'),
  series text not null check (series in ('2','4','8','8B','12','12B','16','20')),
  kw numeric not null check (kw>0),
  hp numeric not null check (hp>0),
  inlet text not null,
  outlet text not null,
  source_row integer not null unique
);

insert into public.ks_bhi_models(id,series,kw,hp,inlet,outlet,source_row) values
  ('2-2','2',0.37,0.5,'G1','G1',4),
  ('2-3','2',0.37,0.5,'G1','G1',5),
  ('2-4','2',0.55,0.75,'G1','G1',6),
  ('2-5','2',0.55,0.75,'G1','G1',7),
  ('2-6','2',0.75,1,'G1','G1',8),
  ('4-2','4',0.55,0.75,'G1¼','G1',9),
  ('4-3','4',0.75,1,'G1¼','G1',10),
  ('4-4','4',0.75,1,'G1¼','G1',11),
  ('4-5','4',1,1.34,'G1¼','G1',12),
  ('4-6','4',1.1,1.5,'G1¼','G1',13),
  ('8-10','8',0.55,0.75,'G1½','G1½',14),
  ('8-20-1','8',0.75,1,'G1½','G1½',15),
  ('8-20','8',1,1.34,'G1½','G1½',16),
  ('8-30-1','8',1.5,2,'G1½','G1½',17),
  ('8-30','8',1.85,2.5,'G1½','G1½',18),
  ('8-40-1','8',2.2,3,'G1½','G1½',19),
  ('8-40','8',2.2,3,'G1½','G1½',20),
  ('8-1B','8B',0.55,0.75,'G1½','G1½',21),
  ('8-2B','8B',0.75,1,'G1½','G1½',22),
  ('8-3B','8B',1.1,1.5,'G1½','G1½',23),
  ('8-4B','8B',1.5,2,'G1½','G1½',24),
  ('8-5B','8B',2.2,3,'G1½','G1½',25),
  ('8-6B','8B',3,4,'G1½','G1½',26),
  ('12-10','12',1,1.34,'G1½','G1½',27),
  ('12-20-1','12',1.5,2,'G1½','G1½',28),
  ('12-20','12',1.85,2.5,'G1½','G1½',29),
  ('12-30-1','12',2.2,3,'G1½','G1½',30),
  ('12-30','12',3,4,'G1½','G1½',31),
  ('12-1B','12B',0.75,1,'G1½','G1½',32),
  ('12-2B','12B',1.1,1.5,'G1½','G1½',33),
  ('12-3B','12B',1.85,2.5,'G1½','G1½',34),
  ('12-4B','12B',2.2,3,'G1½','G1½',35),
  ('12-5B','12B',3,4,'G1½','G1½',36),
  ('16-1','16',1,1.34,'G2','G2',37),
  ('16-2','16',1.5,2,'G2','G2',38),
  ('16-3','16',2.2,3,'G2','G2',39),
  ('16-4','16',3,4,'G2','G2',40),
  ('20-1','20',1,1.34,'G2','G2',41),
  ('20-2','20',1.85,2.5,'G2','G2',42),
  ('20-3','20',3,4,'G2','G2',43),
  ('20-4','20',4,5.5,'G2','G2',44);

create table public.ks_bhi_skus (
  id text primary key,
  model_id text not null references public.ks_bhi_models(id),
  material text not null check (material in ('SS304')),
  phase text not null check (phase in ('1Ph','3Ph')),
  model text not null unique,
  unique(model_id,material,phase)
);

-- Three phase is offered on each model. Single phase ends at 3 HP.
insert into public.ks_bhi_skus(id,model_id,material,phase,model)
select 'bhi-'||m.id||p.suffix,m.id,'SS304',p.phase,'BHI '||m.id||upper(p.suffix)
from public.ks_bhi_models m
cross join (values ('1Ph',''),('3Ph','t')) p(phase,suffix)
where p.phase='3Ph' or m.hp<=3;

create table public.ks_bhi_seals (
  code text primary key,
  face text not null,
  elastomer text not null,
  label text not null,
  standard boolean not null,
  unique(face,elastomer)
);
insert into public.ks_bhi_seals(code,face,elastomer,label,standard)
select f.code||'-'||upper(e.material),f.face,e.material,f.label||' · '||e.material,
       f.code='CAR-CER' and e.material='Viton'
from (values ('CAR-CER','Car/Cer','Carbon / Ceramic'),('SIC-SIC','SiC/SiC','SiC / SiC'),
             ('TC-TC','TC/TC','TC / TC')) f(code,face,label)
cross join (values ('Viton'),('EPDM'),('NBR')) e(material);

create table public.ks_bhi_prices (
  company_id text not null default public.keysuite_current_company_id(),
  sku_id text not null references public.ks_bhi_skus(id),
  currency text not null check (currency in ('MYR','USD','RMB')),
  price numeric(14,2) check (price>0 and price<'Infinity'::numeric),
  rarity text not null default 'many' check (rarity in ('many','common','rare','fixed')),
  primary key(company_id,sku_id,currency),
  check (rarity<>'fixed' or currency='MYR')
);

create table public.ks_bhi_rates (
  company_id text not null default public.keysuite_current_company_id(),
  currency text not null check (currency in ('USD','RMB')),
  multiplier numeric(12,6) not null check (multiplier>0 and multiplier<'Infinity'::numeric),
  primary key(company_id,currency)
);

create table public.ks_bhi_seal_adjustments (
  company_id text not null default public.keysuite_current_company_id(),
  seal_code text not null references public.ks_bhi_seals(code),
  amount numeric(14,2) not null check (amount>=0 and amount<'Infinity'::numeric),
  primary key(company_id,seal_code)
);

-- Validate by the same tenant and explicit master-brand series/wildcard scope as Product.
create function keystock.bhi_in_scope() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.keysuite_has_access() is true and exists (
    select 1
    from public.ks_user_selection_scope_v41706 s
    join public.ks_oem_brands b on b.company_id::text=s.company_id::text
    where s.company_id::text=public.keysuite_current_company_id()::text
      and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
      and coalesce(b.active,true) and lower(trim(b.brand_name))='b.g.reich'
      and (s.selection_scope->'keys') ?| array[b.id::text||'|BHI',b.id::text||'|*']
  )
$$;
revoke all on function keystock.bhi_in_scope() from public,anon,authenticated;
grant execute on function keystock.bhi_in_scope() to authenticated;

do $$
declare relation text;
begin
  foreach relation in array array['ks_bhi_models','ks_bhi_skus','ks_bhi_seals'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select on public.%I to authenticated',relation);
    execute format('create policy bhi_catalogue_read on public.%I for select to authenticated
      using ((select keystock.bhi_in_scope()) and (
        (select public.keysuite_permission_level_textid_v40401(''use_product'')) in (''full'',''view'')
        or (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
        or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
  end loop;
  foreach relation in array array['ks_bhi_prices','ks_bhi_rates','ks_bhi_seal_adjustments'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select,insert,update on public.%I to authenticated',relation);
    execute format('create policy bhi_price_read on public.%I for select to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bhi_in_scope()) and (
          (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
          or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
    execute format('create policy bhi_price_insert on public.%I for insert to authenticated
      with check (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bhi_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')',relation);
    execute format('create policy bhi_price_update on public.%I for update to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bhi_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')
      with check (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bhi_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')',relation);
  end loop;
end $$;

alter function keystock.catalog() rename to catalogue_before_v50215_bhi;
create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
  select * from keystock.catalogue_before_v50215_bhi()
  union all
  select 'BHI:'||sku.id,'BHI',sku.model,'B.G.Reich',variants.choices
  from public.ks_bhi_skus sku
  cross join (
    select jsonb_agg(jsonb_build_object('code',code,'label',label) order by standard desc,code) as choices
    from public.ks_bhi_seals
  ) variants
$$;
revoke all on function keystock.catalog() from public,anon,authenticated;

-- Enforce exact BHI variants in the common table, including legacy opening stock.
create function keystock.bhi_configuration_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if upper(trim(split_part(new.item_key,':',1)))='BHI' and (
    not exists(select 1 from public.ks_bhi_skus sku where new.item_key='BHI:'||sku.id)
    or not exists(select 1 from public.ks_bhi_seals seal where seal.code=new.variant)
  ) then raise exception 'Select the exact BHI seal and elastomer configuration' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function keystock.bhi_configuration_guard() from public,anon,authenticated;
create trigger bhi_configuration_guard before insert or update on keystock.configurations
for each row execute function keystock.bhi_configuration_guard();

-- The existing receipt router only recognizes its enumerated families.
-- Add BHI at that entry point while enforcing the variant for every writer.
alter function keystock.receipt_configuration_v102(text,text,jsonb,text) rename to receipt_configuration_before_v50215_bhi;
create function keystock.receipt_configuration_v102(c text,k text,sels jsonb,requested_variant text) returns uuid
language plpgsql volatile set search_path='' as $$
declare src record; config uuid;
begin
  if split_part(k,':',1)<>'BHI' then
    return keystock.receipt_configuration_before_v50215_bhi(c,k,sels,requested_variant);
  end if;
  select * into src from keystock.catalog() where key=k;
  if not found then raise exception 'Select an exact BHI catalogue SKU' using errcode='23514'; end if;
  insert into keystock.items(company_id,key,family,model,brand)
    values(c,k,src.family,src.model,src.brand) on conflict do nothing;
  perform keystock.validate_selections(c,k,sels);
  insert into keystock.configurations(company_id,item_key,selections,variant)
    values(c,k,sels,requested_variant) on conflict do nothing;
  select id into strict config from keystock.configurations
    where company_id=c and item_key=k and selections=sels and variant=requested_variant;
  return config;
end $$;
revoke all on function keystock.receipt_configuration_v102(text,text,jsonb,text) from public,anon,authenticated;

-- BHI-only accounts must be able to resolve this master brand. Existing series policy is unchanged.
create policy bhi_master_brand_read on public.ks_oem_brands for select to authenticated
using (company_id::text=(select public.keysuite_current_company_id())::text
  and coalesce(active,true) and lower(trim(brand_name))='b.g.reich'
  and (select keystock.bhi_in_scope()));

do $$
begin
  if (select count(*) from public.ks_bhi_models)<>41
    or (select count(*) from public.ks_bhi_skus where phase='1Ph')<>35
    or (select count(*) from public.ks_bhi_skus where phase='3Ph')<>41
    or (select count(*) from public.ks_bhi_seals)<>9
    or (select count(*) from public.ks_bhi_seals where standard)<>1 then
    raise exception 'BHI catalogue does not match the approved configuration counts';
  end if;
end $$;

notify pgrst,'reload schema';
commit;
