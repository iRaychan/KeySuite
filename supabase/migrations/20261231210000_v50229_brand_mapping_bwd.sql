begin;
set local lock_timeout = '5s';

do $guard$
begin
  if md5(pg_get_functiondef('keystock.catalog()'::regprocedure)) is distinct from '397be423b117d6290cdfc88094412ee2'
    or md5(pg_get_functiondef('keystock.reporting_v50205(text)'::regprocedure)) is distinct from '2047ed47f9de6bc55499a8156683973b'
    or md5(pg_get_functiondef('keystock.pump_model_name_v50226(text,text,integer)'::regprocedure)) is distinct from 'a32b8e9748393fead8f118a7e3b90388'
    or md5(pg_get_functiondef('keystock.pump_slot_code_v50226(text,integer)'::regprocedure)) is distinct from '387354723588d246223c8e299ef2663e'
    or md5(pg_get_functiondef('public.keysuite_receipt_status_v50226(uuid)'::regprocedure)) is distinct from '6e6cb0cf519d4c801004aec75b1920a9'
    or (select jsonb_object_agg(family,n) from
      (select family,count(*) n from public.ks_horizontal_pump_configurations group by family) c)
      is distinct from '{"BGH":75,"BGCH":1,"BSW-G":12,"BWO":13,"DIVERTRON":2,"SLJ":2,"DRAINAGE":6,"SLK":8,"BKP-A":5,"BPF":6,"BSS":24,"JET":6}'::jsonb
  then raise exception 'Expected the corrected V5.02.28 production baseline including the export-label amendment'; end if;
end $guard$;

-- Preserve the existing constraint clauses and change only the admitted families.
do $constraints$
declare target record; original text; patched text;
begin
  for target in select * from (values
    ('public.ks_horizontal_pump_models','pump_family_v50228',$a$'JET'::text$a$),
    ('public.ks_horizontal_pump_configurations','pump_slot_v50228',$a$'BKP-A'::text$a$),
    ('public.ks_horizontal_pump_rates','pump_rate_family_v50228',$a$'JET'::text$a$)
  ) x(relation_name,constraint_name,anchor) loop
    select pg_get_constraintdef(c.oid) into strict original from pg_constraint c
    where c.conrelid=target.relation_name::regclass and c.conname=target.constraint_name and c.convalidated;
    patched:=replace(original,target.anchor,target.anchor||$new$, 'BWD'::text$new$);
    if length(original)-length(replace(original,target.anchor,''))<>length(target.anchor)
      or position($new$'BWD'$new$ in original)>0
    then raise exception 'Unexpected horizontal constraint %',target.constraint_name; end if;
    execute format('alter table %s drop constraint %I, add constraint %I %s',
      target.relation_name,target.constraint_name,target.constraint_name,patched);
  end loop;
end $constraints$;

insert into public.ks_horizontal_pump_models
  (family,id,model,product_group,kw,hp,max_pressure,inlet,outlet,stages,weight_kg)
values ('BWD','bwd-270','BWD 270','BWD',0.20,0.27,5,'G¾','G¾',2,10),
       ('BWD','bwd-550','BWD 550','BWD',0.40,0.55,5,'G1','G1',3,10.5),
       ('BWD','bwd-750','BWD 750','BWD',0.55,0.75,5,'G1','G1',4,12);

insert into public.ks_horizontal_pump_configurations(family,model_id,phase)
select family,id,1 from public.ks_horizontal_pump_models where family='BWD';

