begin;

create table public.ks_bsi_models (
  id text primary key check (id ~ '^[0-9]+-[0-9]+([A-Z]|-[0-9]+)?$'),
  series integer not null,
  kw numeric not null check (kw > 0),
  hp numeric not null check (hp > 0),
  inlet text not null,
  outlet text not null,
  source_row integer not null unique
);

-- Desktop source BSI!B4:I56. Keep the first Model column, including its suffix.
insert into public.ks_bsi_models(id,series,kw,hp,inlet,outlet,source_row) values
  ('1-2', 1, 0.25, 0.34, 'G1', 'G1', 4),
  ('1-3', 1, 0.25, 0.34, 'G1', 'G1', 5),
  ('1-4', 1, 0.37, 0.5, 'G1', 'G1', 6),
  ('1-5', 1, 0.37, 0.5, 'G1', 'G1', 7),
  ('2-2', 2, 0.25, 0.34, 'G1', 'G1', 8),
  ('2-3', 2, 0.37, 0.5, 'G1', 'G1', 9),
  ('2-4', 2, 0.55, 0.75, 'G1', 'G1', 10),
  ('2-5', 2, 0.55, 0.75, 'G1', 'G1', 11),
  ('3-2', 3, 0.25, 0.34, 'G1', 'G1', 12),
  ('3-3', 3, 0.37, 0.5, 'G1', 'G1', 13),
  ('3-4', 3, 0.55, 0.75, 'G1', 'G1', 14),
  ('3-5', 3, 0.55, 0.75, 'G1', 'G1', 15),
  ('4-2', 4, 0.37, 0.5, 'G1', 'G1', 16),
  ('4-3', 4, 0.55, 0.75, 'G1', 'G1', 17),
  ('4-4', 4, 0.75, 1, 'G1', 'G1', 18),
  ('4-5', 4, 0.75, 1, 'G1', 'G1', 19),
  ('4-6', 4, 1.1, 1.5, 'G1', 'G1', 20),
  ('5-2', 5, 0.37, 0.5, 'G1', 'G1', 21),
  ('5-3', 5, 0.55, 0.75, 'G1', 'G1', 22),
  ('5-4', 5, 0.75, 1, 'G1', 'G1', 23),
  ('5-5', 5, 0.75, 1, 'G1', 'G1', 24),
  ('5-6', 5, 1.1, 1.5, 'G1', 'G1', 25),
  ('7-3', 7, 1.3, 1.75, 'G1¼', 'G1', 26),
  ('7-4', 7, 1.85, 2.5, 'G1¼', 'G1', 27),
  ('7-5', 7, 2.2, 3, 'G1¼', 'G1', 28),
  ('8-20-1', 8, 0.75, 1, 'G1½', 'G1½', 29),
  ('8-20', 8, 1, 1.34, 'G1½', 'G1½', 30),
  ('8-30-1', 8, 1.5, 2, 'G1½', 'G1½', 31),
  ('8-30', 8, 1.85, 2.5, 'G1½', 'G1½', 32),
  ('8-40-1', 8, 2.2, 3, 'G1½', 'G1½', 33),
  ('8-40', 8, 2.2, 3, 'G1½', 'G1½', 34),
  ('8-2B', 8, 0.75, 1, 'G1½', 'G1½', 35),
  ('8-3B', 8, 1.1, 1.5, 'G1½', 'G1½', 36),
  ('8-4B', 8, 1.5, 2, 'G1½', 'G1½', 37),
  ('8-5B', 8, 2.2, 3, 'G1½', 'G1½', 38),
  ('10-2', 10, 1.2, 1.61, 'G1½', 'G1½', 39),
  ('10-3', 10, 2.2, 3, 'G1½', 'G1½', 40),
  ('10-4', 10, 3, 4, 'G1½', 'G1½', 41),
  ('10-5', 10, 3, 4, 'G1½', 'G1½', 42),
  ('12-20-1', 12, 1.5, 2, 'G1½', 'G1½', 43),
  ('12-20', 12, 1.85, 2.5, 'G1½', 'G1½', 44),
  ('12-30-1', 12, 2.2, 3, 'G1½', 'G1½', 45),
  ('12-30', 12, 3, 4, 'G1½', 'G1½', 46),
  ('12-2B', 12, 1.1, 1.5, 'G1½', 'G1½', 47),
  ('12-3B', 12, 1.85, 2.5, 'G1½', 'G1½', 48),
  ('12-4B', 12, 2.2, 3, 'G1½', 'G1½', 49),
  ('12-5B', 12, 3, 4, 'G1½', 'G1½', 50),
  ('16-2', 16, 1.5, 2, 'G2', 'G2', 51),
  ('16-3', 16, 2.2, 3, 'G2', 'G2', 52),
  ('16-4', 16, 3, 4, 'G2', 'G2', 53),
  ('20-2', 20, 1.85, 2.5, 'G2', 'G2', 54),
  ('20-3', 20, 3, 4, 'G2', 'G2', 55),
  ('20-4', 20, 4, 5.5, 'G2', 'G2', 56);

