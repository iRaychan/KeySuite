begin;
set local lock_timeout = '5s';
set local check_function_bodies = on;

-- Stop on drift before changing any definitions, constraints or catalogue rows.
do $guard$
declare mismatches text;
begin
  with expected(signature,fingerprint) as (values
  ('keystock.pump_slot_code_v50226(text,integer)','387354723588d246223c8e299ef2663e'),
  ('keystock.pump_model_name_v50226(text,text,integer)','a32b8e9748393fead8f118a7e3b90388'),
  ('keystock.horizontal_pump_in_scope(text)','b953cb2d1656b7093791ac0792da9192'),
  ('keystock.horizontal_pump_family_visible(text)','04bf5ec02c2ac3b084d61ee4833e73a0'),
  ('keystock.catalog()','397be423b117d6290cdfc88094412ee2'),
  ('keystock.horizontal_pump_configuration_guard()','9364ab4d73344d6dbcb4e5a5633f3561'),
  ('keystock.receipt_configuration_v102(text,text,jsonb,text)','8478471e6ab67925b1ee44cbe1a5650f'),
  ('keysuite_staff.account_price_keys(text,uuid)','ddc5bb804415375090fc13e42c5e40f3'),
  ('keysuite_staff.customer_price_access(text,text)','b5f3f9c62dcee741de2173c43cb7f603'),
  ('keystock.category_rule_v50089(text,text,jsonb,text)','85134ab482980e062ad35eb5829e02df'),
  ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','435fe1cd2c58737c33f37cf02890a76d'),
  ('keystock.dp_check_commercial(jsonb,text,text)','ceeb3e175f7fe3986b236be2763fe6a5'),
  ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','42e58148214fd869cd3480fb6848994e'),
  ('keysuite_quick_stock_v50210(text[])','a58b15890a38433b3de9e0a3c118c852'),
  ('keystock.receipt_status_v50226(uuid)','425066fafc9dd1e2f8d31c110bcc9a5c'),
  ('keystock.catalogue_before_v50120()','3e3bf07c5ed003c8fea969ec2071ac88'),
  ('keystock.horizontal_pump_event_guard()','686aac6d35f85023566dcfed71299538'),
  ('keystock.horizontal_pump_valid_variant(text,text)','59c9703693a84ec06521e57e6ba5d7d6'),
  ('keystock.reporting_v50205(text)','2047ed47f9de6bc55499a8156683973b'),
  ('keysuite_receipt_status_v50226(uuid)','6e6cb0cf519d4c801004aec75b1920a9'),
  ('keysuite_staff.oem_price_groups()','d665ae655afd236c81573f40b5b1ef5c'),
  ('keysuite_save_oem_series_mapping_v41503(jsonb)','9fdd3ed725c7613b49ddd352bb289c9a'),
  ('keysuite_save_customer_price_preference_v41710(text,jsonb)','65972ceecdbb247daeedeb6cfa432192')
)
  select string_agg(signature, ', ' order by signature) into mismatches
  from expected where md5(pg_get_functiondef(to_regprocedure(signature))) is distinct from fingerprint;
  if mismatches is not null then raise exception 'V5.02.29 function drift: %', mismatches; end if;
  with expected(relation_name, constraint_name, definition) as (values
  ('ks_horizontal_pump_configurations','pump_slot_v50228','CHECK ((((family = ANY (ARRAY[''BGH''::text, ''BWO''::text, ''BPF''::text, ''JET''::text])) AND (phase = ANY (ARRAY[1, 3]))) OR ((family = ''BSW-G''::text) AND (phase = ANY (ARRAY[11, 1, 3]))) OR ((family = ''BSS''::text) AND (phase = ANY (ARRAY[11, 3]))) OR ((family = ANY (ARRAY[''BGSH''::text, ''BGCH''::text, ''SLJ''::text, ''SLK''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''BKP-A''::text, ''BWD''::text])) AND (phase = 1))))'),
  ('ks_horizontal_pump_models','pump_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''DIVERTRON''::text, ''SLJ''::text, ''SLK''::text, ''DRAINAGE''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text])))'),
  ('ks_horizontal_pump_models','pump_pressure_v50228','CHECK (((max_pressure IS NOT NULL) OR (family = ''BSS''::text)))'),
  ('ks_horizontal_pump_rates','pump_rate_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''DIVERTRON''::text, ''SLJ''::text, ''SLK''::text, ''DRAINAGE''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text])))')
)
  select string_agg(e.constraint_name, ', ' order by e.constraint_name) into mismatches from expected e
    left join pg_constraint c on c.conrelid=to_regclass('public.'||e.relation_name)
      and c.conname=e.constraint_name and c.convalidated
    where pg_get_constraintdef(c.oid) is distinct from e.definition;
  if mismatches is not null then raise exception 'V5.02.29 constraint drift: %', mismatches; end if;
  if (select count(*) from public.ks_hsc_catalogue)<>63
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BWD')<>3
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BGH')<>75
    or exists (select 1 from public.ks_horizontal_pump_models where family in ('BMB','BPT'))
    or exists (select 1 from public.ks_hsc_catalogue where id in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30'))
  then raise exception 'Unexpected catalogue baseline or V5.02.30 already applied'; end if;
end $guard$;

-- BPT uses a single non-phase SKU. The internal slot 0 is storage-only.
-- Preserve required motor ratings for every actual pump, and forbid them for tanks.
alter table public.ks_horizontal_pump_models
  add column capacity_l integer,
  alter column kw drop not null,
  alter column hp drop not null,
  drop constraint pump_family_v50228,
  add constraint pump_family_v50228 check (family in
    ('BGH','BGCH','BSW-G','BWO','SLJ','DIVERTRON','DRAINAGE','SLK','BGSH','BKP-A','BPF','BSS','JET','BWD','BMB','BPT')),
  drop constraint pump_pressure_v50228,
  add constraint pump_pressure_v50228 check (max_pressure is not null or family in ('BSS','BMB')),
  add constraint pump_ratings_v50230 check (
    (family='BPT' and capacity_l is not null and capacity_l>0 and kw is null and hp is null
      and product_group in ('Inline','Vertical') and max_pressure=10)
    or (family<>'BPT' and capacity_l is null and kw is not null and hp is not null)
  );
alter table public.ks_horizontal_pump_configurations
  drop constraint pump_slot_v50228,
  add constraint pump_slot_v50228 check (
    (family in ('BGH','BWO','BPF','JET') and phase in (1,3))
    or (family='BSW-G' and phase in (11,1,3))
    or (family='BSS' and phase in (11,3))
    or (family in ('BGSH','BGCH','SLJ','SLK','DIVERTRON','DRAINAGE','BKP-A','BWD') and phase=1)
    or (family='BMB' and (phase=3 or (phase=1 and model_id<>'bmb-25g7-3')))
    or (family='BPT' and phase=0)
  );
alter table public.ks_horizontal_pump_rates
  drop constraint pump_rate_family_v50228,
  add constraint pump_rate_family_v50228 check (family in
    ('BGH','BGCH','BSW-G','BWO','SLJ','DIVERTRON','DRAINAGE','SLK','BGSH','BKP-A','BPF','BSS','JET','BWD','BMB','BPT'));

insert into public.ks_horizontal_pump_models (family,id,model,product_group,kw,hp,outlet) values
  ('BMB','bmb-25g2-0.75','BMB 25G2-0.75','BMB',0.75,1,'G1'),
  ('BMB','bmb-25g3-1.1','BMB 25G3-1.1','BMB',1.1,1.5,'G1'),
  ('BMB','bmb-25g4-1.5','BMB 25G4-1.5','BMB',1.5,2,'G1'),
  ('BMB','bmb-25g5-1.8','BMB 25G5-1.8','BMB',1.8,2.4,'G1'),
  ('BMB','bmb-25g6-2.2','BMB 25G6-2.2','BMB',2.2,3,'G1'),
  ('BMB','bmb-25g7-3','BMB 25G7-3','BMB',3,4,'G1'),
  ('BMB','bmb-32g2-0.75','BMB 32G2-0.75','BMB',0.75,1,'G1¼'),
  ('BMB','bmb-32g2-1.1','BMB 32G2-1.1','BMB',1.1,1.5,'G1¼'),
  ('BMB','bmb-32g2-1.5','BMB 32G2-1.5','BMB',1.5,2,'G1¼'),
  ('BMB','bmb-40g2-1.5','BMB 40G2-1.5','BMB',1.5,2,'G1½'),
  ('BMB','bmb-40g3-1.5','BMB 40G3-1.5','BMB',1.5,2,'G1½'),
  ('BMB','bmb-40g3-1.8','BMB 40G3-1.8','BMB',1.8,2.4,'G1½'),
  ('BMB','bmb-40g3-2.2','BMB 40G3-2.2','BMB',2.2,3,'G1½'),
  ('BMB','bmb-50g2-1.5','BMB 50G2-1.5','BMB',1.5,2,'G2');
insert into public.ks_horizontal_pump_models (family,id,model,product_group,capacity_l,outlet,max_pressure) values
  ('BPT','bpt-24lx','BPT 24LX','Inline',24,'1"',10),
  ('BPT','bpt-35lx','BPT 35LX','Inline',35,'1"',10),
  ('BPT','bpt-100lv','BPT 100LV','Vertical',100,'1"',10),
  ('BPT','bpt-200lv','BPT 200LV','Vertical',200,'1"',10),
  ('BPT','bpt-300lv','BPT 300LV','Vertical',300,'1"',10);
insert into public.ks_horizontal_pump_configurations(family,model_id,phase)
select m.family,m.id,s.phase from public.ks_horizontal_pump_models m
cross join (values (0),(1),(3)) s(phase)
where (m.family='BPT' and s.phase=0)
   or (m.family='BMB' and (s.phase=3 or (s.phase=1 and m.id<>'bmb-25g7-3')));

-- HSC already expands its catalogue into the six material/seal choices.
insert into public.ks_hsc_catalogue(id,model) values
  ('hsc-150-38','HSC 150-38'), ('hsc-200-30','HSC 200-30'),
  ('hsc-200-38','HSC 200-38'), ('hsc-250-30','HSC 250-30');

-- Compile each complete definition once in dependency order.
CREATE OR REPLACE FUNCTION keystock.pump_slot_code_v50226(family text, slot integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
  select family||':'||case when family='BPT' and slot=0 then 'SKU' when family in ('BSW-G','BSS','JET','BMB') then case slot when 11 then 'MA' when 1 then 'M' when 3 then 'T' end
    else slot||'Ph' end
$function$;

CREATE OR REPLACE FUNCTION keystock.pump_model_name_v50226(family text, model text, slot integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
  select model||case when family in ('BSW-G','BSS','JET','BMB') then case slot when 11 then 'MA' when 1 then 'M' when 3 then 'T' end
    else case slot when 3 then 'T' else '' end end
$function$;

CREATE OR REPLACE FUNCTION keystock.horizontal_pump_in_scope(requested_family text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select requested_family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT') and auth.uid() is not null
    and public.keysuite_has_access() is true and (
        (requested_family in ('BKP-A','BPF','BSS','JET','BWD','BMB','BPT') and lower(public.keysuite_current_role())='owner'
          and exists (select 1 from public.ks_oem_brands b
            where b.company_id::text=public.keysuite_current_company_id()::text
            and b.active is distinct from false and lower(trim(b.brand_name))='b.g.reich'))
        or exists (
      select 1 from public.ks_user_selection_scope_v41706 s
      join public.ks_oem_brands b on b.company_id::text=s.company_id::text
      where s.company_id::text=public.keysuite_current_company_id()::text
        and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
        and b.active is distinct from false and lower(trim(b.brand_name))='b.g.reich'
        and (s.selection_scope->'keys') ?| array[b.id::text||'|'||requested_family,b.id::text||'|*']
    ))
$function$;

CREATE OR REPLACE FUNCTION keystock.horizontal_pump_family_visible(family text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(family,'') not in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','BGSH') or keystock.horizontal_pump_in_scope(family)
$function$;

CREATE OR REPLACE FUNCTION keystock.catalog()
 RETURNS TABLE(key text, family text, model text, brand text, choices jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select c.* from keystock.catalogue_before_v50215_bhi() c where c.family<>'GWS' and c.key<>'CHC_G2:CHCP0316'
  union all
  select 'GWS:'||g.id,'GWS',g.model||' · '||g.series_code||' · '||g.pressure_bar||' Bar','GWS',
    jsonb_build_array(jsonb_build_object('code','SKU','label',g.series_code||' · '||g.pressure_bar||' Bar'))
  from public.ks_products_gws g
  where g.status in ('active','inactive') and nullif(trim(g.series_code),'') is not null and g.pressure_bar>0
    and starts_with(upper(trim(g.model)),upper(trim(g.series_code))||' ')
  union all
  select 'BFI-A:'||m.id,'BFI-A',m.model,'B.G.Reich',
    '[{"code":"BFI-A:1Ph","label":"BFI-A:1Ph"}]'::jsonb
  from public.ks_bfia_models m where keystock.bfia_in_scope()
      union all
      select 'BDX:'||m.id,'BDX',m.model,'B.G.Reich',(
        select jsonb_agg(jsonb_build_object('code','BDX:'||c.phase||'Ph',
          'label',m.model||case c.phase when 1 then 'M' else 'T' end||' · '||c.phase||' Phase') order by c.phase)
        from public.ks_bdx_configurations c where c.model_id=m.id
      ) from public.ks_bdx_models m where keystock.bdx_in_scope()
      union all
      select m.family||':'||m.id,m.family,m.model,'B.G.Reich',(
        select jsonb_agg(jsonb_build_object('code',keystock.pump_slot_code_v50226(c.family,c.phase),
          'label',keystock.pump_model_name_v50226(m.family,m.model,c.phase)||
            case when c.phase=0 then '' else ' · ' || case c.phase when 11 then '1 Phase Auto' when 1 then
              case m.family when 'BSW-G' then '1 Phase Non Auto' else '1 Phase' end
            else case m.family when 'BSW-G' then '3 Phase Non Auto' else '3 Phase' end end end)
          order by case c.phase when 11 then 0 else c.phase end)
        from public.ks_horizontal_pump_configurations c where (c.family,c.model_id)=(m.family,m.id)
      ) from public.ks_horizontal_pump_models m where keystock.horizontal_pump_in_scope(m.family)
      union all select m.family||':'||m.id,m.family,m.model,'DP',
        jsonb_build_array(jsonb_build_object('code',m.configuration||':'||m.phase||'Ph',
          'label',m.configuration||' · '||m.phase||' Phase'))
      from public.ks_dp_models m where keystock.dp_in_scope(m.family)
  union all
  select 'BHI:'||sku.id,'BHI',sku.model,'B.G.Reich',
    jsonb_build_array(jsonb_build_object('code','BHI:'||sku.phase,'label','BHI:'||sku.phase))
  from public.ks_bhi_skus sku
  union all
  select 'BRH:'||m.id,'BRH',m.model,'B.G.Reich',
    '[{"code":"BRH:1Ph","label":"BRH:1Ph"}]'::jsonb
  from public.ks_brh_models m where keystock.brh_in_scope()
$function$;

CREATE OR REPLACE FUNCTION keystock.horizontal_pump_configuration_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare family text:=split_part(new.item_key,':',1);
begin
  if family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','BGSH') and (
    not keystock.horizontal_pump_valid_variant(new.item_key,new.variant)
    or exists (select 1 from keystock.groups g where g.company_id=new.company_id and g.kind='linked'
      and (g.series_key=family or g.item_key=new.item_key) and new.selections ? g.id::text)
  ) then raise exception 'Select the exact % catalogue configuration',family using errcode='23514'; end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION keystock.receipt_configuration_v102(c text, k text, sels jsonb, requested_variant text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare src record; config uuid;
begin
  if split_part(k,':',1)='BRH' and not keystock.brh_in_scope() then
    raise exception 'BRH is outside your stock authority' using errcode='42501';
  end if;
  if split_part(k,':',1)='BFI-A' and not keystock.bfia_in_scope() then
    raise exception 'BFI-A is outside your stock authority' using errcode='42501';
  end if;
  if split_part(k,':',1)='GWS' and requested_variant is distinct from 'SKU' then
    raise exception 'Select the exact GWS catalogue configuration' using errcode='23514';
  end if;
  if split_part(k,':',1) in ('DPV_A','DPV_B','DPHM','DRV','HU2') and not keystock.dp_in_scope(split_part(k,':',1)) then
        raise exception 'DP series is outside your stock authority' using errcode='42501';
      end if;
      if split_part(k,':',1)='BDX' then
        if keystock.bdx_in_scope() is not true then
          raise exception 'BDX is outside your stock authority' using errcode='42501';
        end if;
        if keystock.bdx_valid_configuration(split_part(k,':',2),requested_variant) is not true then
          raise exception 'Select the exact BDX phase configuration' using errcode='23514';
        end if;
      end if;
      if k='CHC_G2:CHCP0316' then
        raise exception 'CHC C6 model is retired' using errcode='23514';
      end if;
      if split_part(k,':',1) in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','BGSH') then
        if not keystock.horizontal_pump_family_visible(split_part(k,':',1)) then
          raise exception 'The pump series is outside your stock authority' using errcode='42501';
        end if;
        if not keystock.horizontal_pump_valid_variant(k,requested_variant) then
          raise exception 'Select the exact catalogue configuration' using errcode='23514';
        end if;
      end if;
      if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS','DPV_A','DPV_B','DPHM','DRV','HU2','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT') then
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
end $function$;

CREATE OR REPLACE FUNCTION keysuite_staff.account_price_keys(p_company text, p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ with account as (select lower(trim(ua.role)) as role,s.selection_scope->'keys' as scope from auth.users u join public.ks_user_access ua on lower(trim(ua.email))=lower(trim(u.email)) and ua.company_id=p_company and coalesce(ua.active,true) left join public.ks_user_selection_scope_v41706 s on s.company_id=ua.company_id and s.email=lower(trim(u.email)) where u.id=p_user and u.deleted_at is null), entries as (select 'KEYLARGO'::text as brand,unnest(array['BASEPLATE','COUPLING','KEYPLC','MANIFOLD']) as series union all select 'GWS','GWS'
      union all select b.id::text,unnest(array['DPV_A','DPV_B','DPHM','DRV','HU2'])
      from public.ks_oem_brands b where b.company_id=p_company and b.active is distinct from false and b.brand_key='dp' union all select b.id::text,unnest(array['BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT'])
      from public.ks_oem_brands b where b.company_id=p_company and b.active is distinct from false
        and lower(trim(b.brand_name))='b.g.reich'
      union all select b.id::text,unnest(array['B','BCP','BDX','BFI','BGF','BFI-A','BHI','BGJ','BRH','BSI','BSV','BSW','CHC_G1','CHC_G2','CR','ES','G','ISO','KV','MOTOR','ENGINE','HSC']) from public.ks_oem_brands b where b.company_id=p_company and coalesce(b.active,true) and (lower(b.brand_type)='master' or lower(b.brand_name)='b.g.reich') union select b.id::text,case when upper(m.master_family)='CHC' then 'CHC_G2' else upper(m.master_family) end from public.ks_oem_brand_family_map m join public.ks_oem_brands b on b.id=m.brand_id and b.company_id=m.company_id where m.company_id=p_company and coalesce(b.active,true) and coalesce(m.active,true) and lower(b.brand_name) not in ('keylargo','gws') and (lower(b.brand_type) is distinct from 'master' and lower(b.brand_name)<>'b.g.reich') and (upper(m.master_family)='CHC' or upper(m.master_family)=any(keysuite_staff.oem_price_groups()))) select coalesce(jsonb_agg(brand||'|'||series order by brand,series),'[]'::jsonb) from entries cross join account where scope ? (brand||'|'||series) or (series='GWS' and scope ? 'GWS|TANK') or (series in ('CHC_G1','CHC_G2') and scope ? (brand||'|CHC')) or (scope ? (brand||'|*') and (series<>'G' or role='owner'))
        or (series in ('BWD','BMB','BPT') and role='owner' and exists (
          select 1 from public.ks_oem_brands b where b.company_id=p_company and b.id::text=brand
            and b.active is distinct from false and lower(trim(b.brand_name))='b.g.reich'
        )); $function$;

CREATE OR REPLACE FUNCTION keysuite_staff.customer_price_access(p_customer text, p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select coalesce((select keysuite_staff.account_price_keys(c.company_id,auth.uid()) ? p_key and case when (right(p_key,4)='|BSI' or right(p_key,4)='|BHI' or right(p_key,4)='|BRH' or right(p_key,6)='|BFI-A' or right(p_key,4)='|BDX' or split_part(p_key,'|',2) in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT') or split_part(p_key,'|',2) in ('DPV_A','DPV_B','DPHM','DRV','HU2')) and c.staff_pricing_mode='live' and c.staff_pricing_profile_id is not null then
        exists(select 1 from keysuite_staff.profiles p
          where p.company_id=c.company_id and p.id=c.staff_pricing_profile_id
            and keysuite_staff.account_price_keys(c.company_id,p.user_id) ? p_key)
        else coalesce(pref.selection->'price_keys' ? p_key,false) end from public.ks_customers c left join public.ks_customer_brand_price_preference_v41710 pref on pref.company_id=c.company_id and pref.customer_id=c.id::text where c.id::text=p_customer and c.company_id=public.keysuite_current_company_id() and c.status='active' and auth.uid() is not null),false) $function$;

CREATE OR REPLACE FUNCTION keystock.category_rule_v50089(p_category_id text, p_product_code text, p_rule jsonb, p_name text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare rules jsonb; merged jsonb; f text;
begin
 if auth.uid() is null or public.keysuite_has_access() is not true or lower(public.keysuite_current_role()) is distinct from 'owner' then raise exception 'Owner permission required'; end if;
 if p_product_code is null or p_product_code not in ('B','BASEPLATE','BCP','BDX','BFI','BGF','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','BFI-A','BHI','BGJ','BRH','BSI','DPV_A','DPV_B','DPHM','DRV','HU2','ENGINE','HSC','G','BSV','BSW','CHC_G1','CHC_G2','COUPLING','CR','ES','GWS','ISO','KEYPLC','KV','MANIFOLD','MOTOR') then raise exception 'Unknown product family'; end if;
 if jsonb_typeof(p_rule->'currencies') is distinct from 'array' or exists(select 1 from jsonb_array_elements_text(p_rule->'currencies') s where s is null or s not in ('USD','RMB','MYR','STOCK')) then raise exception 'Invalid sources'; end if;
 foreach f in array array['margin','normal','rare','trimming','transport'] loop
 if jsonb_typeof(p_rule->f) is distinct from 'number' or (p_rule->>f)::numeric<0 or (f in ('margin','normal','rare') and (p_rule->>f)::numeric>=1) then raise exception 'Invalid %',f; end if; end loop;
 foreach f in array array['useCommission','useSetDiscount','useFinalDiscount','useFuelCharge'] loop
 if jsonb_typeof(p_rule->f) is distinct from 'boolean' then raise exception 'Invalid %',f; end if; end loop;
 select coalesce(product_rules,'{}') into strict rules from public.ks_pricing_categories where id::text=p_category_id and (not (to_jsonb(ks_pricing_categories) ? 'company_id') or to_jsonb(ks_pricing_categories)->>'company_id'=public.keysuite_current_company_id()) and is_active is distinct from false for update;
 merged:=coalesce(rules->p_product_code,'{}')||p_rule;
 rules:=jsonb_set(rules,array[p_product_code],merged);
 if p_product_code='CHC_G2' then rules:=jsonb_set(rules,'{CHC}',coalesce(rules->'CHC','{}')||p_rule); end if;
 if p_name is not null then perform public.keysuite_rename_pricing_category(p_category_id,p_name); end if;
 if p_product_code='CHC_G2' then
  update public.ks_pricing_categories set product_rules=rules,chc_margin=(p_rule->>'margin')::numeric,transport=(p_rule->>'transport')::numeric where id::text=p_category_id and (not (to_jsonb(ks_pricing_categories) ? 'company_id') or to_jsonb(ks_pricing_categories)->>'company_id'=public.keysuite_current_company_id());
 else
  update public.ks_pricing_categories set product_rules=rules where id::text=p_category_id and (not (to_jsonb(ks_pricing_categories) ? 'company_id') or to_jsonb(ks_pricing_categories)->>'company_id'=public.keysuite_current_company_id());
 end if;
 if not found then raise exception 'Category could not be saved'; end if;
end $function$;

CREATE OR REPLACE FUNCTION keystock.horizontal_pump_check_commercial(item jsonb, source jsonb, tenant text, customer text, requested_family text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare active_family text:=case requested_family when 'BGSH' then 'BGCH' else requested_family end;
begin
  if tenant is distinct from public.keysuite_current_company_id()
    or keystock.horizontal_pump_in_scope(active_family) is not true
    or public.keysuite_can_view_costing_breakdown_v50031() is not true
    or public.keysuite_permission_level_textid_v40401('create_quotations') is distinct from 'full'
    or nullif(customer,'') is null or source->>'customer_id' is distinct from customer
    or (keystock.bsi_cost_has_stock(item) and keystock.bsi_can_stock_cost(tenant) is not true)
    or not exists (
      select 1 from public.ks_horizontal_pump_models m
      join public.ks_horizontal_pump_configurations c on (c.family,c.model_id)=(m.family,m.id)
      join public.ks_oem_brands b on b.company_id=tenant
      where m.family=active_family and m.id=source->>'product_id'
        and source->>'variant'=keystock.pump_slot_code_v50226(requested_family,c.phase)
        and source->>'stock_variant'=source->>'variant'
        and (source->>'motor_phase') is not distinct from case c.phase when 0 then null when 3 then '3Ph' else '1Ph' end
        and (source->>'pump_material') is not distinct from case requested_family
          when 'BPT' then null when 'BMB' then 'CI / CI / CS'
          when 'BGCH' then 'SS (CI Connection)' when 'BSW-G' then 'CI / CI / CS'
          when 'DIVERTRON' then 'SS304 (Technopolymer)' when 'SLK' then 'SS304 (Technopolymer)' when 'SLJ' then 'SS (Technopolymer)' when 'BKP-A' then 'CI / Copper / SS'
        when 'BPF' then 'CI / Copper / SS' when 'JET' then 'CI / Alu / SS' when 'BWD' then 'Technopolymer (CS)'
          else 'Stainless Steel 304' end
        and source->>'v41413_price_group_code'=requested_family
        and source->>'model'=case requested_family when 'BGSH' then 'BGSH 2-5'
          else keystock.pump_model_name_v50226(m.family,m.model,c.phase) end
        and b.active is distinct from false
        and (lower(trim(b.brand_name))='b.g.reich' or (
          lower(coalesce(b.brand_type,'')) not in ('master','independent')
          and lower(trim(coalesce(b.brand_key,''))) not in ('keylargo','gws','dp','b.g.reich')
          and exists (
            select 1 from public.ks_oem_brand_family_map mapping
            where mapping.company_id=tenant and mapping.brand_id=b.id
              and upper(trim(mapping.master_family))=active_family and mapping.active is distinct from false
              and nullif(trim(mapping.master_series),'') is not null
              and (upper(source->>'model')=upper(trim(mapping.master_series))
                or starts_with(upper(source->>'model'),upper(trim(mapping.master_series))||' ')
                or starts_with(upper(source->>'model'),upper(trim(mapping.master_series))||'-'))
          )))
        and b.id::text=source->>'v391_brand_id'
        and keysuite_staff.customer_price_access(customer,b.id::text||'|'||active_family)
    ) then raise exception '% model, configuration or customer pricing access is invalid',requested_family using errcode='42501'; end if;
end $function$;

CREATE OR REPLACE FUNCTION keystock.dp_check_commercial(item jsonb, tenant text, customer text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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
  if wanted_family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','BGSH') then
        perform keystock.horizontal_pump_check_commercial(item,source,tenant,customer,wanted_family);
      end if;
      if wanted_family='BDX' then
        if tenant is distinct from public.keysuite_current_company_id()
          or keystock.bdx_in_scope() is not true
          or public.keysuite_can_view_costing_breakdown_v50031() is not true
          or public.keysuite_permission_level_textid_v40401('create_quotations') is distinct from 'full'
          or nullif(customer,'') is null or source->>'customer_id' is distinct from customer
          or (keystock.bsi_cost_has_stock(item) and keystock.bsi_can_stock_cost(tenant) is not true)
          or not exists (
            select 1 from public.ks_bdx_models m join public.ks_bdx_configurations c on c.model_id=m.id
            join public.ks_oem_brands b on b.company_id=tenant
            where m.id=source->>'product_id' and source->>'variant'='BDX:'||c.phase||'Ph'
              and source->>'stock_variant'=source->>'variant' and source->>'motor_phase'=c.phase||'Ph'
              and source->>'pump_material'='Stainless Steel 304'
              and source->>'model'=m.model||case c.phase when 1 then 'M' else 'T' end
              and lower(trim(b.brand_name))='b.g.reich' and b.active is distinct from false
              and b.id::text=source->>'v391_brand_id'
              and keysuite_staff.customer_price_access(customer,b.id::text||'|BDX')
          ) then raise exception 'BDX model, configuration or customer pricing access is invalid' using errcode='42501'; end if;
      end if;
      if wanted_family in ('DPV_A','DPV_B','DPHM','DRV','HU2') then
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
end $function$;

CREATE OR REPLACE FUNCTION keystock.stock_audit_assembly_value(value jsonb, source jsonb, bundle jsonb, tenant text, customer text, is_source boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case
    when (keystock.bsi_cost_has_stock(jsonb_build_object('pricingSource',source,'pumpsetData',bundle))
      and keystock.bsi_can_stock_cost(tenant) is not true)
    or ((keystock.bsi_cost_has_stock(jsonb_build_object('pricingSource',source,'pumpsetData',bundle))
      or jsonb_path_exists(jsonb_build_array(source,bundle),
        '$.** ? (@.product_family == "DPV_A" || @.product_family == "DPV_B" || @.product_family == "DPHM" || @.product_family == "DRV" || @.product_family == "HU2" || @.product_family == "BHI" || @.product_family == "BSI" || @.product_family == "BDX" || @.product_family == "BGH" || @.product_family == "BGSH" || @.product_family == "BGCH" || @.product_family == "BSW-G" || @.product_family == "BWO" || @.product_family == "DIVERTRON" || @.product_family == "SLJ" || @.product_family == "DRAINAGE" || @.product_family == "SLK" || @.product_family == "BKP-A" || @.product_family == "BPF" || @.product_family == "BSS" || @.product_family == "JET" || @.product_family == "BWD" || @.product_family == "BMB" || @.product_family == "BPT")'))
      and (public.keysuite_can_view_costing_breakdown_v50031() is not true
        or keystock.quote_cost_scope_v50218(jsonb_build_object('pricingSource',source,'pumpsetData',bundle),customer) is not true))
    then keystock.quote_public_value_v50218(value,is_source)
    else value end
$function$;

CREATE OR REPLACE FUNCTION public.keysuite_quick_stock_v50210(p_families text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  tenant text := public.keysuite_current_company_id();
  result jsonb;
begin
  if auth.uid() is null or public.keysuite_has_access() is not true
      or nullif(tenant,'') is null
      or keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock'
         is distinct from 'true' then
    raise exception 'Stock viewing permission required' using errcode='42501';
  end if;

  with models as (
    select key,family,model from keystock.catalog()
      where p_families is null or family=any(p_families)
    union
    select key,family,model from keystock.items
      where company_id=tenant and key<>'CHC_G2:CHCP0316' and (p_families is null or family=any(p_families))
        and (family<>'BRH' or keystock.brh_in_scope())
        and (family<>'BFI-A' or keystock.bfia_in_scope()) and (family<>'BDX' or keystock.bdx_in_scope()) and keystock.horizontal_pump_family_visible(family)
      and (family not in ('DPV_A','DPV_B','DPHM','DRV','HU2') or keystock.dp_in_scope(family))
  ), configurations as (
    select c.* from keystock.configurations c
    where c.company_id=tenant and exists(select 1 from models m where m.key=c.item_key)
  ), reserved as (
    select position_id,sum(remaining) quantity from keystock.allocations
    where company_id=tenant and remaining>0 group by position_id
  ), complete as (
    select p.configuration_id,sum(p.quantity) quantity,sum(coalesce(r.quantity,0)) reserve
    from keystock.positions p join configurations cfg on cfg.id=p.configuration_id
    left join reserved r on r.position_id=p.id
    where p.company_id=tenant group by p.configuration_id
  ), incomplete as (
    select u.configuration_id,count(*) quantity from keystock.incomplete_units_v105 u
    join configurations cfg on cfg.id=u.configuration_id
    where u.company_id=tenant and u.closed_at is null group by u.configuration_id
  ), quantities as (
    select cfg.item_key, cfg.id, cfg.variant,
      coalesce(c.quantity,0)+coalesce(i.quantity,0) total,
      coalesce(c.reserve,0) reserve, coalesce(i.quantity,0) incomplete,
      coalesce(c.quantity,0)-coalesce(c.reserve,0) on_hand,
      coalesce(choices.dimensions,'{}'::jsonb) dimensions
    from configurations cfg left join complete c on c.configuration_id=cfg.id
    left join incomplete i on i.configuration_id=cfg.id
    left join lateral (
      select jsonb_object_agg(g.id,jsonb_build_object('label',g.label,'kind',g.kind,'values',opts.labels)) dimensions
      from jsonb_each(cfg.selections) sel
      join keystock.groups g on g.company_id=tenant and g.id::text=sel.key
      cross join lateral (
        select coalesce(jsonb_agg(o.label order by o.label),'[]'::jsonb) labels
        from jsonb_array_elements_text(case jsonb_typeof(sel.value)
          when 'array' then sel.value else jsonb_build_array(sel.value) end) opt(id)
        join keystock.options o on o.company_id=tenant and o.id::text=opt.id
      ) opts
    ) choices on true
  )
  select coalesce(jsonb_agg(jsonb_build_object('key',m.key,'family',m.family,'model',m.model,
    'configurations',coalesce(q.rows,'[]'::jsonb)) ||
      case when m.family='BDX' then jsonb_build_object('bdx_variants',(
        select jsonb_agg('BDX:'||c.phase||'Ph' order by c.phase)
        from public.ks_bdx_configurations c where m.key='BDX:'||c.model_id
      )) when m.family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT') then jsonb_build_object('catalogue_variants',(
        select jsonb_agg(keystock.pump_slot_code_v50226(c.family,c.phase) order by case c.phase when 11 then 0 else c.phase end)
        from public.ks_horizontal_pump_configurations c where m.key=c.family||':'||c.model_id
      )) else '{}'::jsonb end order by m.family,m.model),'[]'::jsonb)
  into result from models m
  left join lateral (
    select jsonb_agg(to_jsonb(q0)-'item_key' order by q0.variant,q0.id) rows
    from quantities q0 where q0.item_key=m.key
  ) q on true;

  return result;
end $function$;

commit;