do $functions$
declare target record; original text; patched text; routine pg_proc%rowtype;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)','da7c653442f91e1e0e9ce7daee1977a8',1),
    ('keystock.dp_check_commercial(jsonb,text,text)','fd0d71a07a1947c6cac033565d349f13',1),
    ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','7e6f40d490b59662576a867e39a47961',1),
    ('keystock.horizontal_pump_configuration_guard()','f670f082abc52af991279cdc131ae689',1),
    ('keystock.horizontal_pump_family_visible(text)','c2d9d24a1f7af14aa1f1d272246ef19d',1),
    ('keystock.horizontal_pump_in_scope(text)','30c78523c8dbe852fbfadbb13e68c351',2),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)','2096a8bd04176081dde3e271bd0bb64c',2),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','63732cefe299b46fe7d7c220859f54d3',0),
    ('public.keysuite_quick_stock_v50210(text[])','7ec71c466a53ac6ec6044607da36b04f',1),
    ('public.keysuite_save_oem_series_mapping_v41503(jsonb)','7c52813fafe356a2a2481604ee56766e',0),
    ('keysuite_staff.account_price_keys(text,uuid)','581dc6feb25e745d4bb543595f9460f5',1),
    ('keysuite_staff.customer_price_access(text,text)','f6bdce58d8113424c60f4aeacbaec8c7',1),
    ('keysuite_staff.oem_price_groups()','708ed5d6d7c904adff7779e5f250cbfb',0)
  ) x(signature,fingerprint,anchors) loop
    select * into strict routine from pg_proc where oid=to_regprocedure(target.signature);
    original:=pg_get_functiondef(routine.oid);
    if md5(original) is distinct from target.fingerprint
      or (length(original)-length(replace(original,$a$'JET'$a$,'')))/5<>target.anchors
    then raise exception 'Unexpected V5.02.28 definition for %',target.signature; end if;
    if target.signature='keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)' then
      patched:=replace(original,$a$when 'JET' then 'CI / Alu / SS'$a$,
        $b$when 'JET' then 'CI / Alu / SS' when 'BWD' then 'Technopolymer (CS)'$b$);
      patched:=replace(patched,$a$and lower(trim(b.brand_name))='b.g.reich' and b.active is distinct from false$a$,
        $b$and b.active is distinct from false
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
          )))$b$);
    elsif target.signature='keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)' then
      patched:=replace(original,$a$@.product_family == "JET"$a$,
        $b$@.product_family == "JET" || @.product_family == "BWD"$b$);
    elsif target.signature='keysuite_staff.oem_price_groups()' then
      -- Non-horizontal commercial groups mirror the shared frontend registry.
      -- Horizontal groups come from the catalogue; independent DP is excluded by design.
      patched:=$registry$CREATE OR REPLACE FUNCTION keysuite_staff.oem_price_groups()
        RETURNS text[] LANGUAGE sql STABLE SET search_path TO '' AS $body$
        select array_agg(group_code order by group_code)
        from (
          select unnest(array['BASEPLATE','B','BCP','BDX','BFI','BFI-A','BGF','BGJ','BHI',
            'BRH','BSI','G','BSV','BSW','CHC_G1','CHC_G2','COUPLING','CR','ENGINE','ES',
            'GWS','HSC','ISO','KEYPLC','KV','MANIFOLD','MOTOR','SO']::text[]) as group_code
          union
          select family from public.ks_horizontal_pump_models where family<>'BGSH'
        ) allowed
        $body$$registry$;
    elsif target.signature='public.keysuite_save_oem_series_mapping_v41503(jsonb)' then
      -- Match the tenant of the authorized Owner/Admin for both the target and prior brand.
      patched:=replace(original,$a$  if not (v_group = any(keysuite_staff.oem_price_groups())) then$a$,
        $b$  if not exists(select 1 from public.ks_oem_brands b where b.id=v_brand and b.company_id=v_company)
    or (v_old_brand is not null and not exists(
      select 1 from public.ks_oem_brands b where b.id=v_old_brand and b.company_id=v_company))
  then raise exception 'Brand is outside your company.' using errcode='42501'; end if;
  if not (v_group = any(keysuite_staff.oem_price_groups())) then$b$);
    elsif target.signature='keysuite_staff.account_price_keys(text,uuid)' then
      patched:=replace(original,$a$'JET'$a$,$a$'JET','BWD'$a$);
      patched:=replace(patched,$a$ join public.ks_user_selection_scope_v41706 s on$a$,
        $b$ left join public.ks_user_selection_scope_v41706 s on$b$);
      patched:=replace(patched,$a$or (scope ? (brand||'|*') and (series<>'G' or role='owner'));$a$,
        $b$or (scope ? (brand||'|*') and (series<>'G' or role='owner'))
        or (series='BWD' and role='owner' and exists (
          select 1 from public.ks_oem_brands b where b.company_id=p_company and b.id::text=brand
            and b.active is distinct from false and lower(trim(b.brand_name))='b.g.reich'
        ));$b$);
    else
      patched:=replace(original,$a$'JET'$a$,$a$'JET','BWD'$a$);
    end if;
    if patched=original then raise exception 'No change to %',target.signature; end if;
    execute patched;
    if exists(select 1 from pg_proc p where p.oid=routine.oid
      and (p.proacl,p.proowner,p.prosecdef) is distinct from (routine.proacl,routine.proowner,routine.prosecdef))
    then raise exception 'Authority changed for %',target.signature; end if;
  end loop;
end $functions$;

do $verify$
begin
  if (select array_agg(model_id||':'||phase order by model_id) from public.ks_horizontal_pump_configurations where family='BWD')
      is distinct from array['bwd-270:1','bwd-550:1','bwd-750:1']
    or not ('BWD'=any(keysuite_staff.oem_price_groups()))
    or exists(select 1 from public.ks_horizontal_pump_prices where family='BWD')
    or exists(select 1 from public.ks_horizontal_pump_rates where family='BWD')
  then raise exception 'BWD catalogue or initial price state is invalid'; end if;
end $verify$;

notify pgrst,'reload schema';
commit;