create table public.ks_bsi_skus (
  id text primary key,
  model_id text not null references public.ks_bsi_models(id),
  material text not null check (material in ('SS304','SS316')),
  phase text not null check (phase in ('1Ph','3Ph')),
  model text not null unique,
  unique(model_id,material,phase)
);

-- Both materials offer 3Ph. Both offer 1Ph only through 3HP inclusive.
insert into public.ks_bsi_skus(id,model_id,material,phase,model)
select lower(prefix||'-'||m.id||suffix),m.id,material,phase,prefix||' '||m.id||suffix
from public.ks_bsi_models m
cross join (values ('SS304','BSI'),('SS316','BSIN')) a(material,prefix)
cross join (values ('1Ph',''),('3Ph','T')) b(phase,suffix)
where b.phase='3Ph' or m.hp<=3;

create table public.ks_bsi_seals (
  code text primary key,
  face text not null,
  elastomer text not null,
  label text not null,
  standard boolean not null default false
);
insert into public.ks_bsi_seals values
 ('CAR-CER-VITON','Car/Cer','Viton','Carbon / Ceramic · Viton',true),
 ('SIC-SIC-VITON','SiC/SiC','Viton','SiC / SiC · Viton',false),
 ('TC-TC-VITON','TC/TC','Viton','TC / TC · Viton',false),
 ('CAR-SIC-EPDM','Car/SiC','EPDM','Carbon / SiC · EPDM',false),
 ('SIC-SIC-NBR','SiC/SiC','NBR','SiC / SiC · NBR',false);

create table public.ks_bsi_prices (
  company_id text not null default public.keysuite_current_company_id(),
  sku_id text not null references public.ks_bsi_skus(id),
  currency text not null check (currency in ('MYR','USD','RMB')),
  price numeric(14,2) check (price>0 and price<'Infinity'::numeric),
  rarity text not null default 'many' check (rarity in ('many','common','rare','fixed')),
  primary key(company_id,sku_id,currency),
  check (rarity<>'fixed' or currency='MYR')
);

create table public.ks_bsi_rates (
  company_id text not null default public.keysuite_current_company_id(),
  currency text not null check (currency in ('USD','RMB')),
  multiplier numeric(12,6) not null check (multiplier>0 and multiplier<'Infinity'::numeric),
  primary key(company_id,currency)
);

create table public.ks_bsi_seal_adjustments (
  company_id text not null default public.keysuite_current_company_id(),
  seal_code text not null references public.ks_bsi_seals(code),
  amount numeric(14,2) not null check (amount>=0 and amount<'Infinity'::numeric),
  primary key(company_id,seal_code)
);

-- Validate by the same tenant and explicit master-brand series/wildcard scope as Product.
create function keystock.bsi_in_scope() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.keysuite_has_access() is true and exists (
    select 1
    from public.ks_user_selection_scope_v41706 s
    join public.ks_oem_brands b on b.company_id::text=s.company_id::text
    where s.company_id::text=public.keysuite_current_company_id()::text
      and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
      and coalesce(b.active,true) and lower(trim(b.brand_name))='b.g.reich'
      and (s.selection_scope->'keys') ?| array[b.id::text||'|BSI',b.id::text||'|*']
  )
$$;
revoke all on function keystock.bsi_in_scope() from public,anon,authenticated;
grant execute on function keystock.bsi_in_scope() to authenticated;

do $$
declare relation text;
begin
  foreach relation in array array['ks_bsi_models','ks_bsi_skus','ks_bsi_seals'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select on public.%I to authenticated',relation);
    execute format('create policy bsi_catalogue_read on public.%I for select to authenticated
      using ((select keystock.bsi_in_scope()) and (
        (select public.keysuite_permission_level_textid_v40401(''use_product'')) in (''full'',''view'')
        or (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
        or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
  end loop;
  foreach relation in array array['ks_bsi_prices','ks_bsi_rates','ks_bsi_seal_adjustments'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select,insert,update on public.%I to authenticated',relation);
    execute format('create policy bsi_price_read on public.%I for select to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bsi_in_scope()) and (
          (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
          or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
    execute format('create policy bsi_price_insert on public.%I for insert to authenticated
      with check (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bsi_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')',relation);
    execute format('create policy bsi_price_update on public.%I for update to authenticated
      using (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bsi_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')
      with check (company_id=(select public.keysuite_current_company_id())::text
        and (select keystock.bsi_in_scope()) and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')',relation);
  end loop;
end $$;

alter function keystock.catalog() rename to catalogue_before_v50214;
create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
  select * from keystock.catalogue_before_v50214()
  union all
  select 'BSI:'||sku.id,'BSI',sku.model,'B.G.Reich',variants.choices
  from public.ks_bsi_skus sku
  cross join (
    select jsonb_agg(jsonb_build_object('code',code,'label',label) order by standard desc,code) as choices
    from public.ks_bsi_seals
  ) variants
$$;
revoke all on function keystock.catalog() from public,anon,authenticated;

-- Enforce exact BSI variants in the common table, including legacy opening stock.
create function keystock.bsi_configuration_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if upper(trim(split_part(new.item_key,':',1)))='BSI' and (
    not exists(select 1 from public.ks_bsi_skus sku where new.item_key='BSI:'||sku.id)
    or not exists(select 1 from public.ks_bsi_seals seal where seal.code=new.variant)
  ) then raise exception 'Select the exact BSI seal and elastomer configuration' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function keystock.bsi_configuration_guard() from public,anon,authenticated;
create trigger bsi_configuration_guard before insert or update on keystock.configurations
for each row execute function keystock.bsi_configuration_guard();

-- The existing receipt router only recognizes its enumerated families.
-- Add BSI at that entry point while enforcing the variant for every writer.
alter function keystock.receipt_configuration_v102(text,text,jsonb,text) rename to receipt_configuration_before_v50214;
create function keystock.receipt_configuration_v102(c text,k text,sels jsonb,requested_variant text) returns uuid
language plpgsql volatile set search_path='' as $$
declare src record; config uuid;
begin
  if split_part(k,':',1)<>'BSI' then
    return keystock.receipt_configuration_before_v50214(c,k,sels,requested_variant);
  end if;
  select * into src from keystock.catalog() where key=k;
  if not found then raise exception 'Select an exact BSI catalogue SKU' using errcode='23514'; end if;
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

-- BSI-only accounts must be able to resolve this master brand. Existing series policy is unchanged.
create policy bsi_master_brand_read on public.ks_oem_brands for select to authenticated
using (company_id::text=(select public.keysuite_current_company_id())::text
  and coalesce(active,true) and lower(trim(brand_name))='b.g.reich'
  and (select keystock.bsi_in_scope()));

create table keystock.bsi_function_baseline (
  signature text primary key,
  original_ddl text not null,
  installed_ddl text not null,
  installed_acl aclitem[],
  installed_owner oid not null
);
alter table keystock.bsi_function_baseline enable row level security;
revoke all on keystock.bsi_function_baseline from public,anon,authenticated;

-- Extend the live scope resolver only for the B.G.Reich BSI key. Fixed/explicit
-- customers still require BSI in price_keys. Use the established profile projection
-- for Live customers without writing their existing preference rows.
do $$
declare target record; f oid; original text; updated text;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BGJ',$old$, $new$'BGJ','BSI',$new$),
    ('keysuite_staff.account_price_keys(text,uuid)', $old$'BGJ','BSV'$old$, $new$'BGJ','BSI','BSV'$new$),
    ('keystock.quotation_costs_v50088()',
      $old$and keystock.allowed_family(i.family)$old$,
      $new$and keystock.allowed_family(i.family) and (i.family<>'BSI' or keystock.bsi_in_scope())$new$),
    ('public.keysuite_save_quotation_v409(text,jsonb)',
      $old$updated_at=now();$old$,
      $new$updated_at=now()
    returning quote_data into v_clean;$new$),
    ('keysuite_staff.customer_price_access(text,text)',
      $old$coalesce(pref.selection->'price_keys' ? p_key,false)$old$,
      $new$case when right(p_key,4)='|BSI' and c.staff_pricing_mode='live' and c.staff_pricing_profile_id is not null then
        exists(select 1 from keysuite_staff.profiles p
          where p.company_id=c.company_id and p.id=c.staff_pricing_profile_id
            and keysuite_staff.account_price_keys(c.company_id,p.user_id) ? p_key)
        else coalesce(pref.selection->'price_keys' ? p_key,false) end$new$)
    ) patch(signature,anchor,replacement)
  loop
    f:=to_regprocedure(target.signature);
    original:=pg_get_functiondef(f);
    if original is null or length(original)-length(replace(original,target.anchor,''))<>length(target.anchor)
      or position(target.replacement in original)>0
    then raise exception 'Unexpected installed function: %', target.signature; end if;
    updated:=replace(original,target.anchor,target.replacement);
    execute updated;
    insert into keystock.bsi_function_baseline
    select target.signature,original,pg_get_functiondef(oid),proacl,proowner from pg_proc where oid=f;
  end loop;
  insert into keystock.bsi_function_baseline
  select 'keystock.catalog()',pg_get_functiondef('keystock.catalogue_before_v50214()'::regprocedure),
    pg_get_functiondef(oid),proacl,proowner from pg_proc where oid='keystock.catalog()'::regprocedure;
  insert into keystock.bsi_function_baseline
  select 'keystock.catalogue_before_v50214()',pg_get_functiondef(oid),
    pg_get_functiondef(oid),proacl,proowner from pg_proc where oid='keystock.catalogue_before_v50214()'::regprocedure;
  insert into keystock.bsi_function_baseline
  select 'keystock.receipt_configuration_v102(text,text,jsonb,text)',
    pg_get_functiondef('keystock.receipt_configuration_before_v50214(text,text,jsonb,text)'::regprocedure),
    pg_get_functiondef(oid),proacl,proowner from pg_proc
    where oid='keystock.receipt_configuration_v102(text,text,jsonb,text)'::regprocedure;
  insert into keystock.bsi_function_baseline
  select 'keystock.receipt_configuration_before_v50214(text,text,jsonb,text)',pg_get_functiondef(oid),
    pg_get_functiondef(oid),proacl,proowner from pg_proc
    where oid='keystock.receipt_configuration_before_v50214(text,text,jsonb,text)'::regprocedure;
end $$;

create table keystock.bsi_quote_cost_evidence (
  id uuid primary key default gen_random_uuid(),
  company_id text not null,
  quote_id text not null,
  quote_no text not null,
  customer_id text not null,
  sku_id text not null references public.ks_bsi_skus(id),
  variant text not null references public.ks_bsi_seals(code),
  source jsonb not null,
  source_digest text generated always as (md5(source::text)) stored,
  unique(company_id,quote_id,quote_no,customer_id,sku_id,variant,source_digest)
);
alter table keystock.bsi_quote_cost_evidence enable row level security;
revoke all on keystock.bsi_quote_cost_evidence from public,anon,authenticated;

create function keystock.bsi_source(item jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(item->'pricingSource')='object' then item->'pricingSource'
    when jsonb_typeof(item->'pricing_source')='object' then item->'pricing_source'
    when jsonb_typeof(item->'source')='object' then item->'source' else '{}'::jsonb end
$$;

create function keystock.bsi_quote_item(item jsonb) returns boolean
language sql immutable set search_path='' as $$
  select upper(coalesce(item->>'productFamily',item->>'product_family',''))='BSI'
    or upper(coalesce(keystock.bsi_source(item)->>'product_family',''))='BSI'
    or coalesce(keystock.bsi_source(item)->>'product_id','')~*'^bsin?-'
    or coalesce(item->>'model','')~*'(^|[[:space:]])BSIN?[[:space:]]*[-:]?[[:space:]]*[0-9]+-[0-9]'
    or coalesce(item->>'description','')~*'Pump Model:[[:space:]]*BSIN?[[:space:]]*[-:]?[[:space:]]*[0-9]+-[0-9]'
$$;

-- Also detect BSI in nested legacy payloads and in string-encoded pricing sources.
create function keystock.bsi_mentions(item jsonb) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(item::text,'')~*'(^|[^[:alnum:]])BSIN?[[:space:]]*[-:]?[[:space:]]*[0-9]+-[0-9]'
    or replace(coalesce(item::text,''),chr(92),'')~*'"(product_family|productFamily|family)"[[:space:]]*:[[:space:]]*"BSI"'
    or coalesce(item::text,'')~*'(^|[^[:alnum:]])BSI:bsi'
$$;

-- Distinguish a commercial BSI identity from a free-text reference in an
-- unrelated item or quotation note.
create function keystock.bsi_nested_item(item jsonb) returns boolean
language sql immutable set search_path='' as $$
  select replace(coalesce(item::text,''),chr(92),'')
    ~* '"(product_family|productFamily|family)"[[:space:]]*:[[:space:]]*"BSI"'
    or replace(coalesce(item::text,''),chr(92),'')
    ~* '"(product_id|stockProductId)"[[:space:]]*:[[:space:]]*"bsin?-[0-9]'
$$;

create function keystock.bsi_document_has_item(doc jsonb) returns boolean
language sql immutable set search_path='' as $$
  select exists(select 1 from jsonb_array_elements(
    case when jsonb_typeof(doc->'items')='array' then doc->'items' else '[]'::jsonb end) i
    where keystock.bsi_quote_item(i) or keystock.bsi_nested_item(i))
$$;

create function keystock.bsi_can_quote(tenant text,customer text,brand text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null
    and tenant=public.keysuite_current_company_id()
    and nullif(customer,'') is not null
    and (select keystock.bsi_in_scope())
    and (select public.keysuite_can_view_costing_breakdown_v50031())
    and (select public.keysuite_permission_level_textid_v40401('create_quotations'))='full'
    and exists(select 1 from public.ks_oem_brands b where b.company_id::text=tenant
      and b.id::text=brand and coalesce(b.active,true) and lower(trim(b.brand_name))='b.g.reich')
    and keysuite_staff.customer_price_access(customer,brand||'|BSI')
$$;

create function keystock.bsi_can_stock_cost(tenant text) returns boolean
language sql stable set search_path='' as $$
  select (keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock')='true'
    and (keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock_cost')='true'
$$;

create function keystock.bsi_cost_has_stock(source jsonb) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(source->>'source_currency'='STOCK',false)
   or (source ? 'stock_check' and jsonb_typeof(source->'stock_check')='object')
   or jsonb_path_exists(source,'$.** ? (@ == "STOCK")')
$$;

-- Keep only the public commercial fields of a BSI item in all quotation payloads.
-- Nested BSI in an Assembly payload is outside this product's commercial workflows.
create function keystock.bsi_public_item(item jsonb) returns jsonb
language sql immutable set search_path='' as $$
 with source as (select keystock.bsi_source(item) s)
 select coalesce((select jsonb_object_agg(key,value) from jsonb_each(item)
   where key in ('quoteItemId','model','description','quantity','qty','unitPrice','unit','brand','brandId',
     'printAsSet','displayHeader','itemHeader','modelManuallyEdited','descriptionManuallyEdited','internalRemark','deliverySettings')
     and jsonb_typeof(value) in ('string','number','boolean','null')),'{}'::jsonb)
   || case when jsonb_typeof(item->'deliverySettings')='object' then
        jsonb_build_object('deliverySettings',coalesce(
          (select jsonb_object_agg(key,value) from jsonb_each(item->'deliverySettings')
           where key in ('show','option','manual','month','year','custom','partialQuantity','partialManual',
             'balance','balanceMonth','balanceYear','balanceCustom','fabrication','duration','durationUnit')
             and jsonb_typeof(value) in ('string','number','boolean','null')),'{}'::jsonb))
      else '{}'::jsonb end
   || jsonb_build_object('productFamily','BSI','pricingSource',
      coalesce((select jsonb_object_agg(key,value) from jsonb_each(s) where key in
       ('product_id','variant','pump_material','motor_phase','seal_faces','seal_elastomer','v391_brand_id',
        'bsi_audit_ref','manual_override','quotation_manual_unit_price')
       and jsonb_typeof(value) in ('string','number','boolean','null')),'{}'::jsonb)
        || jsonb_build_object('product_family','BSI','v41413_price_group_code','BSI'))
 from source
$$;

create function keystock.bsi_commercial_lines(doc jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(
   (keystock.bsi_public_item(x.item)-'quoteItemId'-'quantity'-'qty'-'modelManuallyEdited'-'descriptionManuallyEdited'-'internalRemark')
   || jsonb_build_object('qty',coalesce(x.item->'qty',x.item->'quantity'))
   order by x.n),'[]'::jsonb)
 from jsonb_array_elements(coalesce(doc->'items','[]'::jsonb)) with ordinality x(item,n)
 where keystock.bsi_quote_item(x.item)
$$;

-- Resolve only a reference present in a quotation the signed-in caller may read.
create function keystock.bsi_visible_evidence(ref uuid) returns keystock.bsi_quote_cost_evidence
language plpgsql stable security definer set search_path='' as $$
declare r keystock.bsi_quote_cost_evidence; document jsonb;
begin
  select * into strict r from keystock.bsi_quote_cost_evidence
    where id=ref and company_id=public.keysuite_current_company_id();
  document:=public.keysuite_history_document_v50087(r.company_id,r.quote_id,r.quote_no)->'row_data';
  if not exists(select 1 from jsonb_array_elements(coalesce(document->'items','[]')) x
    where keystock.bsi_quote_item(x) and keystock.bsi_source(x)->>'bsi_audit_ref'=ref::text)
    then raise exception 'BSI quotation audit reference is unavailable' using errcode='42501'; end if;
  return r;
exception when no_data_found then
  raise exception 'BSI quotation audit reference is unavailable' using errcode='42501';
end $$;

create function public.keysuite_bsi_quote_cost_v50214(p_reference uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r keystock.bsi_quote_cost_evidence;
begin
  if auth.uid() is null or keystock.bsi_in_scope() is not true or public.keysuite_can_view_costing_breakdown_v50031() is not true
    then raise exception 'BSI Costing permission required' using errcode='42501'; end if;
  r:=keystock.bsi_visible_evidence(p_reference);
  if keysuite_staff.customer_price_access(r.customer_id,(r.source->>'v391_brand_id')||'|BSI') is not true
    or (keystock.bsi_cost_has_stock(r.source) and keystock.bsi_can_stock_cost(r.company_id) is not true)
    then raise exception 'BSI Costing permission required' using errcode='42501'; end if;
  return r.source;
end $$;
revoke all on function public.keysuite_bsi_quote_cost_v50214(uuid) from public,anon,authenticated,service_role;
grant execute on function public.keysuite_bsi_quote_cost_v50214(uuid) to authenticated;

create function keystock.bsi_quote_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  previous jsonb:='{}'; doc jsonb:=new.quote_data; old_lines jsonb; new_lines jsonb;
  item jsonb; item_source jsonb; safe jsonb; output jsonb:='[]'; prior keystock.bsi_quote_cost_evidence;
  actor_customer text; target_quote text; ref uuid; is_archive boolean; previous_creator text;
  subtotal numeric; sst numeric; discount numeric;
begin
  is_archive:=tg_table_name='ks_quotation_archive_v409';
  if is_archive then
    target_quote:=new.logical_id;
    if tg_op='INSERT' then
      select q.quote_data,q.created_by_email into previous,previous_creator from public.ks_quotation_archive_v409 q
        where q.company_id=new.company_id and q.logical_id=target_quote
          and keystock.bsi_document_has_item(q.quote_data) for update;
      previous:=coalesce(previous,'{}'::jsonb);
    else
      previous:=old.quote_data;
      previous_creator:=old.created_by_email;
    end if;
  else
    target_quote:=new.id;
    if tg_op='UPDATE' then previous:=old.quote_data; end if;
  end if;
  if not keystock.bsi_document_has_item(doc) and not keystock.bsi_document_has_item(previous) then return new; end if;
  if not is_archive then
    -- The legacy store may mirror a canonical archive row. It may never write
    -- new BSI commercial data or raw costing information by itself.
    if not exists(select 1 from public.ks_quotation_archive_v409 q where q.company_id=new.company_id
      and q.logical_id=target_quote and q.quotation_no=new.quotation_no
      and q.quote_data->'items'=doc->'items'
      and q.quote_data->'adjustments' is not distinct from doc->'adjustments'
      and q.quote_data->>'customerId' is not distinct from doc->>'customerId'
      and nullif(trim(doc->>'customerId'),'') is not distinct from new.customer_id
      and q.quote_data->>'pricingCustomerId' is not distinct from doc->>'pricingCustomerId')
      then raise exception 'Save BSI through the canonical quotation writer' using errcode='42501'; end if;
    return new;
  end if;
  old_lines:=keystock.bsi_commercial_lines(previous);
  new_lines:=keystock.bsi_commercial_lines(doc);
  if old_lines<>'[]' or new_lines<>'[]' then
    if public.keysuite_permission_level_textid_v40401('create_quotations') is distinct from 'full'
      then raise exception 'BSI quotations require Quotation authority' using errcode='42501'; end if;
    if previous_creator is not null and lower(trim(previous_creator))<>lower(trim(coalesce(auth.jwt()->>'email','')))
      and coalesce(public.keysuite_permission_level('view_quotations'),'none') not in ('full','all')
      then raise exception 'You may update only your own quotations' using errcode='42501'; end if;
  end if;
  actor_customer:=nullif(doc->>'customerId','');
  if new_lines<>'[]' and (actor_customer is null
    or coalesce(nullif(doc->>'pricingCustomerId',''),actor_customer)<>actor_customer)
    then raise exception 'BSI quotation customer does not match the pricing customer' using errcode='42501'; end if;
  if (old_lines<>'[]' or new_lines<>'[]') and (
       old_lines is distinct from new_lines
       or previous->'adjustments' is distinct from doc->'adjustments'
       or previous->>'pricingCustomerId' is distinct from doc->>'pricingCustomerId'
       or previous->>'customerId' is distinct from doc->>'customerId'
       or (tg_op='UPDATE' and
         (new.company_id is distinct from old.company_id or new.logical_id is distinct from old.logical_id
           or new.quotation_no is distinct from old.quotation_no))
     ) then
    for safe in select value from jsonb_array_elements(old_lines||new_lines) loop
      item_source:=keystock.bsi_source(safe);
      if keystock.bsi_can_quote(new.company_id,actor_customer,item_source->>'v391_brand_id') is not true
        then raise exception 'BSI quotations require Costing, Quotation and customer pricing authority' using errcode='42501'; end if;
    end loop;
  end if;
  -- A mixed quote may change through an unrelated line. Check that a caller
  -- without Costing cannot overwrite its total independently of those lines.
  if new_lines<>'[]' and previous->'total' is distinct from doc->'total'
    and public.keysuite_can_view_costing_breakdown_v50031() is not true then
    select round(coalesce(sum(coalesce((x->>'qty')::numeric,(x->>'quantity')::numeric,0)
      * coalesce((x->>'unitPrice')::numeric,0)),0),2) into subtotal
    from jsonb_array_elements(doc->'items') x;
    sst:=round(subtotal*coalesce((doc#>>'{adjustments,sstPercent}')::numeric,0)/100,2);
    discount:=coalesce((doc#>>'{adjustments,discountValue}')::numeric,0);
    if doc#>>'{adjustments,discountMode}' is distinct from 'RM' then discount:=subtotal*discount/100; end if;
    if (doc->>'total')::numeric is distinct from subtotal+sst-round(discount,2)
      then raise exception 'Quotation total does not match the commercial lines' using errcode='23514'; end if;
  end if;

  for item in select value from jsonb_array_elements(coalesce(doc->'items','[]'::jsonb)) loop
    if not keystock.bsi_quote_item(item) then
      if keystock.bsi_nested_item(item) then raise exception 'Use the standalone BSI quotation item' using errcode='23514'; end if;
      output:=output||jsonb_build_array(item);
      continue;
    end if;
    item_source:=keystock.bsi_source(item);
    safe:=keystock.bsi_public_item(item);
    -- Reject alternate encodings or nested snapshot containers instead of silently losing evidence.
    if item_source='{}' or item_source ? 'assembly_items' then
      raise exception 'A BSI catalogue SKU and standalone pricing selection are required' using errcode='23514';
    end if;
    if not exists(select 1 from public.ks_bsi_skus p where p.id=item_source->>'product_id'
      and p.material=item_source->>'pump_material' and p.phase=item_source->>'motor_phase')
      or not exists(select 1 from public.ks_bsi_seals s where s.code=item_source->>'variant')
      then raise exception 'Invalid BSI quotation configuration' using errcode='23514'; end if;

    if item_source is distinct from safe->'pricingSource' then
      if keystock.bsi_can_quote(new.company_id,actor_customer,item_source->>'v391_brand_id') is not true
        or (keystock.bsi_cost_has_stock(item_source) and keystock.bsi_can_stock_cost(new.company_id) is not true)
        then raise exception 'BSI costing evidence requires the applicable permissions' using errcode='42501'; end if;
      insert into keystock.bsi_quote_cost_evidence(company_id,quote_id,quote_no,customer_id,sku_id,variant,source)
      values(new.company_id,target_quote,new.quotation_no,actor_customer,item_source->>'product_id',item_source->>'variant',item_source-'bsi_audit_ref')
      on conflict do nothing returning id into ref;
      if ref is null then
        select id into strict ref from keystock.bsi_quote_cost_evidence e where
          e.company_id=new.company_id and e.quote_id=target_quote and e.quote_no=new.quotation_no
          and e.customer_id=actor_customer and e.sku_id=item_source->>'product_id' and e.variant=item_source->>'variant'
          and e.source=item_source-'bsi_audit_ref';
      end if;
      safe:=jsonb_set(safe,'{pricingSource,bsi_audit_ref}',to_jsonb(ref));
    elsif item_source ? 'bsi_audit_ref' then
      ref:=(item_source->>'bsi_audit_ref')::uuid;
      if not exists(select 1 from keystock.bsi_quote_cost_evidence e where
        e.id=ref and e.company_id=new.company_id and e.quote_id=target_quote
        and e.quote_no=new.quotation_no and e.customer_id=actor_customer
        and e.sku_id=item_source->>'product_id' and e.variant=item_source->>'variant') then
        if keystock.bsi_can_quote(new.company_id,actor_customer,item_source->>'v391_brand_id') is not true
          then raise exception 'BSI costing reference cannot be carried to this quotation' using errcode='42501'; end if;
        prior:=keystock.bsi_visible_evidence(ref);
        if prior.customer_id<>actor_customer or prior.sku_id<>item_source->>'product_id'
          or prior.variant<>item_source->>'variant'
          or (keystock.bsi_cost_has_stock(prior.source) and keystock.bsi_can_stock_cost(new.company_id) is not true)
          then raise exception 'Reprice the BSI item for this quotation' using errcode='42501'; end if;
        insert into keystock.bsi_quote_cost_evidence(company_id,quote_id,quote_no,customer_id,sku_id,variant,source)
        values(new.company_id,target_quote,new.quotation_no,actor_customer,prior.sku_id,prior.variant,prior.source)
        on conflict do nothing returning id into ref;
        if ref is null then
          select id into strict ref from keystock.bsi_quote_cost_evidence e where
            e.company_id=new.company_id and e.quote_id=target_quote and e.quote_no=new.quotation_no
            and e.customer_id=actor_customer and e.sku_id=prior.sku_id and e.variant=prior.variant and e.source=prior.source;
        end if;
        safe:=jsonb_set(safe,'{pricingSource,bsi_audit_ref}',to_jsonb(ref));
      end if;
    elsif not coalesce(item_source->>'manual_override'='true',false) then
      raise exception 'Reprice the BSI item before saving' using errcode='23514';
    end if;
    output:=output||jsonb_build_array(safe);
  end loop;
  new.quote_data:=jsonb_set(doc,'{items}',output,true);
  return new;
end $$;

revoke all on function keystock.bsi_source(jsonb),keystock.bsi_quote_item(jsonb),keystock.bsi_mentions(jsonb),
  keystock.bsi_can_quote(text,text,text),keystock.bsi_can_stock_cost(text),keystock.bsi_cost_has_stock(jsonb),
  keystock.bsi_public_item(jsonb),keystock.bsi_commercial_lines(jsonb),keystock.bsi_visible_evidence(uuid),
  keystock.bsi_nested_item(jsonb),keystock.bsi_document_has_item(jsonb),
  keystock.bsi_quote_guard() from public,anon,authenticated;

-- Fail closed if an environment already used the superseded draft.
do $$ begin
  if exists(select 1 from public.ks_quotations where keystock.bsi_mentions(quote_data))
    or exists(select 1 from public.ks_quotation_archive_v409 where keystock.bsi_mentions(quote_data))
  then raise exception 'Existing BSI quotations require a reviewed evidence migration first'; end if;
end $$;
create trigger bsi_quote_guard before insert or update of quote_data,customer_id,company_id,id,quotation_no
on public.ks_quotations for each row execute function keystock.bsi_quote_guard();
create trigger bsi_quote_archive_guard before insert or update of quote_data,company_id,logical_id,quotation_no
on public.ks_quotation_archive_v409 for each row execute function keystock.bsi_quote_guard();

notify pgrst,'reload schema';
commit;
