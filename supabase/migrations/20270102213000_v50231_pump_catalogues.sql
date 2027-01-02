begin;
set local lock_timeout = '5s';
set local check_function_bodies = on;

do $guard$
declare drift text;
begin
  with expected(signature,fingerprint,owner_name,acl) as (values
  ('keystock.pump_slot_code_v50226(text,integer)','c5bf62c91a54a1e8a884985639850e77','postgres','{postgres=X/postgres}'),
  ('keystock.pump_model_name_v50226(text,text,integer)','d36f491326260ad6736f10d5b0f0b6e7','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_in_scope(text)','1486c2aba24f678c63aed70ea1611588','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.horizontal_pump_family_visible(text)','696f4390cf49cf381495d4c87156b430','postgres','{postgres=X/postgres}'),
  ('keystock.catalog()','4696c0a8f15a4d045d4825701e06f3b1','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_configuration_guard()','66187dc8bae1189af42af8cbe6129347','postgres','{postgres=X/postgres}'),
  ('keystock.receipt_configuration_v102(text,text,jsonb,text)','eebc9049945b516bc27a67a226480039','postgres','{postgres=X/postgres}'),
  ('keysuite_staff.account_price_keys(text,uuid)','ecb4c8975d1382f9ef3b3ffb754dcb2f','postgres','{postgres=X/postgres}'),
  ('keysuite_staff.customer_price_access(text,text)','3d86244df4d4a91b61781490cd68bf42','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.category_rule_v50089(text,text,jsonb,text)','ed07a9c1b80716644517e9dfc259428d','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','646aebd5780ba72aa3970a76d576bb97','postgres','{postgres=X/postgres}'),
  ('keystock.dp_check_commercial(jsonb,text,text)','b47383eaec559d502edc5c937d2fafc8','postgres','{postgres=X/postgres}'),
  ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','5b82141939f40c3975080084bf25d465','postgres','{postgres=X/postgres}'),
  ('keysuite_quick_stock_v50210(text[])','b8b8b7b39ee6b872ecf79a65f25e2da7','postgres','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'),
  ('keystock.receipt_status_v50226(uuid)','425066fafc9dd1e2f8d31c110bcc9a5c','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.catalogue_before_v50120()','3e3bf07c5ed003c8fea969ec2071ac88','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_event_guard()','686aac6d35f85023566dcfed71299538','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_valid_variant(text,text)','59c9703693a84ec06521e57e6ba5d7d6','postgres','{postgres=X/postgres}'),
  ('keystock.reporting_v50205(text)','2047ed47f9de6bc55499a8156683973b','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keysuite_receipt_status_v50226(uuid)','6e6cb0cf519d4c801004aec75b1920a9','postgres','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'),
  ('keysuite_staff.oem_price_groups()','d665ae655afd236c81573f40b5b1ef5c','postgres','{postgres=X/postgres}'),
  ('keysuite_save_oem_series_mapping_v41503(jsonb)','9fdd3ed725c7613b49ddd352bb289c9a','postgres','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}'),
  ('keysuite_save_customer_price_preference_v41710(text,jsonb)','65972ceecdbb247daeedeb6cfa432192','postgres','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}')
)
  select string_agg(signature, ', ' order by signature) into drift
  from expected e left join pg_proc p on p.oid=to_regprocedure(signature)
  where md5(pg_get_functiondef(p.oid)) is distinct from fingerprint
    or pg_get_userbyid(p.proowner) is distinct from owner_name or p.proacl::text is distinct from acl;
  if drift is not null then raise exception 'V5.02.30 function drift: %', drift; end if;
  with expected(name, definition) as (values
    ('pump_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''SLJ''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''SLK''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text, ''BMB''::text, ''BPT''::text])))'),
    ('pump_rate_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''SLJ''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''SLK''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text, ''BMB''::text, ''BPT''::text])))'),
    ('pump_slot_v50228','CHECK ((((family = ANY (ARRAY[''BGH''::text, ''BWO''::text, ''BPF''::text, ''JET''::text])) AND (phase = ANY (ARRAY[1, 3]))) OR ((family = ''BSW-G''::text) AND (phase = ANY (ARRAY[11, 1, 3]))) OR ((family = ''BSS''::text) AND (phase = ANY (ARRAY[11, 3]))) OR ((family = ANY (ARRAY[''BGSH''::text, ''BGCH''::text, ''SLJ''::text, ''SLK''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''BKP-A''::text, ''BWD''::text])) AND (phase = 1)) OR ((family = ''BMB''::text) AND ((phase = 3) OR ((phase = 1) AND (model_id <> ''bmb-25g7-3''::text)))) OR ((family = ''BPT''::text) AND (phase = 0))))'),
    ('pump_model_id_v50226','CHECK ((((family = ''BGCH''::text) AND (id = ''bgsh-2-5''::text) AND (model = ''BGCH 2-5''::text)) OR ((family <> ''BGCH''::text) AND (id = lower(replace(model, '' ''::text, ''-''::text))) AND (starts_with(upper(model), (family || '' ''::text)) OR ((family = ''BSW-G''::text) AND starts_with(model, ''BSW ''::text))))))'),
    ('pump_ratings_v50230','CHECK ((((family = ''BPT''::text) AND (capacity_l IS NOT NULL) AND (capacity_l > 0) AND (kw IS NULL) AND (hp IS NULL) AND (product_group = ANY (ARRAY[''Inline''::text, ''Vertical''::text])) AND (max_pressure = (10)::numeric)) OR ((family <> ''BPT''::text) AND (capacity_l IS NULL) AND (kw IS NOT NULL) AND (hp IS NOT NULL))))'),
    ('pump_pressure_v50228','CHECK (((max_pressure IS NOT NULL) OR (family = ANY (ARRAY[''BSS''::text, ''BMB''::text]))))')
  )
  select string_agg(e.name, ', ' order by e.name) into drift from expected e
  left join pg_constraint c on c.conname=e.name and c.convalidated and c.connamespace='public'::regnamespace
  where pg_get_constraintdef(c.oid) is distinct from e.definition;
  if drift is not null then raise exception 'V5.02.30 constraint drift: %', drift; end if;
  if exists (select 1 from public.ks_horizontal_pump_models where family in ('POOL','PM','CHCA','MOVITEK'))
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BPT')<>5
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BMB')<>27
    or (select count(*) from public.ks_hsc_catalogue where id in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30'))<>4
  then raise exception 'Unexpected catalogue baseline or V5.02.31 already applied'; end if;
end $guard$;

alter table public.ks_horizontal_pump_models
  add column max_rpm integer,
  add constraint pump_rpm_v50231 check (
    (family='PM' and max_rpm is not null and max_rpm>0) or (family<>'PM' and max_rpm is null)
  ),
  drop constraint pump_family_v50228,
  add constraint pump_family_v50228 check (((family = ANY (ARRAY['BGH'::text, 'BGCH'::text, 'BSW-G'::text, 'BWO'::text, 'SLJ'::text, 'DIVERTRON'::text, 'DRAINAGE'::text, 'SLK'::text, 'BGSH'::text, 'BKP-A'::text, 'BPF'::text, 'BSS'::text, 'JET'::text, 'BWD'::text, 'BMB'::text, 'BPT'::text]))) or family in ('POOL','PM','CHCA','MOVITEK')),
  drop constraint pump_model_id_v50226,
  add constraint pump_model_id_v50226 check (
    ((((family = 'BGCH'::text) AND (id = 'bgsh-2-5'::text) AND (model = 'BGCH 2-5'::text)) OR ((family <> 'BGCH'::text) AND (id = lower(replace(model, ' '::text, '-'::text))) AND (starts_with(upper(model), (family || ' '::text)) OR ((family = 'BSW-G'::text) AND starts_with(model, 'BSW '::text))))))
    or (id=lower(replace(model,' ','-')) and (
      (family='POOL' and starts_with(model,'XL Pool '))
      or (family='PM' and model ~ '^(BFI |BDX |Mini |SIL )')
    ))
  );
alter table public.ks_horizontal_pump_configurations
  add column default_rarity text not null default 'many' check (default_rarity in ('many','common','rare')),
  drop constraint pump_slot_v50228,
  add constraint pump_slot_v50228 check (
    ((((family = ANY (ARRAY['BGH'::text, 'BWO'::text, 'BPF'::text, 'JET'::text])) AND (phase = ANY (ARRAY[1, 3]))) OR ((family = 'BSW-G'::text) AND (phase = ANY (ARRAY[11, 1, 3]))) OR ((family = 'BSS'::text) AND (phase = ANY (ARRAY[11, 3]))) OR ((family = ANY (ARRAY['BGSH'::text, 'BGCH'::text, 'SLJ'::text, 'SLK'::text, 'DIVERTRON'::text, 'DRAINAGE'::text, 'BKP-A'::text, 'BWD'::text])) AND (phase = 1)) OR ((family = 'BMB'::text) AND ((phase = 3) OR ((phase = 1) AND (model_id <> 'bmb-25g7-3'::text)))) OR ((family = 'BPT'::text) AND (phase = 0))))
    or (family='POOL' and (phase=3 or (phase=1 and model_id in ('pool-120','pool-150','pool-200','pool-250','pool-300'))))
    or (family='PM' and ((model_id='sil-100-32pm' and phase=3) or (model_id<>'sil-100-32pm' and phase=1)))
    or (family in ('CHCA','MOVITEK') and phase in (101,102,103))
  );
alter table public.ks_horizontal_pump_rates
  drop constraint pump_rate_family_v50228,
  add constraint pump_rate_family_v50228 check (((family = ANY (ARRAY['BGH'::text, 'BGCH'::text, 'BSW-G'::text, 'BWO'::text, 'SLJ'::text, 'DIVERTRON'::text, 'DRAINAGE'::text, 'SLK'::text, 'BGSH'::text, 'BKP-A'::text, 'BPF'::text, 'BSS'::text, 'JET'::text, 'BWD'::text, 'BMB'::text, 'BPT'::text]))) or family in ('POOL','PM','CHCA','MOVITEK'));

insert into public.ks_horizontal_pump_models (family,id,model,product_group,kw,hp,inlet,outlet,max_pressure,inlet_pressure,stages,weight_kg,max_rpm) values
  ('POOL','pool-120','Pool 120','Pool',0.9,1.2,'G2','G2',3,null,null,null,null),
  ('POOL','pool-150','Pool 150','Pool',1.1,1.5,'G2','G2',3,null,null,null,null),
  ('POOL','pool-200','Pool 200','Pool',1.5,2,'G2','G2',3,null,null,null,null),
  ('POOL','pool-250','Pool 250','Pool',1.85,2.5,'G2','G2',3,null,null,null,null),
  ('POOL','pool-300','Pool 300','Pool',2.2,3,'G2','G2',3,null,null,null,null),
  ('POOL','pool-400','Pool 400','Pool',3,4,'G2','G2',3,null,null,null,null),
  ('POOL','xl-pool-640','XL Pool 640','XL Pool',3,4,'DN150','DN150',4,null,null,null,null),
  ('POOL','xl-pool-655','XL Pool 655','XL Pool',4,5.5,'DN150','DN150',4,null,null,null,null),
  ('POOL','xl-pool-675','XL Pool 675','XL Pool',5.5,7.5,'DN150','DN150',4,null,null,null,null),
  ('POOL','xl-pool-6100','XL Pool 6100','XL Pool',7.5,10,'DN150','DN150',4,null,null,null,null),
  ('POOL','xl-pool-6150','XL Pool 6150','XL Pool',11,15,'DN150','DN150',4,null,null,null,null),
  ('POOL','xl-pool-6200','XL Pool 6200','XL Pool',15,20,'DN150','DN150',4,null,null,null,null),
  ('POOL','xl-pool-6250','XL Pool 6250','XL Pool',18.5,25,'DN150','DN150',4,null,null,null,null),
  ('PM','mini-550','Mini 550','Mini',0.55,0.75,'G1','G1',6,null,null,null,5200),
  ('PM','mini-1100','Mini 1100','Mini',1.1,1.5,'G1','G1',6,null,null,null,3500),
  ('PM','bdx-50pm','BDX 50PM','BDX-PM',0.37,0.5,'G1¼','G1',8,null,null,null,3200),
  ('PM','bdx-75pm','BDX 75PM','BDX-PM',0.55,0.75,'G1¼','G1',8,null,null,null,3500),
  ('PM','bdx-100pm','BDX 100PM','BDX-PM',0.75,1,'G1¼','G1',8,null,null,null,3700),
  ('PM','bdx-150pm','BDX 150PM','BDX-PM',1.1,1.5,'G1½','G1¼',8,null,null,null,4500),
  ('PM','bdx-300pm','BDX 300PM','BDX-PM',2.2,3,'G2','G1¼',8,null,null,null,4400),
  ('PM','bfi-3-25pm','BFI 3-25PM','BFI-PM',0.75,1,'G1','G1',8,null,null,null,4200),
  ('PM','bfi-5-38pm','BFI 5-38PM','BFI-PM',1.1,1.5,'G1¼','G1',8,null,null,null,4200),
  ('PM','bfi-10-25pm','BFI 10-25PM','BFI-PM',1.5,2,'G1½','G1½',8,null,null,null,4000),
  ('PM','bfi-13-28pm','BFI 13-28PM','BFI-PM',2.2,3,'G2','G2',8,null,null,null,3600),
  ('PM','sil-100-32pm','SIL 100-32PM','SIL-PM',15,20,'DN100','DN100',10,null,null,null,3500),
  ('CHCA','chca-1-1','CHCA 1-1','CHCA 1',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,1,23,null),
  ('CHCA','chca-1-2','CHCA 1-2','CHCA 1',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,2,23,null),
  ('CHCA','chca-1-3','CHCA 1-3','CHCA 1',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,3,23,null),
  ('CHCA','chca-1-4','CHCA 1-4','CHCA 1',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,4,23,null),
  ('CHCA','chca-1-5','CHCA 1-5','CHCA 1',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,5,24,null),
  ('CHCA','chca-1-6','CHCA 1-6','CHCA 1',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,6,24,null),
  ('CHCA','chca-1-7','CHCA 1-7','CHCA 1',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,7,25,null),
  ('CHCA','chca-1-8','CHCA 1-8','CHCA 1',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,8,25,null),
  ('CHCA','chca-1-9','CHCA 1-9','CHCA 1',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,9,26,null),
  ('CHCA','chca-1-10','CHCA 1-10','CHCA 1',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,10,26,null),
  ('CHCA','chca-1-11','CHCA 1-11','CHCA 1',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,11,27,null),
  ('CHCA','chca-1-12','CHCA 1-12','CHCA 1',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,12,28,null),
  ('CHCA','chca-1-13','CHCA 1-13','CHCA 1',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,13,29,null),
  ('CHCA','chca-1-14','CHCA 1-14','CHCA 1',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,14,30,null),
  ('CHCA','chca-1-15','CHCA 1-15','CHCA 1',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,15,30,null),
  ('CHCA','chca-1-16','CHCA 1-16','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,16,32,null),
  ('CHCA','chca-1-17','CHCA 1-17','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,17,32,null),
  ('CHCA','chca-1-18','CHCA 1-18','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,18,33,null),
  ('CHCA','chca-1-19','CHCA 1-19','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,19,33,null),
  ('CHCA','chca-1-20','CHCA 1-20','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,20,34,null),
  ('CHCA','chca-1-21','CHCA 1-21','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,21,34,null),
  ('CHCA','chca-1-22','CHCA 1-22','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,22,36,null),
  ('CHCA','chca-1-23','CHCA 1-23','CHCA 1',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,23,36,null),
  ('CHCA','chca-1-24','CHCA 1-24','CHCA 1',1.5,2,'DN32','DN32',25,10,24,43,null),
  ('CHCA','chca-1-25','CHCA 1-25','CHCA 1',1.5,2,'DN32','DN32',25,10,25,43,null),
  ('CHCA','chca-1-26','CHCA 1-26','CHCA 1',1.5,2,'DN32','DN32',25,10,26,44,null),
  ('CHCA','chca-1-27','CHCA 1-27','CHCA 1',1.5,2,'DN32','DN32',25,10,27,44,null),
  ('CHCA','chca-1-28','CHCA 1-28','CHCA 1',1.5,2,'DN32','DN32',25,10,28,46,null),
  ('CHCA','chca-1-29','CHCA 1-29','CHCA 1',1.5,2,'DN32','DN32',25,10,29,46,null),
  ('CHCA','chca-1-30','CHCA 1-30','CHCA 1',1.5,2,'DN32','DN32',25,10,30,46,null),
  ('CHCA','chca-1-31','CHCA 1-31','CHCA 1',2.2,3,'DN32','DN32',25,10,31,49,null),
  ('CHCA','chca-1-32','CHCA 1-32','CHCA 1',2.2,3,'DN32','DN32',25,10,32,49,null),
  ('CHCA','chca-1-33','CHCA 1-33','CHCA 1',2.2,3,'DN32','DN32',25,10,33,49,null),
  ('CHCA','chca-1-34','CHCA 1-34','CHCA 1',2.2,3,'DN32','DN32',25,10,34,50,null),
  ('CHCA','chca-1-35','CHCA 1-35','CHCA 1',2.2,3,'DN32','DN32',25,10,35,50,null),
  ('CHCA','chca-1-36','CHCA 1-36','CHCA 1',2.2,3,'DN32','DN32',25,10,36,50,null),
  ('CHCA','chca-2-1','CHCA 2-1','CHCA 2',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,1,22,null),
  ('CHCA','chca-2-2','CHCA 2-2','CHCA 2',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,2,22,null),
  ('CHCA','chca-2-3','CHCA 2-3','CHCA 2',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,3,22,null),
  ('CHCA','chca-2-4','CHCA 2-4','CHCA 2',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,4,25,null),
  ('CHCA','chca-2-5','CHCA 2-5','CHCA 2',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,5,25,null),
  ('CHCA','chca-2-6','CHCA 2-6','CHCA 2',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,6,27,null),
  ('CHCA','chca-2-7','CHCA 2-7','CHCA 2',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,7,27,null),
  ('CHCA','chca-2-8','CHCA 2-8','CHCA 2',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,8,29,null),
  ('CHCA','chca-2-9','CHCA 2-9','CHCA 2',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,9,29,null),
  ('CHCA','chca-2-10','CHCA 2-10','CHCA 2',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,10,29,null),
  ('CHCA','chca-2-11','CHCA 2-11','CHCA 2',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,11,29,null),
  ('CHCA','chca-2-12','CHCA 2-12','CHCA 2',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,12,32,null),
  ('CHCA','chca-2-13','CHCA 2-13','CHCA 2',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,13,32,null),
  ('CHCA','chca-2-14','CHCA 2-14','CHCA 2',1.5,2,'DN32','DN32',25,10,14,32,null),
  ('CHCA','chca-2-15','CHCA 2-15','CHCA 2',1.5,2,'DN32','DN32',25,10,15,32,null),
  ('CHCA','chca-2-16','CHCA 2-16','CHCA 2',2.2,3,'DN32','DN32',25,10,16,38,null),
  ('CHCA','chca-2-17','CHCA 2-17','CHCA 2',2.2,3,'DN32','DN32',25,10,17,38,null),
  ('CHCA','chca-2-18','CHCA 2-18','CHCA 2',2.2,3,'DN32','DN32',25,10,18,38,null),
  ('CHCA','chca-2-19','CHCA 2-19','CHCA 2',2.2,3,'DN32','DN32',25,10,19,43,null),
  ('CHCA','chca-2-20','CHCA 2-20','CHCA 2',2.2,3,'DN32','DN32',25,10,20,43,null),
  ('CHCA','chca-2-21','CHCA 2-21','CHCA 2',2.2,3,'DN32','DN32',25,10,21,43,null),
  ('CHCA','chca-2-22','CHCA 2-22','CHCA 2',2.2,3,'DN32','DN32',25,10,22,43,null),
  ('CHCA','chca-2-23','CHCA 2-23','CHCA 2',3,4,'DN32','DN32',25,10,23,48,null),
  ('CHCA','chca-2-24','CHCA 2-24','CHCA 2',3,4,'DN32','DN32',25,10,24,48,null),
  ('CHCA','chca-2-25','CHCA 2-25','CHCA 2',3,4,'DN32','DN32',25,10,25,48,null),
  ('CHCA','chca-2-26','CHCA 2-26','CHCA 2',3,4,'DN32','DN32',25,10,26,48,null),
  ('CHCA','chca-3-1','CHCA 3-1','CHCA 3',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,1,23,null),
  ('CHCA','chca-3-2','CHCA 3-2','CHCA 3',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,2,23,null),
  ('CHCA','chca-3-3','CHCA 3-3','CHCA 3',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,3,23,null),
  ('CHCA','chca-3-4','CHCA 3-4','CHCA 3',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,4,24,null),
  ('CHCA','chca-3-5','CHCA 3-5','CHCA 3',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,5,24,null),
  ('CHCA','chca-3-6','CHCA 3-6','CHCA 3',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,6,26,null),
  ('CHCA','chca-3-7','CHCA 3-7','CHCA 3',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,7,26,null),
  ('CHCA','chca-3-8','CHCA 3-8','CHCA 3',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,8,27,null),
  ('CHCA','chca-3-9','CHCA 3-9','CHCA 3',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,9,27,null),
  ('CHCA','chca-3-10','CHCA 3-10','CHCA 3',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,10,28,null),
  ('CHCA','chca-3-11','CHCA 3-11','CHCA 3',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,11,30,null),
  ('CHCA','chca-3-12','CHCA 3-12','CHCA 3',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,12,30,null),
  ('CHCA','chca-3-13','CHCA 3-13','CHCA 3',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,13,32,null),
  ('CHCA','chca-3-14','CHCA 3-14','CHCA 3',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,14,32,null),
  ('CHCA','chca-3-15','CHCA 3-15','CHCA 3',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,15,32,null),
  ('CHCA','chca-3-16','CHCA 3-16','CHCA 3',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,16,36,null),
  ('CHCA','chca-3-17','CHCA 3-17','CHCA 3',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,17,36,null),
  ('CHCA','chca-3-18','CHCA 3-18','CHCA 3',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,18,37,null),
  ('CHCA','chca-3-19','CHCA 3-19','CHCA 3',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,19,37,null),
  ('CHCA','chca-3-20','CHCA 3-20','CHCA 3',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,20,40,null),
  ('CHCA','chca-3-21','CHCA 3-21','CHCA 3',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,21,40,null),
  ('CHCA','chca-3-22','CHCA 3-22','CHCA 3',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,22,42,null),
  ('CHCA','chca-3-23','CHCA 3-23','CHCA 3',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,23,42,null),
  ('CHCA','chca-3-24','CHCA 3-24','CHCA 3',2.2,3,'DN32','DN32',25,10,24,44,null),
  ('CHCA','chca-3-25','CHCA 3-25','CHCA 3',2.2,3,'DN32','DN32',25,10,25,44,null),
  ('CHCA','chca-3-26','CHCA 3-26','CHCA 3',2.2,3,'DN32','DN32',25,10,26,45,null),
  ('CHCA','chca-3-27','CHCA 3-27','CHCA 3',2.2,3,'DN32','DN32',25,10,27,45,null),
  ('CHCA','chca-3-28','CHCA 3-28','CHCA 3',2.2,3,'DN32','DN32',25,10,28,46,null),
  ('CHCA','chca-3-29','CHCA 3-29','CHCA 3',2.2,3,'DN32','DN32',25,10,29,46,null),
  ('CHCA','chca-3-30','CHCA 3-30','CHCA 3',3,4,'DN32','DN32',25,15,30,50,null),
  ('CHCA','chca-3-31','CHCA 3-31','CHCA 3',3,4,'DN32','DN32',25,15,31,50,null),
  ('CHCA','chca-3-32','CHCA 3-32','CHCA 3',3,4,'DN32','DN32',25,15,32,52,null),
  ('CHCA','chca-3-33','CHCA 3-33','CHCA 3',3,4,'DN32','DN32',25,15,33,52,null),
  ('CHCA','chca-3-34','CHCA 3-34','CHCA 3',3,4,'DN32','DN32',25,15,34,54,null),
  ('CHCA','chca-3-35','CHCA 3-35','CHCA 3',3,4,'DN32','DN32',25,15,35,54,null),
  ('CHCA','chca-3-36','CHCA 3-36','CHCA 3',3,4,'DN32','DN32',25,15,36,54,null),
  ('CHCA','chca-4-1','CHCA 4-1','CHCA 4',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,15,1,25,null),
  ('CHCA','chca-4-2','CHCA 4-2','CHCA 4',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,15,2,25,null),
  ('CHCA','chca-4-3','CHCA 4-3','CHCA 4',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,15,3,25,null),
  ('CHCA','chca-4-4','CHCA 4-4','CHCA 4',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,15,4,26,null),
  ('CHCA','chca-4-5','CHCA 4-5','CHCA 4',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,15,5,26,null),
  ('CHCA','chca-4-6','CHCA 4-6','CHCA 4',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,15,6,28,null),
  ('CHCA','chca-4-7','CHCA 4-7','CHCA 4',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,15,7,33,null),
  ('CHCA','chca-4-8','CHCA 4-8','CHCA 4',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,15,8,33,null),
  ('CHCA','chca-4-9','CHCA 4-9','CHCA 4',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,15,9,35,null),
  ('CHCA','chca-4-10','CHCA 4-10','CHCA 4',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,15,10,35,null),
  ('CHCA','chca-4-11','CHCA 4-11','CHCA 4',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,15,11,35,null),
  ('CHCA','chca-4-12','CHCA 4-12','CHCA 4',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,15,12,35,null),
  ('CHCA','chca-4-13','CHCA 4-13','CHCA 4',3,4,'DN32 (G1¼)','DN32 (G1¼)',25,15,13,38,null),
  ('CHCA','chca-4-14','CHCA 4-14','CHCA 4',3,4,'DN32 (G1¼)','DN32 (G1¼)',25,15,14,38,null),
  ('CHCA','chca-4-15','CHCA 4-15','CHCA 4',3,4,'DN32','DN32',25,15,15,38,null),
  ('CHCA','chca-4-16','CHCA 4-16','CHCA 4',3,4,'DN32','DN32',25,15,16,38,null),
  ('CHCA','chca-4-17','CHCA 4-17','CHCA 4',4,5.5,'DN32','DN32',25,15,17,48,null),
  ('CHCA','chca-4-18','CHCA 4-18','CHCA 4',4,5.5,'DN32','DN32',25,15,18,48,null),
  ('CHCA','chca-4-19','CHCA 4-19','CHCA 4',4,5.5,'DN32','DN32',25,15,19,48,null),
  ('CHCA','chca-4-20','CHCA 4-20','CHCA 4',4,5.5,'DN32','DN32',25,15,20,53,null),
  ('CHCA','chca-4-21','CHCA 4-21','CHCA 4',4,5.5,'DN32','DN32',25,15,21,53,null),
  ('CHCA','chca-4-22','CHCA 4-22','CHCA 4',4,5.5,'DN32','DN32',25,15,22,53,null),
  ('CHCA','chca-5-1','CHCA 5-1','CHCA 5',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,1,23,null),
  ('CHCA','chca-5-2','CHCA 5-2','CHCA 5',0.37,0.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,2,23,null),
  ('CHCA','chca-5-3','CHCA 5-3','CHCA 5',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,3,23,null),
  ('CHCA','chca-5-4','CHCA 5-4','CHCA 5',0.55,0.75,'DN32 (G1¼)','DN32 (G1¼)',25,10,4,25,null),
  ('CHCA','chca-5-5','CHCA 5-5','CHCA 5',0.75,1,'DN32 (G1¼)','DN32 (G1¼)',25,10,5,25,null),
  ('CHCA','chca-5-6','CHCA 5-6','CHCA 5',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,6,29,null),
  ('CHCA','chca-5-7','CHCA 5-7','CHCA 5',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,7,31,null),
  ('CHCA','chca-5-8','CHCA 5-8','CHCA 5',1.1,1.5,'DN32 (G1¼)','DN32 (G1¼)',25,10,8,32,null),
  ('CHCA','chca-5-9','CHCA 5-9','CHCA 5',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,9,38,null),
  ('CHCA','chca-5-10','CHCA 5-10','CHCA 5',1.5,2,'DN32 (G1¼)','DN32 (G1¼)',25,10,10,39,null),
  ('CHCA','chca-5-11','CHCA 5-11','CHCA 5',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,11,40,null),
  ('CHCA','chca-5-12','CHCA 5-12','CHCA 5',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,12,41,null),
  ('CHCA','chca-5-13','CHCA 5-13','CHCA 5',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,13,42,null),
  ('CHCA','chca-5-14','CHCA 5-14','CHCA 5',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,14,43,null),
  ('CHCA','chca-5-15','CHCA 5-15','CHCA 5',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,15,44,null),
  ('CHCA','chca-5-16','CHCA 5-16','CHCA 5',2.2,3,'DN32 (G1¼)','DN32 (G1¼)',25,10,16,45,null),
  ('CHCA','chca-5-17','CHCA 5-17','CHCA 5',3,4,'DN32 (G1¼)','DN32 (G1¼)',25,15,17,48,null),
  ('CHCA','chca-5-18','CHCA 5-18','CHCA 5',3,4,'DN32 (G1¼)','DN32 (G1¼)',25,15,18,48,null),
  ('CHCA','chca-5-19','CHCA 5-19','CHCA 5',3,4,'DN32 (G1¼)','DN32 (G1¼)',25,15,19,49,null),
  ('CHCA','chca-5-20','CHCA 5-20','CHCA 5',3,4,'DN32 (G1¼)','DN32 (G1¼)',25,15,20,49,null),
  ('CHCA','chca-5-21','CHCA 5-21','CHCA 5',4,5.5,'DN32 (G1¼)','DN32 (G1¼)',25,15,21,61,null),
  ('CHCA','chca-5-22','CHCA 5-22','CHCA 5',4,5.5,'DN32 (G1¼)','DN32 (G1¼)',25,15,22,61,null),
  ('CHCA','chca-5-23','CHCA 5-23','CHCA 5',4,5.5,'DN32','DN32',25,15,23,62,null),
  ('CHCA','chca-5-24','CHCA 5-24','CHCA 5',4,5.5,'DN32','DN32',25,15,24,62,null),
  ('CHCA','chca-5-25','CHCA 5-25','CHCA 5',4,5.5,'DN32','DN32',25,15,25,64,null),
  ('CHCA','chca-5-26','CHCA 5-26','CHCA 5',4,5.5,'DN32','DN32',25,15,26,64,null),
  ('CHCA','chca-5-27','CHCA 5-27','CHCA 5',4,5.5,'DN32','DN32',25,15,27,67,null),
  ('CHCA','chca-5-28','CHCA 5-28','CHCA 5',4,5.5,'DN32','DN32',25,15,28,67,null),
  ('CHCA','chca-5-29','CHCA 5-29','CHCA 5',4,5.5,'DN32','DN32',25,15,29,67,null),
  ('CHCA','chca-5-30','CHCA 5-30','CHCA 5',5.5,7.5,'DN32','DN32',25,15,30,82,null),
  ('CHCA','chca-5-31','CHCA 5-31','CHCA 5',5.5,7.5,'DN32','DN32',25,15,31,82,null),
  ('CHCA','chca-5-32','CHCA 5-32','CHCA 5',5.5,7.5,'DN32','DN32',25,15,32,82,null),
  ('CHCA','chca-5-33','CHCA 5-33','CHCA 5',5.5,7.5,'DN32','DN32',25,15,33,85,null),
  ('CHCA','chca-5-34','CHCA 5-34','CHCA 5',5.5,7.5,'DN32','DN32',25,15,34,85,null),
  ('CHCA','chca-5-35','CHCA 5-35','CHCA 5',5.5,7.5,'DN32','DN32',25,15,35,85,null),
  ('CHCA','chca-5-36','CHCA 5-36','CHCA 5',5.5,7.5,'DN32','DN32',25,15,36,85,null),
  ('CHCA','chca-8-1','CHCA 8-1','CHCA 8',0.37,0.5,'DN40 (G1½)','DN40 (G1½)',16,8,1,38,null),
  ('CHCA','chca-8-2','CHCA 8-2','CHCA 8',0.75,1,'DN40 (G1½)','DN40 (G1½)',16,8,2,40,null),
  ('CHCA','chca-8-3','CHCA 8-3','CHCA 8',1.1,1.5,'DN40 (G1½)','DN40 (G1½)',16,8,3,43,null),
  ('CHCA','chca-8-4','CHCA 8-4','CHCA 8',1.5,2,'DN40 (G1½)','DN40 (G1½)',16,8,4,50,null),
  ('CHCA','chca-8-5','CHCA 8-5','CHCA 8',2.2,3,'DN40 (G1½)','DN40 (G1½)',16,8,5,53,null),
  ('CHCA','chca-8-6','CHCA 8-6','CHCA 8',2.2,3,'DN40 (G1½)','DN40 (G1½)',16,8,6,55,null),
  ('CHCA','chca-8-7','CHCA 8-7','CHCA 8',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,7,60,null),
  ('CHCA','chca-8-8','CHCA 8-8','CHCA 8',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,8,61,null),
  ('CHCA','chca-8-9','CHCA 8-9','CHCA 8',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,9,63,null),
  ('CHCA','chca-8-10','CHCA 8-10','CHCA 8',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,10,65,null),
  ('CHCA','chca-8-11','CHCA 8-11','CHCA 8',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,11,68,null),
  ('CHCA','chca-8-12','CHCA 8-12','CHCA 8',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,12,68,null),
  ('CHCA','chca-8-13','CHCA 8-13','CHCA 8',5.5,7.5,'DN40','DN40',16,10,13,98,null),
  ('CHCA','chca-8-14','CHCA 8-14','CHCA 8',5.5,7.5,'DN40','DN40',16,10,14,98,null),
  ('CHCA','chca-8-15','CHCA 8-15','CHCA 8',5.5,7.5,'DN40','DN40',16,10,15,100,null),
  ('CHCA','chca-8-16','CHCA 8-16','CHCA 8',5.5,7.5,'DN40','DN40',16,10,16,100,null),
  ('CHCA','chca-8-17','CHCA 8-17','CHCA 8',7.5,10,'DN40','DN40',22,10,17,125,null),
  ('CHCA','chca-8-18','CHCA 8-18','CHCA 8',7.5,10,'DN40','DN40',22,10,18,125,null),
  ('CHCA','chca-8-19','CHCA 8-19','CHCA 8',7.5,10,'DN40','DN40',22,10,19,128,null),
  ('CHCA','chca-8-20','CHCA 8-20','CHCA 8',7.5,10,'DN40','DN40',22,10,20,128,null),
  ('CHCA','chca-8-21','CHCA 8-21','CHCA 8',7.5,10,'DN40','DN40',22,10,21,130,null),
  ('CHCA','chca-8-22','CHCA 8-22','CHCA 8',7.5,10,'DN40','DN40',22,10,22,130,null),
  ('CHCA','chca-10-1','CHCA 10-1','CHCA 10',0.37,0.5,'DN40 (G1½)','DN40 (G1½)',16,8,1,38,null),
  ('CHCA','chca-10-2','CHCA 10-2','CHCA 10',0.75,1,'DN40 (G1½)','DN40 (G1½)',16,8,2,40,null),
  ('CHCA','chca-10-3','CHCA 10-3','CHCA 10',1.1,1.5,'DN40 (G1½)','DN40 (G1½)',16,8,3,43,null),
  ('CHCA','chca-10-4','CHCA 10-4','CHCA 10',1.5,2,'DN40 (G1½)','DN40 (G1½)',16,8,4,50,null),
  ('CHCA','chca-10-5','CHCA 10-5','CHCA 10',2.2,3,'DN40 (G1½)','DN40 (G1½)',16,8,5,53,null),
  ('CHCA','chca-10-6','CHCA 10-6','CHCA 10',2.2,3,'DN40 (G1½)','DN40 (G1½)',16,8,6,55,null),
  ('CHCA','chca-10-7','CHCA 10-7','CHCA 10',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,7,60,null),
  ('CHCA','chca-10-8','CHCA 10-8','CHCA 10',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,8,61,null),
  ('CHCA','chca-10-9','CHCA 10-9','CHCA 10',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,9,63,null),
  ('CHCA','chca-10-10','CHCA 10-10','CHCA 10',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,10,65,null),
  ('CHCA','chca-10-11','CHCA 10-11','CHCA 10',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,11,68,null),
  ('CHCA','chca-10-12','CHCA 10-12','CHCA 10',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,12,68,null),
  ('CHCA','chca-10-13','CHCA 10-13','CHCA 10',5.5,7.5,'DN40','DN40',16,10,13,98,null),
  ('CHCA','chca-10-14','CHCA 10-14','CHCA 10',5.5,7.5,'DN40','DN40',16,10,14,98,null),
  ('CHCA','chca-10-15','CHCA 10-15','CHCA 10',5.5,7.5,'DN40','DN40',16,10,15,100,null),
  ('CHCA','chca-10-16','CHCA 10-16','CHCA 10',5.5,7.5,'DN40','DN40',16,10,16,100,null),
  ('CHCA','chca-10-17','CHCA 10-17','CHCA 10',7.5,10,'DN40','DN40',22,10,17,125,null),
  ('CHCA','chca-10-18','CHCA 10-18','CHCA 10',7.5,10,'DN40','DN40',22,10,18,125,null),
  ('CHCA','chca-10-19','CHCA 10-19','CHCA 10',7.5,10,'DN40','DN40',22,10,19,128,null),
  ('CHCA','chca-10-20','CHCA 10-20','CHCA 10',7.5,10,'DN40','DN40',22,10,20,128,null),
  ('CHCA','chca-10-21','CHCA 10-21','CHCA 10',7.5,10,'DN40','DN40',22,10,21,130,null),
  ('CHCA','chca-10-22','CHCA 10-22','CHCA 10',7.5,10,'DN40','DN40',22,10,22,130,null),
  ('CHCA','chca-15-1','CHCA 15-1','CHCA 15',1.1,1.5,'DN50','DN50',16,8,1,45,null),
  ('CHCA','chca-15-2','CHCA 15-2','CHCA 15',2.2,3,'DN50','DN50',16,8,2,50,null),
  ('CHCA','chca-15-3','CHCA 15-3','CHCA 15',3,4,'DN50','DN50',16,8,3,55,null),
  ('CHCA','chca-15-4','CHCA 15-4','CHCA 15',4,5.5,'DN50','DN50',16,10,4,60,null),
  ('CHCA','chca-15-5','CHCA 15-5','CHCA 15',4,5.5,'DN50','DN50',16,10,5,63,null),
  ('CHCA','chca-15-6','CHCA 15-6','CHCA 15',5.5,7.5,'DN50','DN50',16,10,6,93,null),
  ('CHCA','chca-15-7','CHCA 15-7','CHCA 15',5.5,7.5,'DN50','DN50',16,10,7,97,null),
  ('CHCA','chca-15-8','CHCA 15-8','CHCA 15',7.5,10,'DN50','DN50',16,10,8,100,null),
  ('CHCA','chca-15-9','CHCA 15-9','CHCA 15',7.5,10,'DN50','DN50',16,10,9,102,null),
  ('CHCA','chca-15-10','CHCA 15-10','CHCA 15',11,15,'DN50','DN50',16,10,10,145,null),
  ('CHCA','chca-15-11','CHCA 15-11','CHCA 15',11,15,'DN50','DN50',25,10,11,150,null),
  ('CHCA','chca-15-12','CHCA 15-12','CHCA 15',11,15,'DN50','DN50',25,10,12,150,null),
  ('CHCA','chca-15-13','CHCA 15-13','CHCA 15',11,15,'DN50','DN50',25,10,13,152,null),
  ('CHCA','chca-15-14','CHCA 15-14','CHCA 15',11,15,'DN50','DN50',25,10,14,152,null),
  ('CHCA','chca-15-15','CHCA 15-15','CHCA 15',15,20,'DN50','DN50',25,10,15,153,null),
  ('CHCA','chca-15-16','CHCA 15-16','CHCA 15',15,20,'DN50','DN50',25,10,16,153,null),
  ('CHCA','chca-15-17','CHCA 15-17','CHCA 15',15,20,'DN50','DN50',25,10,17,165,null),
  ('CHCA','chca-16-1','CHCA 16-1','CHCA 16',1.1,1.5,'DN50','DN50',16,8,1,45,null),
  ('CHCA','chca-16-2','CHCA 16-2','CHCA 16',2.2,3,'DN50','DN50',16,8,2,50,null),
  ('CHCA','chca-16-3','CHCA 16-3','CHCA 16',3,4,'DN50','DN50',16,8,3,55,null),
  ('CHCA','chca-16-4','CHCA 16-4','CHCA 16',4,5.5,'DN50','DN50',16,10,4,60,null),
  ('CHCA','chca-16-5','CHCA 16-5','CHCA 16',4,5.5,'DN50','DN50',16,10,5,63,null),
  ('CHCA','chca-16-6','CHCA 16-6','CHCA 16',5.5,7.5,'DN50','DN50',16,10,6,93,null),
  ('CHCA','chca-16-7','CHCA 16-7','CHCA 16',5.5,7.5,'DN50','DN50',16,10,7,97,null),
  ('CHCA','chca-16-8','CHCA 16-8','CHCA 16',7.5,10,'DN50','DN50',16,10,8,100,null),
  ('CHCA','chca-16-9','CHCA 16-9','CHCA 16',7.5,10,'DN50','DN50',16,10,9,102,null),
  ('CHCA','chca-16-10','CHCA 16-10','CHCA 16',11,15,'DN50','DN50',16,10,10,145,null),
  ('CHCA','chca-16-11','CHCA 16-11','CHCA 16',11,15,'DN50','DN50',25,10,11,150,null),
  ('CHCA','chca-16-12','CHCA 16-12','CHCA 16',11,15,'DN50','DN50',25,10,12,150,null),
  ('CHCA','chca-16-13','CHCA 16-13','CHCA 16',11,15,'DN50','DN50',25,10,13,152,null),
  ('CHCA','chca-16-14','CHCA 16-14','CHCA 16',11,15,'DN50','DN50',25,10,14,152,null),
  ('CHCA','chca-16-15','CHCA 16-15','CHCA 16',15,20,'DN50','DN50',25,10,15,153,null),
  ('CHCA','chca-16-16','CHCA 16-16','CHCA 16',15,20,'DN50','DN50',25,10,16,153,null),
  ('CHCA','chca-16-17','CHCA 16-17','CHCA 16',15,20,'DN50','DN50',25,10,17,165,null),
  ('CHCA','chca-20-1','CHCA 20-1','CHCA 20',1.1,1.5,'DN50','DN50',16,8,1,45,null),
  ('CHCA','chca-20-2','CHCA 20-2','CHCA 20',2.2,3,'DN50','DN50',16,8,2,50,null),
  ('CHCA','chca-20-3','CHCA 20-3','CHCA 20',4,5.5,'DN50','DN50',16,8,3,60,null),
  ('CHCA','chca-20-4','CHCA 20-4','CHCA 20',5.5,7.5,'DN50','DN50',16,10,4,85,null),
  ('CHCA','chca-20-5','CHCA 20-5','CHCA 20',5.5,7.5,'DN50','DN50',16,10,5,88,null),
  ('CHCA','chca-20-6','CHCA 20-6','CHCA 20',7.5,10,'DN50','DN50',16,10,6,92,null),
  ('CHCA','chca-20-7','CHCA 20-7','CHCA 20',7.5,10,'DN50','DN50',16,10,7,95,null),
  ('CHCA','chca-20-8','CHCA 20-8','CHCA 20',11,15,'DN50','DN50',16,10,8,135,null),
  ('CHCA','chca-20-9','CHCA 20-9','CHCA 20',11,15,'DN50','DN50',16,10,9,141,null),
  ('CHCA','chca-20-10','CHCA 20-10','CHCA 20',11,15,'DN50','DN50',16,10,10,141,null),
  ('CHCA','chca-20-11','CHCA 20-11','CHCA 20',15,20,'DN50','DN50',25,10,11,148,null),
  ('CHCA','chca-20-12','CHCA 20-12','CHCA 20',15,20,'DN50','DN50',25,10,12,148,null),
  ('CHCA','chca-20-13','CHCA 20-13','CHCA 20',15,20,'DN50','DN50',25,10,13,153,null),
  ('CHCA','chca-20-14','CHCA 20-14','CHCA 20',15,20,'DN50','DN50',25,10,14,153,null),
  ('CHCA','chca-20-15','CHCA 20-15','CHCA 20',18.5,25,'DN50','DN50',25,10,15,173,null),
  ('CHCA','chca-20-16','CHCA 20-16','CHCA 20',18.5,25,'DN50','DN50',25,10,16,173,null),
  ('CHCA','chca-20-17','CHCA 20-17','CHCA 20',18.5,25,'DN50','DN50',25,10,17,176,null),
  ('CHCA','chca-32-1-1','CHCA 32-1-1','CHCA 32',1.5,2,'DN65','DN65',16,4,1,62,null),
  ('CHCA','chca-32-1','CHCA 32-1','CHCA 32',2.2,3,'DN65','DN65',16,4,1,63,null),
  ('CHCA','chca-32-2-2','CHCA 32-2-2','CHCA 32',3,4,'DN65','DN65',16,4,2,77,null),
  ('CHCA','chca-32-2','CHCA 32-2','CHCA 32',4,5.5,'DN65','DN65',16,4,2,88,null),
  ('CHCA','chca-32-3-2','CHCA 32-3-2','CHCA 32',4,5.5,'DN65','DN65',16,4,3,107,null),
  ('CHCA','chca-32-3','CHCA 32-3','CHCA 32',5.5,7.5,'DN65','DN65',16,4,3,107,null),
  ('CHCA','chca-32-4-2','CHCA 32-4-2','CHCA 32',7.5,10,'DN65','DN65',16,4,4,119,null),
  ('CHCA','chca-32-4','CHCA 32-4','CHCA 32',7.5,10,'DN65','DN65',16,4,4,120,null),
  ('CHCA','chca-32-5-2','CHCA 32-5-2','CHCA 32',11,15,'DN65','DN65',16,10,5,173,null),
  ('CHCA','chca-32-5','CHCA 32-5','CHCA 32',11,15,'DN65','DN65',16,10,5,174,null),
  ('CHCA','chca-32-6-2','CHCA 32-6-2','CHCA 32',11,15,'DN65','DN65',16,10,6,180,null),
  ('CHCA','chca-32-6','CHCA 32-6','CHCA 32',11,15,'DN65','DN65',16,10,6,181,null),
  ('CHCA','chca-32-7-2','CHCA 32-7-2','CHCA 32',15,20,'DN65','DN65',16,10,7,210,null),
  ('CHCA','chca-32-7','CHCA 32-7','CHCA 32',15,20,'DN65','DN65',16,10,7,211,null),
  ('CHCA','chca-32-8-2','CHCA 32-8-2','CHCA 32',15,20,'DN65','DN65',25,10,8,213,null),
  ('CHCA','chca-32-8','CHCA 32-8','CHCA 32',15,20,'DN65','DN65',25,10,8,214,null),
  ('CHCA','chca-32-9-2','CHCA 32-9-2','CHCA 32',18.5,25,'DN65','DN65',25,10,9,230,null),
  ('CHCA','chca-32-9','CHCA 32-9','CHCA 32',18.5,25,'DN65','DN65',25,10,9,230,null),
  ('CHCA','chca-32-10-2','CHCA 32-10-2','CHCA 32',18.5,25,'DN65','DN65',25,10,10,235,null),
  ('CHCA','chca-32-10','CHCA 32-10','CHCA 32',18.5,25,'DN65','DN65',25,10,10,236,null),
  ('CHCA','chca-32-11-2','CHCA 32-11-2','CHCA 32',22,30,'DN65','DN65',25,15,11,275,null),
  ('CHCA','chca-32-11','CHCA 32-11','CHCA 32',22,30,'DN65','DN65',25,15,11,276,null),
  ('CHCA','chca-32-12-2','CHCA 32-12-2','CHCA 32',22,30,'DN65','DN65',25,15,12,280,null),
  ('CHCA','chca-32-12','CHCA 32-12','CHCA 32',22,30,'DN65','DN65',25,15,12,281,null),
  ('CHCA','chca-32-13-2','CHCA 32-13-2','CHCA 32',30,40,'DN65','DN65',30,15,13,400,null),
  ('CHCA','chca-32-13','CHCA 32-13','CHCA 32',30,40,'DN65','DN65',30,15,13,400,null),
  ('CHCA','chca-32-14-2','CHCA 32-14-2','CHCA 32',30,40,'DN65','DN65',30,15,14,405,null),
  ('CHCA','chca-32-14','CHCA 32-14','CHCA 32',30,40,'DN65','DN65',30,15,14,405,null),
  ('CHCA','chca-45-1-1','CHCA 45-1-1','CHCA 45',3,4,'DN80','DN80',16,4,1,86,null),
  ('CHCA','chca-45-1','CHCA 45-1','CHCA 45',4,5.5,'DN80','DN80',16,4,1,86,null),
  ('CHCA','chca-45-2-2','CHCA 45-2-2','CHCA 45',5.5,7.5,'DN80','DN80',16,4,2,102,null),
  ('CHCA','chca-45-2','CHCA 45-2','CHCA 45',7.5,10,'DN80','DN80',16,4,2,102,null),
  ('CHCA','chca-45-3-2','CHCA 45-3-2','CHCA 45',11,15,'DN80','DN80',16,10,3,175,null),
  ('CHCA','chca-45-3','CHCA 45-3','CHCA 45',11,15,'DN80','DN80',16,10,3,175,null),
  ('CHCA','chca-45-4-2','CHCA 45-4-2','CHCA 45',15,20,'DN80','DN80',16,10,4,187,null),
  ('CHCA','chca-45-4','CHCA 45-4','CHCA 45',15,20,'DN80','DN80',16,10,4,187,null),
  ('CHCA','chca-45-5-2','CHCA 45-5-2','CHCA 45',18.5,25,'DN80','DN80',16,10,5,208,null),
  ('CHCA','chca-45-5','CHCA 45-5','CHCA 45',18.5,25,'DN80','DN80',16,10,5,208,null),
  ('CHCA','chca-45-6-2','CHCA 45-6-2','CHCA 45',22,30,'DN80','DN80',25,15,6,251,null),
  ('CHCA','chca-45-6','CHCA 45-6','CHCA 45',22,30,'DN80','DN80',25,15,6,251,null),
  ('CHCA','chca-45-7-2','CHCA 45-7-2','CHCA 45',30,40,'DN80','DN80',25,15,7,315,null),
  ('CHCA','chca-45-7','CHCA 45-7','CHCA 45',30,40,'DN80','DN80',25,15,7,315,null),
  ('CHCA','chca-45-8-2','CHCA 45-8-2','CHCA 45',30,40,'DN80','DN80',25,15,8,319,null),
  ('CHCA','chca-45-8','CHCA 45-8','CHCA 45',30,40,'DN80','DN80',25,15,8,319,null),
  ('CHCA','chca-45-9-2','CHCA 45-9-2','CHCA 45',30,40,'DN80','DN80',25,15,9,323,null),
  ('CHCA','chca-45-9','CHCA 45-9','CHCA 45',37,50,'DN80','DN80',25,15,9,323,null),
  ('CHCA','chca-45-10-2','CHCA 45-10-2','CHCA 45',37,50,'DN80','DN80',33,15,10,347,null),
  ('CHCA','chca-45-10','CHCA 45-10','CHCA 45',37,50,'DN80','DN80',33,15,10,347,null),
  ('CHCA','chca-45-11-2','CHCA 45-11-2','CHCA 45',45,60,'DN80','DN80',33,15,11,413,null),
  ('CHCA','chca-45-11','CHCA 45-11','CHCA 45',45,60,'DN80','DN80',33,15,11,413,null),
  ('CHCA','chca-45-12-2','CHCA 45-12-2','CHCA 45',45,60,'DN80','DN80',33,15,12,417,null),
  ('CHCA','chca-45-12','CHCA 45-12','CHCA 45',45,60,'DN80','DN80',33,15,12,417,null),
  ('CHCA','chca-45-13-2','CHCA 45-13-2','CHCA 45',45,60,'DN80','DN80',33,15,13,421,null),
  ('CHCA','chca-64-1-1','CHCA 64-1-1','CHCA 64',4,5.5,'DN100','DN100',16,4,1,105,null),
  ('CHCA','chca-64-1','CHCA 64-1','CHCA 64',5.5,7.5,'DN100','DN100',16,4,1,110,null),
  ('CHCA','chca-64-2-2','CHCA 64-2-2','CHCA 64',7.5,10,'DN100','DN100',16,4,2,120,null),
  ('CHCA','chca-64-2-1','CHCA 64-2-1','CHCA 64',11,15,'DN100','DN100',16,10,2,155,null),
  ('CHCA','chca-64-2','CHCA 64-2','CHCA 64',11,15,'DN100','DN100',16,10,2,155,null),
  ('CHCA','chca-64-3-2','CHCA 64-3-2','CHCA 64',15,20,'DN100','DN100',16,10,3,195,null),
  ('CHCA','chca-64-3-1','CHCA 64-3-1','CHCA 64',15,20,'DN100','DN100',16,10,3,195,null),
  ('CHCA','chca-64-3','CHCA 64-3','CHCA 64',18.5,25,'DN100','DN100',16,10,3,205,null),
  ('CHCA','chca-64-4-2','CHCA 64-4-2','CHCA 64',18.5,25,'DN100','DN100',16,10,4,208,null),
  ('CHCA','chca-64-4-1','CHCA 64-4-1','CHCA 64',22,30,'DN100','DN100',16,15,4,260,null),
  ('CHCA','chca-64-4','CHCA 64-4','CHCA 64',22,30,'DN100','DN100',16,15,4,260,null),
  ('CHCA','chca-64-5-2','CHCA 64-5-2','CHCA 64',30,40,'DN100','DN100',16,15,5,345,null),
  ('CHCA','chca-64-5-1','CHCA 64-5-1','CHCA 64',30,40,'DN100','DN100',16,15,5,345,null),
  ('CHCA','chca-64-5','CHCA 64-5','CHCA 64',30,40,'DN100','DN100',16,15,5,345,null),
  ('CHCA','chca-64-6-2','CHCA 64-6-2','CHCA 64',30,40,'DN100','DN100',25,15,6,350,null),
  ('CHCA','chca-64-6-1','CHCA 64-6-1','CHCA 64',37,50,'DN100','DN100',25,15,6,370,null),
  ('CHCA','chca-64-6','CHCA 64-6','CHCA 64',37,50,'DN100','DN100',25,15,6,370,null),
  ('CHCA','chca-64-7-2','CHCA 64-7-2','CHCA 64',37,50,'DN100','DN100',25,15,7,375,null),
  ('CHCA','chca-64-7-1','CHCA 64-7-1','CHCA 64',37,50,'DN100','DN100',25,15,7,375,null),
  ('CHCA','chca-64-7','CHCA 64-7','CHCA 64',45,60,'DN100','DN100',25,15,7,435,null),
  ('CHCA','chca-64-8-2','CHCA 64-8-2','CHCA 64',45,60,'DN100','DN100',25,15,8,440,null),
  ('CHCA','chca-64-8-1','CHCA 64-8-1','CHCA 64',45,60,'DN100','DN100',25,15,8,440,null),
  ('CHCA','chca-90-1-1','CHCA 90-1-1','CHCA 90',5.5,7.5,'DN100','DN100',16,4,1,120,null),
  ('CHCA','chca-90-1','CHCA 90-1','CHCA 90',7.5,10,'DN100','DN100',16,4,1,122,null),
  ('CHCA','chca-90-2-2','CHCA 90-2-2','CHCA 90',11,15,'DN100','DN100',16,10,2,165,null),
  ('CHCA','chca-90-2','CHCA 90-2','CHCA 90',15,20,'DN100','DN100',16,10,2,198,null),
  ('CHCA','chca-90-3-2','CHCA 90-3-2','CHCA 90',18.5,25,'DN100','DN100',16,10,3,212,null),
  ('CHCA','chca-90-3','CHCA 90-3','CHCA 90',22,30,'DN100','DN100',16,15,3,265,null),
  ('CHCA','chca-90-4-2','CHCA 90-4-2','CHCA 90',30,40,'DN100','DN100',16,15,4,348,null),
  ('CHCA','chca-90-4','CHCA 90-4','CHCA 90',30,40,'DN100','DN100',16,15,4,348,null),
  ('CHCA','chca-90-5-2','CHCA 90-5-2','CHCA 90',37,50,'DN100','DN100',25,15,5,375,null),
  ('CHCA','chca-90-5','CHCA 90-5','CHCA 90',37,50,'DN100','DN100',25,15,5,375,null),
  ('CHCA','chca-90-6-2','CHCA 90-6-2','CHCA 90',45,60,'DN100','DN100',25,15,6,438,null),
  ('CHCA','chca-90-6','CHCA 90-6','CHCA 90',45,60,'DN100','DN100',25,15,6,438,null),
  ('CHCA','chca-120-1','CHCA 120-1','CHCA 120',11,15,'DN150','DN150',20,15,1,230,null),
  ('CHCA','chca-120-2-2','CHCA 120-2-2','CHCA 120',15,25,'DN150','DN150',20,15,2,250,null),
  ('CHCA','chca-120-2-1','CHCA 120-2-1','CHCA 120',18.5,25,'DN150','DN150',20,15,2,250,null),
  ('CHCA','chca-120-2','CHCA 120-2','CHCA 120',22,30,'DN150','DN150',20,15,2,285,null),
  ('CHCA','chca-120-3-2','CHCA 120-3-2','CHCA 120',30,40,'DN150','DN150',20,15,3,360,null),
  ('CHCA','chca-120-3-1','CHCA 120-3-1','CHCA 120',30,40,'DN150','DN150',20,15,3,360,null),
  ('CHCA','chca-120-3','CHCA 120-3','CHCA 120',30,40,'DN150','DN150',20,15,3,360,null),
  ('CHCA','chca-120-4-2','CHCA 120-4-2','CHCA 120',37,50,'DN150','DN150',20,15,4,400,null),
  ('CHCA','chca-120-4-1','CHCA 120-4-1','CHCA 120',37,50,'DN150','DN150',20,15,4,400,null),
  ('CHCA','chca-120-4','CHCA 120-4','CHCA 120',45,60,'DN150','DN150',20,15,4,450,null),
  ('CHCA','chca-120-5-2','CHCA 120-5-2','CHCA 120',45,60,'DN150','DN150',20,15,5,470,null),
  ('CHCA','chca-120-5-1','CHCA 120-5-1','CHCA 120',45,60,'DN150','DN150',20,15,5,470,null),
  ('CHCA','chca-120-5','CHCA 120-5','CHCA 120',55,75,'DN150','DN150',20,15,5,555,null),
  ('CHCA','chca-120-6-2','CHCA 120-6-2','CHCA 120',55,75,'DN150','DN150',20,15,6,585,null),
  ('CHCA','chca-120-6-1','CHCA 120-6-1','CHCA 120',55,75,'DN150','DN150',20,15,6,585,null),
  ('CHCA','chca-120-6','CHCA 120-6','CHCA 120',75,100,'DN150','DN150',20,15,6,685,null),
  ('CHCA','chca-120-7-2','CHCA 120-7-2','CHCA 120',75,100,'DN150','DN150',20,15,7,715,null),
  ('CHCA','chca-120-7-1','CHCA 120-7-1','CHCA 120',75,100,'DN150','DN150',20,15,7,715,null),
  ('CHCA','chca-120-7','CHCA 120-7','CHCA 120',75,100,'DN150','DN150',20,15,7,715,null),
  ('CHCA','chca-150-1-1','CHCA 150-1-1','CHCA 150',11,15,'DN150','DN150',20,15,1,230,null),
  ('CHCA','chca-150-1','CHCA 150-1','CHCA 150',15,20,'DN150','DN150',20,15,1,235,null),
  ('CHCA','chca-150-2-2','CHCA 150-2-2','CHCA 150',22,30,'DN150','DN150',20,15,2,295,null),
  ('CHCA','chca-150-2-1','CHCA 150-2-1','CHCA 150',22,30,'DN150','DN150',20,15,2,295,null),
  ('CHCA','chca-150-2','CHCA 150-2','CHCA 150',30,40,'DN150','DN150',20,15,2,335,null),
  ('CHCA','chca-150-3-2','CHCA 150-3-2','CHCA 150',30,40,'DN150','DN150',20,15,3,360,null),
  ('CHCA','chca-150-3-1','CHCA 150-3-1','CHCA 150',37,50,'DN150','DN150',20,15,3,385,null),
  ('CHCA','chca-150-3','CHCA 150-3','CHCA 150',37,50,'DN150','DN150',20,15,3,385,null),
  ('CHCA','chca-150-4-2','CHCA 150-4-2','CHCA 150',45,60,'DN150','DN150',20,15,4,460,null),
  ('CHCA','chca-150-4-1','CHCA 150-4-1','CHCA 150',45,60,'DN150','DN150',20,15,4,460,null),
  ('CHCA','chca-150-4','CHCA 150-4','CHCA 150',55,75,'DN150','DN150',20,15,4,545,null),
  ('CHCA','chca-150-5-2','CHCA 150-5-2','CHCA 150',55,75,'DN150','DN150',20,15,5,570,null),
  ('CHCA','chca-150-5-1','CHCA 150-5-1','CHCA 150',75,100,'DN150','DN150',20,15,5,670,null),
  ('CHCA','chca-150-5','CHCA 150-5','CHCA 150',75,100,'DN150','DN150',20,15,5,670,null),
  ('CHCA','chca-150-6-2','CHCA 150-6-2','CHCA 150',75,100,'DN150','DN150',20,15,6,700,null),
  ('CHCA','chca-150-6-1','CHCA 150-6-1','CHCA 150',75,100,'DN150','DN150',20,15,6,700,null),
  ('CHCA','chca-150-6','CHCA 150-6','CHCA 150',75,100,'DN150','DN150',20,15,6,700,null),
  ('CHCA','chca-200-1-0-1','CHCA 200-1-0-1','CHCA 200',18.5,25,'DN150','DN150',20,15,1,311,null),
  ('CHCA','chca-200-1-1','CHCA 200-1-1','CHCA 200',22,30,'DN150','DN150',20,15,1,347,null),
  ('CHCA','chca-200-1','CHCA 200-1','CHCA 200',30,40,'DN150','DN150',20,15,1,403,null),
  ('CHCA','chca-200-2-0-2','CHCA 200-2-0-2','CHCA 200',37,50,'DN150','DN150',20,15,2,447,null),
  ('CHCA','chca-200-2-2','CHCA 200-2-2','CHCA 200',45,60,'DN150','DN150',20,15,2,504,null),
  ('CHCA','chca-200-2-1','CHCA 200-2-1','CHCA 200',55,75,'DN150','DN150',20,15,2,595,null),
  ('CHCA','chca-200-2','CHCA 200-2','CHCA 200',55,75,'DN150','DN150',20,15,2,595,null),
  ('CHCA','chca-200-3-0-2','CHCA 200-3-0-2','CHCA 200',75,100,'DN150','DN150',20,15,3,748,null),
  ('CHCA','chca-200-3-1-1','CHCA 200-3-1-1','CHCA 200',75,100,'DN150','DN150',20,15,3,748,null),
  ('CHCA','chca-200-3-2','CHCA 200-3-2','CHCA 200',75,100,'DN150','DN150',20,15,3,748,null),
  ('CHCA','chca-200-3-0-1','CHCA 200-3-0-1','CHCA 200',75,100,'DN150','DN150',20,15,3,748,null),
  ('CHCA','chca-200-3-1','CHCA 200-3-1','CHCA 200',75,100,'DN150','DN150',20,15,3,748,null),
  ('CHCA','chca-200-3','CHCA 200-3','CHCA 200',90,125,'DN150','DN150',20,15,3,817,null),
  ('CHCA','chca-200-4-0-2','CHCA 200-4-0-2','CHCA 200',90,125,'DN150','DN150',20,15,4,830,null),
  ('CHCA','chca-200-4-2','CHCA 200-4-2','CHCA 200',110,150,'DN150','DN150',20,15,4,1180,null),
  ('CHCA','chca-200-4-1','CHCA 200-4-1','CHCA 200',110,150,'DN150','DN150',20,15,4,1180,null),
  ('CHCA','chca-200-4','CHCA 200-4','CHCA 200',110,150,'DN150','DN150',20,15,4,1180,null),
  ('CHCA','chca-320-1-1','CHCA 320-1-1','CHCA 320',30,40,'DN150','DN150',10,6,1,null,null),
  ('CHCA','chca-320-1','CHCA 320-1','CHCA 320',45,60,'DN150','DN150',10,5,1,null,null),
  ('CHCA','chca-320-2-2','CHCA 320-2-2','CHCA 320',55,75,'DN150','DN150',10,2,2,null,null),
  ('CHCA','chca-320-2-1','CHCA 320-2-1','CHCA 320',75,100,'DN150','DN150',10,1,2,null,null),
  ('CHCA','chca-320-2','CHCA 320-2','CHCA 320',90,125,'DN150','DN150',10,null,2,null,null),
  ('CHCA','chca-320-3-2','CHCA 320-3-2','CHCA 320',110,150,'DN150','DN150',16,3,3,null,null),
  ('CHCA','chca-320-3-1','CHCA 320-3-1','CHCA 320',110,150,'DN150','DN150',16,2,3,null,null),
  ('MOVITEK','movitek-10-1','Movitek 10-1','Movitek 10',0.37,0.5,'DN40 (G1½)','DN40 (G1½)',16,8,1,38,null),
  ('MOVITEK','movitek-10-2','Movitek 10-2','Movitek 10',0.75,1,'DN40 (G1½)','DN40 (G1½)',16,8,2,40,null),
  ('MOVITEK','movitek-10-3','Movitek 10-3','Movitek 10',1.1,1.5,'DN40 (G1½)','DN40 (G1½)',16,8,3,43,null),
  ('MOVITEK','movitek-10-4','Movitek 10-4','Movitek 10',1.5,2,'DN40 (G1½)','DN40 (G1½)',16,8,4,50,null),
  ('MOVITEK','movitek-10-5','Movitek 10-5','Movitek 10',2.2,3,'DN40 (G1½)','DN40 (G1½)',16,8,5,53,null),
  ('MOVITEK','movitek-10-6','Movitek 10-6','Movitek 10',2.2,3,'DN40 (G1½)','DN40 (G1½)',16,8,6,55,null),
  ('MOVITEK','movitek-10-7','Movitek 10-7','Movitek 10',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,7,60,null),
  ('MOVITEK','movitek-10-8','Movitek 10-8','Movitek 10',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,8,61,null),
  ('MOVITEK','movitek-10-9','Movitek 10-9','Movitek 10',3,4,'DN40 (G1½)','DN40 (G1½)',16,10,9,63,null),
  ('MOVITEK','movitek-10-10','Movitek 10-10','Movitek 10',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,10,65,null),
  ('MOVITEK','movitek-10-11','Movitek 10-11','Movitek 10',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,11,68,null),
  ('MOVITEK','movitek-10-12','Movitek 10-12','Movitek 10',4,5.5,'DN40 (G1½)','DN40 (G1½)',16,10,12,68,null),
  ('MOVITEK','movitek-10-13','Movitek 10-13','Movitek 10',5.5,7.5,'DN40','DN40',16,10,13,98,null),
  ('MOVITEK','movitek-10-14','Movitek 10-14','Movitek 10',5.5,7.5,'DN40','DN40',16,10,14,98,null),
  ('MOVITEK','movitek-10-15','Movitek 10-15','Movitek 10',5.5,7.5,'DN40','DN40',16,10,15,100,null),
  ('MOVITEK','movitek-10-16','Movitek 10-16','Movitek 10',5.5,7.5,'DN40','DN40',16,10,16,100,null),
  ('MOVITEK','movitek-10-17','Movitek 10-17','Movitek 10',7.5,10,'DN40','DN40',22,10,17,125,null),
  ('MOVITEK','movitek-10-18','Movitek 10-18','Movitek 10',7.5,10,'DN40','DN40',22,10,18,125,null),
  ('MOVITEK','movitek-10-19','Movitek 10-19','Movitek 10',7.5,10,'DN40','DN40',22,10,19,128,null),
  ('MOVITEK','movitek-10-20','Movitek 10-20','Movitek 10',7.5,10,'DN40','DN40',22,10,20,128,null),
  ('MOVITEK','movitek-10-21','Movitek 10-21','Movitek 10',7.5,10,'DN40','DN40',22,10,21,130,null),
  ('MOVITEK','movitek-15-1','Movitek 15-1','Movitek 15',1.1,1.5,'DN50','DN50',16,8,1,45,null),
  ('MOVITEK','movitek-15-2','Movitek 15-2','Movitek 15',2.2,3,'DN50','DN50',16,8,2,50,null),
  ('MOVITEK','movitek-15-3','Movitek 15-3','Movitek 15',3,4,'DN50','DN50',16,8,3,55,null),
  ('MOVITEK','movitek-15-4','Movitek 15-4','Movitek 15',4,5.5,'DN50','DN50',16,10,4,60,null),
  ('MOVITEK','movitek-15-5','Movitek 15-5','Movitek 15',4,5.5,'DN50','DN50',16,10,5,63,null),
  ('MOVITEK','movitek-15-6','Movitek 15-6','Movitek 15',5.5,7.5,'DN50','DN50',16,10,6,93,null),
  ('MOVITEK','movitek-15-7','Movitek 15-7','Movitek 15',5.5,7.5,'DN50','DN50',16,10,7,97,null),
  ('MOVITEK','movitek-15-8','Movitek 15-8','Movitek 15',7.5,10,'DN50','DN50',16,10,8,100,null),
  ('MOVITEK','movitek-15-9','Movitek 15-9','Movitek 15',7.5,10,'DN50','DN50',16,10,9,102,null),
  ('MOVITEK','movitek-15-10','Movitek 15-10','Movitek 15',11,15,'DN50','DN50',16,10,10,145,null),
  ('MOVITEK','movitek-15-11','Movitek 15-11','Movitek 15',11,15,'DN50','DN50',25,10,11,150,null),
  ('MOVITEK','movitek-15-12','Movitek 15-12','Movitek 15',11,15,'DN50','DN50',25,10,12,150,null),
  ('MOVITEK','movitek-15-13','Movitek 15-13','Movitek 15',11,15,'DN50','DN50',25,10,13,152,null),
  ('MOVITEK','movitek-15-14','Movitek 15-14','Movitek 15',11,15,'DN50','DN50',25,10,14,152,null),
  ('MOVITEK','movitek-15-15','Movitek 15-15','Movitek 15',15,20,'DN50','DN50',25,10,15,153,null),
  ('MOVITEK','movitek-15-16','Movitek 15-16','Movitek 15',15,20,'DN50','DN50',25,10,16,153,null),
  ('MOVITEK','movitek-15-17','Movitek 15-17','Movitek 15',15,20,'DN50','DN50',25,10,17,165,null);

insert into public.ks_horizontal_pump_configurations (family,model_id,phase,default_rarity) values
  ('POOL','pool-120',1,'many'),
  ('POOL','pool-120',3,'many'),
  ('POOL','pool-150',1,'many'),
  ('POOL','pool-150',3,'many'),
  ('POOL','pool-200',1,'many'),
  ('POOL','pool-200',3,'many'),
  ('POOL','pool-250',1,'many'),
  ('POOL','pool-250',3,'many'),
  ('POOL','pool-300',1,'many'),
  ('POOL','pool-300',3,'many'),
  ('POOL','pool-400',3,'many'),
  ('POOL','xl-pool-640',3,'many'),
  ('POOL','xl-pool-655',3,'many'),
  ('POOL','xl-pool-675',3,'many'),
  ('POOL','xl-pool-6100',3,'many'),
  ('POOL','xl-pool-6150',3,'many'),
  ('POOL','xl-pool-6200',3,'many'),
  ('POOL','xl-pool-6250',3,'many'),
  ('PM','mini-550',1,'many'),
  ('PM','mini-1100',1,'many'),
  ('PM','bdx-50pm',1,'many'),
  ('PM','bdx-75pm',1,'many'),
  ('PM','bdx-100pm',1,'many'),
  ('PM','bdx-150pm',1,'many'),
  ('PM','bdx-300pm',1,'many'),
  ('PM','bfi-3-25pm',1,'many'),
  ('PM','bfi-5-38pm',1,'many'),
  ('PM','bfi-10-25pm',1,'many'),
  ('PM','bfi-13-28pm',1,'many'),
  ('PM','sil-100-32pm',3,'common'),
  ('CHCA','chca-1-1',101,'many'),
  ('CHCA','chca-1-1',102,'common'),
  ('CHCA','chca-1-1',103,'rare'),
  ('CHCA','chca-1-2',101,'many'),
  ('CHCA','chca-1-2',102,'common'),
  ('CHCA','chca-1-2',103,'rare'),
  ('CHCA','chca-1-3',101,'many'),
  ('CHCA','chca-1-3',102,'common'),
  ('CHCA','chca-1-3',103,'rare'),
  ('CHCA','chca-1-4',101,'many'),
  ('CHCA','chca-1-4',102,'common'),
  ('CHCA','chca-1-4',103,'rare'),
  ('CHCA','chca-1-5',101,'many'),
  ('CHCA','chca-1-5',102,'common'),
  ('CHCA','chca-1-5',103,'rare'),
  ('CHCA','chca-1-6',101,'many'),
  ('CHCA','chca-1-6',102,'common'),
  ('CHCA','chca-1-6',103,'rare'),
  ('CHCA','chca-1-7',101,'many'),
  ('CHCA','chca-1-7',102,'common'),
  ('CHCA','chca-1-7',103,'rare'),
  ('CHCA','chca-1-8',101,'many'),
  ('CHCA','chca-1-8',102,'common'),
  ('CHCA','chca-1-8',103,'rare'),
  ('CHCA','chca-1-9',101,'many'),
  ('CHCA','chca-1-9',102,'common'),
  ('CHCA','chca-1-9',103,'rare'),
  ('CHCA','chca-1-10',101,'many'),
  ('CHCA','chca-1-10',102,'common'),
  ('CHCA','chca-1-10',103,'rare'),
  ('CHCA','chca-1-11',101,'many'),
  ('CHCA','chca-1-11',102,'common'),
  ('CHCA','chca-1-11',103,'rare'),
  ('CHCA','chca-1-12',101,'many'),
  ('CHCA','chca-1-12',102,'common'),
  ('CHCA','chca-1-12',103,'rare'),
  ('CHCA','chca-1-13',101,'many'),
  ('CHCA','chca-1-13',102,'common'),
  ('CHCA','chca-1-13',103,'rare'),
  ('CHCA','chca-1-14',101,'many'),
  ('CHCA','chca-1-14',102,'common'),
  ('CHCA','chca-1-14',103,'rare'),
  ('CHCA','chca-1-15',101,'many'),
  ('CHCA','chca-1-15',102,'common'),
  ('CHCA','chca-1-15',103,'rare'),
  ('CHCA','chca-1-16',101,'many'),
  ('CHCA','chca-1-16',102,'common'),
  ('CHCA','chca-1-16',103,'rare'),
  ('CHCA','chca-1-17',101,'many'),
  ('CHCA','chca-1-17',102,'common'),
  ('CHCA','chca-1-17',103,'rare'),
  ('CHCA','chca-1-18',101,'many'),
  ('CHCA','chca-1-18',102,'common'),
  ('CHCA','chca-1-18',103,'rare'),
  ('CHCA','chca-1-19',101,'many'),
  ('CHCA','chca-1-19',102,'common'),
  ('CHCA','chca-1-19',103,'rare'),
  ('CHCA','chca-1-20',101,'many'),
  ('CHCA','chca-1-20',102,'common'),
  ('CHCA','chca-1-20',103,'rare'),
  ('CHCA','chca-1-21',101,'many'),
  ('CHCA','chca-1-21',102,'common'),
  ('CHCA','chca-1-21',103,'rare'),
  ('CHCA','chca-1-22',101,'many'),
  ('CHCA','chca-1-22',102,'common'),
  ('CHCA','chca-1-22',103,'rare'),
  ('CHCA','chca-1-23',101,'many'),
  ('CHCA','chca-1-23',102,'common'),
  ('CHCA','chca-1-23',103,'rare'),
  ('CHCA','chca-1-24',101,'many'),
  ('CHCA','chca-1-24',102,'common'),
  ('CHCA','chca-1-24',103,'rare'),
  ('CHCA','chca-1-25',101,'many'),
  ('CHCA','chca-1-25',102,'common'),
  ('CHCA','chca-1-25',103,'rare'),
  ('CHCA','chca-1-26',101,'many'),
  ('CHCA','chca-1-26',102,'common'),
  ('CHCA','chca-1-26',103,'rare'),
  ('CHCA','chca-1-27',101,'many'),
  ('CHCA','chca-1-27',102,'common'),
  ('CHCA','chca-1-27',103,'rare'),
  ('CHCA','chca-1-28',101,'many'),
  ('CHCA','chca-1-28',102,'common'),
  ('CHCA','chca-1-28',103,'rare'),
  ('CHCA','chca-1-29',101,'many'),
  ('CHCA','chca-1-29',102,'common'),
  ('CHCA','chca-1-29',103,'rare'),
  ('CHCA','chca-1-30',101,'many'),
  ('CHCA','chca-1-30',102,'common'),
  ('CHCA','chca-1-30',103,'rare'),
  ('CHCA','chca-1-31',101,'many'),
  ('CHCA','chca-1-31',102,'common'),
  ('CHCA','chca-1-31',103,'rare'),
  ('CHCA','chca-1-32',101,'many'),
  ('CHCA','chca-1-32',102,'common'),
  ('CHCA','chca-1-32',103,'rare'),
  ('CHCA','chca-1-33',101,'many'),
  ('CHCA','chca-1-33',102,'common'),
  ('CHCA','chca-1-33',103,'rare'),
  ('CHCA','chca-1-34',101,'many'),
  ('CHCA','chca-1-34',102,'common'),
  ('CHCA','chca-1-34',103,'rare'),
  ('CHCA','chca-1-35',101,'many'),
  ('CHCA','chca-1-35',102,'common'),
  ('CHCA','chca-1-35',103,'rare'),
  ('CHCA','chca-1-36',101,'many'),
  ('CHCA','chca-1-36',102,'common'),
  ('CHCA','chca-1-36',103,'rare'),
  ('CHCA','chca-2-1',101,'many'),
  ('CHCA','chca-2-1',102,'common'),
  ('CHCA','chca-2-1',103,'rare'),
  ('CHCA','chca-2-2',101,'many'),
  ('CHCA','chca-2-2',102,'common'),
  ('CHCA','chca-2-2',103,'rare'),
  ('CHCA','chca-2-3',101,'many'),
  ('CHCA','chca-2-3',102,'common'),
  ('CHCA','chca-2-3',103,'rare'),
  ('CHCA','chca-2-4',101,'many'),
  ('CHCA','chca-2-4',102,'common'),
  ('CHCA','chca-2-4',103,'rare'),
  ('CHCA','chca-2-5',101,'many'),
  ('CHCA','chca-2-5',102,'common'),
  ('CHCA','chca-2-5',103,'rare'),
  ('CHCA','chca-2-6',101,'many'),
  ('CHCA','chca-2-6',102,'common'),
  ('CHCA','chca-2-6',103,'rare'),
  ('CHCA','chca-2-7',101,'many'),
  ('CHCA','chca-2-7',102,'common'),
  ('CHCA','chca-2-7',103,'rare'),
  ('CHCA','chca-2-8',101,'many'),
  ('CHCA','chca-2-8',102,'common'),
  ('CHCA','chca-2-8',103,'rare'),
  ('CHCA','chca-2-9',101,'many'),
  ('CHCA','chca-2-9',102,'common'),
  ('CHCA','chca-2-9',103,'rare'),
  ('CHCA','chca-2-10',101,'many'),
  ('CHCA','chca-2-10',102,'common'),
  ('CHCA','chca-2-10',103,'rare'),
  ('CHCA','chca-2-11',101,'many'),
  ('CHCA','chca-2-11',102,'common'),
  ('CHCA','chca-2-11',103,'rare'),
  ('CHCA','chca-2-12',101,'many'),
  ('CHCA','chca-2-12',102,'common'),
  ('CHCA','chca-2-12',103,'rare'),
  ('CHCA','chca-2-13',101,'many'),
  ('CHCA','chca-2-13',102,'common'),
  ('CHCA','chca-2-13',103,'rare'),
  ('CHCA','chca-2-14',101,'many'),
  ('CHCA','chca-2-14',102,'common'),
  ('CHCA','chca-2-14',103,'rare'),
  ('CHCA','chca-2-15',101,'many'),
  ('CHCA','chca-2-15',102,'common'),
  ('CHCA','chca-2-15',103,'rare'),
  ('CHCA','chca-2-16',101,'many'),
  ('CHCA','chca-2-16',102,'common'),
  ('CHCA','chca-2-16',103,'rare'),
  ('CHCA','chca-2-17',101,'many'),
  ('CHCA','chca-2-17',102,'common'),
  ('CHCA','chca-2-17',103,'rare'),
  ('CHCA','chca-2-18',101,'many'),
  ('CHCA','chca-2-18',102,'common'),
  ('CHCA','chca-2-18',103,'rare'),
  ('CHCA','chca-2-19',101,'many'),
  ('CHCA','chca-2-19',102,'common'),
  ('CHCA','chca-2-19',103,'rare'),
  ('CHCA','chca-2-20',101,'many'),
  ('CHCA','chca-2-20',102,'common'),
  ('CHCA','chca-2-20',103,'rare'),
  ('CHCA','chca-2-21',101,'many'),
  ('CHCA','chca-2-21',102,'common'),
  ('CHCA','chca-2-21',103,'rare'),
  ('CHCA','chca-2-22',101,'many'),
  ('CHCA','chca-2-22',102,'common'),
  ('CHCA','chca-2-22',103,'rare'),
  ('CHCA','chca-2-23',101,'many'),
  ('CHCA','chca-2-23',102,'common'),
  ('CHCA','chca-2-23',103,'rare'),
  ('CHCA','chca-2-24',101,'many'),
  ('CHCA','chca-2-24',102,'common'),
  ('CHCA','chca-2-24',103,'rare'),
  ('CHCA','chca-2-25',101,'many'),
  ('CHCA','chca-2-25',102,'common'),
  ('CHCA','chca-2-25',103,'rare'),
  ('CHCA','chca-2-26',101,'many'),
  ('CHCA','chca-2-26',102,'common'),
  ('CHCA','chca-2-26',103,'rare'),
  ('CHCA','chca-3-1',101,'many'),
  ('CHCA','chca-3-1',102,'common'),
  ('CHCA','chca-3-1',103,'rare'),
  ('CHCA','chca-3-2',101,'many'),
  ('CHCA','chca-3-2',102,'common'),
  ('CHCA','chca-3-2',103,'rare'),
  ('CHCA','chca-3-3',101,'many'),
  ('CHCA','chca-3-3',102,'common'),
  ('CHCA','chca-3-3',103,'rare'),
  ('CHCA','chca-3-4',101,'many'),
  ('CHCA','chca-3-4',102,'common'),
  ('CHCA','chca-3-4',103,'rare'),
  ('CHCA','chca-3-5',101,'many'),
  ('CHCA','chca-3-5',102,'common'),
  ('CHCA','chca-3-5',103,'rare'),
  ('CHCA','chca-3-6',101,'many'),
  ('CHCA','chca-3-6',102,'common'),
  ('CHCA','chca-3-6',103,'rare'),
  ('CHCA','chca-3-7',101,'many'),
  ('CHCA','chca-3-7',102,'common'),
  ('CHCA','chca-3-7',103,'rare'),
  ('CHCA','chca-3-8',101,'many'),
  ('CHCA','chca-3-8',102,'common'),
  ('CHCA','chca-3-8',103,'rare'),
  ('CHCA','chca-3-9',101,'many'),
  ('CHCA','chca-3-9',102,'common'),
  ('CHCA','chca-3-9',103,'rare'),
  ('CHCA','chca-3-10',101,'many'),
  ('CHCA','chca-3-10',102,'common'),
  ('CHCA','chca-3-10',103,'rare'),
  ('CHCA','chca-3-11',101,'many'),
  ('CHCA','chca-3-11',102,'common'),
  ('CHCA','chca-3-11',103,'rare'),
  ('CHCA','chca-3-12',101,'many'),
  ('CHCA','chca-3-12',102,'common'),
  ('CHCA','chca-3-12',103,'rare'),
  ('CHCA','chca-3-13',101,'many'),
  ('CHCA','chca-3-13',102,'common'),
  ('CHCA','chca-3-13',103,'rare'),
  ('CHCA','chca-3-14',101,'many'),
  ('CHCA','chca-3-14',102,'common'),
  ('CHCA','chca-3-14',103,'rare'),
  ('CHCA','chca-3-15',101,'many'),
  ('CHCA','chca-3-15',102,'common'),
  ('CHCA','chca-3-15',103,'rare'),
  ('CHCA','chca-3-16',101,'many'),
  ('CHCA','chca-3-16',102,'common'),
  ('CHCA','chca-3-16',103,'rare'),
  ('CHCA','chca-3-17',101,'many'),
  ('CHCA','chca-3-17',102,'common'),
  ('CHCA','chca-3-17',103,'rare'),
  ('CHCA','chca-3-18',101,'many'),
  ('CHCA','chca-3-18',102,'common'),
  ('CHCA','chca-3-18',103,'rare'),
  ('CHCA','chca-3-19',101,'many'),
  ('CHCA','chca-3-19',102,'common'),
  ('CHCA','chca-3-19',103,'rare'),
  ('CHCA','chca-3-20',101,'many'),
  ('CHCA','chca-3-20',102,'common'),
  ('CHCA','chca-3-20',103,'rare'),
  ('CHCA','chca-3-21',101,'many'),
  ('CHCA','chca-3-21',102,'common'),
  ('CHCA','chca-3-21',103,'rare'),
  ('CHCA','chca-3-22',101,'many'),
  ('CHCA','chca-3-22',102,'common'),
  ('CHCA','chca-3-22',103,'rare'),
  ('CHCA','chca-3-23',101,'many'),
  ('CHCA','chca-3-23',102,'common'),
  ('CHCA','chca-3-23',103,'rare'),
  ('CHCA','chca-3-24',101,'many'),
  ('CHCA','chca-3-24',102,'common'),
  ('CHCA','chca-3-24',103,'rare'),
  ('CHCA','chca-3-25',101,'many'),
  ('CHCA','chca-3-25',102,'common'),
  ('CHCA','chca-3-25',103,'rare'),
  ('CHCA','chca-3-26',101,'many'),
  ('CHCA','chca-3-26',102,'common'),
  ('CHCA','chca-3-26',103,'rare'),
  ('CHCA','chca-3-27',101,'many'),
  ('CHCA','chca-3-27',102,'common'),
  ('CHCA','chca-3-27',103,'rare'),
  ('CHCA','chca-3-28',101,'many'),
  ('CHCA','chca-3-28',102,'common'),
  ('CHCA','chca-3-28',103,'rare'),
  ('CHCA','chca-3-29',101,'many'),
  ('CHCA','chca-3-29',102,'common'),
  ('CHCA','chca-3-29',103,'rare'),
  ('CHCA','chca-3-30',101,'many'),
  ('CHCA','chca-3-30',102,'common'),
  ('CHCA','chca-3-30',103,'rare'),
  ('CHCA','chca-3-31',101,'many'),
  ('CHCA','chca-3-31',102,'common'),
  ('CHCA','chca-3-31',103,'rare'),
  ('CHCA','chca-3-32',101,'many'),
  ('CHCA','chca-3-32',102,'common'),
  ('CHCA','chca-3-32',103,'rare'),
  ('CHCA','chca-3-33',101,'many'),
  ('CHCA','chca-3-33',102,'common'),
  ('CHCA','chca-3-33',103,'rare'),
  ('CHCA','chca-3-34',101,'many'),
  ('CHCA','chca-3-34',102,'common'),
  ('CHCA','chca-3-34',103,'rare'),
  ('CHCA','chca-3-35',101,'many'),
  ('CHCA','chca-3-35',102,'common'),
  ('CHCA','chca-3-35',103,'rare'),
  ('CHCA','chca-3-36',101,'many'),
  ('CHCA','chca-3-36',102,'common'),
  ('CHCA','chca-3-36',103,'rare'),
  ('CHCA','chca-4-1',101,'many'),
  ('CHCA','chca-4-1',102,'common'),
  ('CHCA','chca-4-1',103,'rare'),
  ('CHCA','chca-4-2',101,'many'),
  ('CHCA','chca-4-2',102,'common'),
  ('CHCA','chca-4-2',103,'rare'),
  ('CHCA','chca-4-3',101,'many'),
  ('CHCA','chca-4-3',102,'common'),
  ('CHCA','chca-4-3',103,'rare'),
  ('CHCA','chca-4-4',101,'many'),
  ('CHCA','chca-4-4',102,'common'),
  ('CHCA','chca-4-4',103,'rare'),
  ('CHCA','chca-4-5',101,'many'),
  ('CHCA','chca-4-5',102,'common'),
  ('CHCA','chca-4-5',103,'rare'),
  ('CHCA','chca-4-6',101,'many'),
  ('CHCA','chca-4-6',102,'common'),
  ('CHCA','chca-4-6',103,'rare'),
  ('CHCA','chca-4-7',101,'many'),
  ('CHCA','chca-4-7',102,'common'),
  ('CHCA','chca-4-7',103,'rare'),
  ('CHCA','chca-4-8',101,'many'),
  ('CHCA','chca-4-8',102,'common'),
  ('CHCA','chca-4-8',103,'rare'),
  ('CHCA','chca-4-9',101,'many'),
  ('CHCA','chca-4-9',102,'common'),
  ('CHCA','chca-4-9',103,'rare'),
  ('CHCA','chca-4-10',101,'many'),
  ('CHCA','chca-4-10',102,'common'),
  ('CHCA','chca-4-10',103,'rare'),
  ('CHCA','chca-4-11',101,'many'),
  ('CHCA','chca-4-11',102,'common'),
  ('CHCA','chca-4-11',103,'rare'),
  ('CHCA','chca-4-12',101,'many'),
  ('CHCA','chca-4-12',102,'common'),
  ('CHCA','chca-4-12',103,'rare'),
  ('CHCA','chca-4-13',101,'many'),
  ('CHCA','chca-4-13',102,'common'),
  ('CHCA','chca-4-13',103,'rare'),
  ('CHCA','chca-4-14',101,'many'),
  ('CHCA','chca-4-14',102,'common'),
  ('CHCA','chca-4-14',103,'rare'),
  ('CHCA','chca-4-15',101,'many'),
  ('CHCA','chca-4-15',102,'common'),
  ('CHCA','chca-4-15',103,'rare'),
  ('CHCA','chca-4-16',101,'many'),
  ('CHCA','chca-4-16',102,'common'),
  ('CHCA','chca-4-16',103,'rare'),
  ('CHCA','chca-4-17',101,'many'),
  ('CHCA','chca-4-17',102,'common'),
  ('CHCA','chca-4-17',103,'rare'),
  ('CHCA','chca-4-18',101,'many'),
  ('CHCA','chca-4-18',102,'common'),
  ('CHCA','chca-4-18',103,'rare'),
  ('CHCA','chca-4-19',101,'many'),
  ('CHCA','chca-4-19',102,'common'),
  ('CHCA','chca-4-19',103,'rare'),
  ('CHCA','chca-4-20',101,'many'),
  ('CHCA','chca-4-20',102,'common'),
  ('CHCA','chca-4-20',103,'rare'),
  ('CHCA','chca-4-21',101,'many'),
  ('CHCA','chca-4-21',102,'common'),
  ('CHCA','chca-4-21',103,'rare'),
  ('CHCA','chca-4-22',101,'many'),
  ('CHCA','chca-4-22',102,'common'),
  ('CHCA','chca-4-22',103,'rare'),
  ('CHCA','chca-5-1',101,'many'),
  ('CHCA','chca-5-1',102,'common'),
  ('CHCA','chca-5-1',103,'rare'),
  ('CHCA','chca-5-2',101,'many'),
  ('CHCA','chca-5-2',102,'common'),
  ('CHCA','chca-5-2',103,'rare'),
  ('CHCA','chca-5-3',101,'many'),
  ('CHCA','chca-5-3',102,'common'),
  ('CHCA','chca-5-3',103,'rare'),
  ('CHCA','chca-5-4',101,'many'),
  ('CHCA','chca-5-4',102,'common'),
  ('CHCA','chca-5-4',103,'rare'),
  ('CHCA','chca-5-5',101,'many'),
  ('CHCA','chca-5-5',102,'common'),
  ('CHCA','chca-5-5',103,'rare'),
  ('CHCA','chca-5-6',101,'many'),
  ('CHCA','chca-5-6',102,'common'),
  ('CHCA','chca-5-6',103,'rare'),
  ('CHCA','chca-5-7',101,'many'),
  ('CHCA','chca-5-7',102,'common'),
  ('CHCA','chca-5-7',103,'rare'),
  ('CHCA','chca-5-8',101,'many'),
  ('CHCA','chca-5-8',102,'common'),
  ('CHCA','chca-5-8',103,'rare'),
  ('CHCA','chca-5-9',101,'many'),
  ('CHCA','chca-5-9',102,'common'),
  ('CHCA','chca-5-9',103,'rare'),
  ('CHCA','chca-5-10',101,'many'),
  ('CHCA','chca-5-10',102,'common'),
  ('CHCA','chca-5-10',103,'rare'),
  ('CHCA','chca-5-11',101,'many'),
  ('CHCA','chca-5-11',102,'common'),
  ('CHCA','chca-5-11',103,'rare'),
  ('CHCA','chca-5-12',101,'many'),
  ('CHCA','chca-5-12',102,'common'),
  ('CHCA','chca-5-12',103,'rare'),
  ('CHCA','chca-5-13',101,'many'),
  ('CHCA','chca-5-13',102,'common'),
  ('CHCA','chca-5-13',103,'rare'),
  ('CHCA','chca-5-14',101,'many'),
  ('CHCA','chca-5-14',102,'common'),
  ('CHCA','chca-5-14',103,'rare'),
  ('CHCA','chca-5-15',101,'many'),
  ('CHCA','chca-5-15',102,'common'),
  ('CHCA','chca-5-15',103,'rare'),
  ('CHCA','chca-5-16',101,'many'),
  ('CHCA','chca-5-16',102,'common'),
  ('CHCA','chca-5-16',103,'rare'),
  ('CHCA','chca-5-17',101,'many'),
  ('CHCA','chca-5-17',102,'common'),
  ('CHCA','chca-5-17',103,'rare'),
  ('CHCA','chca-5-18',101,'many'),
  ('CHCA','chca-5-18',102,'common'),
  ('CHCA','chca-5-18',103,'rare'),
  ('CHCA','chca-5-19',101,'many'),
  ('CHCA','chca-5-19',102,'common'),
  ('CHCA','chca-5-19',103,'rare'),
  ('CHCA','chca-5-20',101,'many'),
  ('CHCA','chca-5-20',102,'common'),
  ('CHCA','chca-5-20',103,'rare'),
  ('CHCA','chca-5-21',101,'many'),
  ('CHCA','chca-5-21',102,'common'),
  ('CHCA','chca-5-21',103,'rare'),
  ('CHCA','chca-5-22',101,'many'),
  ('CHCA','chca-5-22',102,'common'),
  ('CHCA','chca-5-22',103,'rare'),
  ('CHCA','chca-5-23',101,'many'),
  ('CHCA','chca-5-23',102,'common'),
  ('CHCA','chca-5-23',103,'rare'),
  ('CHCA','chca-5-24',101,'many'),
  ('CHCA','chca-5-24',102,'common'),
  ('CHCA','chca-5-24',103,'rare'),
  ('CHCA','chca-5-25',101,'many'),
  ('CHCA','chca-5-25',102,'common'),
  ('CHCA','chca-5-25',103,'rare'),
  ('CHCA','chca-5-26',101,'many'),
  ('CHCA','chca-5-26',102,'common'),
  ('CHCA','chca-5-26',103,'rare'),
  ('CHCA','chca-5-27',101,'many'),
  ('CHCA','chca-5-27',102,'common'),
  ('CHCA','chca-5-27',103,'rare'),
  ('CHCA','chca-5-28',101,'many'),
  ('CHCA','chca-5-28',102,'common'),
  ('CHCA','chca-5-28',103,'rare'),
  ('CHCA','chca-5-29',101,'many'),
  ('CHCA','chca-5-29',102,'common'),
  ('CHCA','chca-5-29',103,'rare'),
  ('CHCA','chca-5-30',101,'many'),
  ('CHCA','chca-5-30',102,'common'),
  ('CHCA','chca-5-30',103,'rare'),
  ('CHCA','chca-5-31',101,'many'),
  ('CHCA','chca-5-31',102,'common'),
  ('CHCA','chca-5-31',103,'rare'),
  ('CHCA','chca-5-32',101,'many'),
  ('CHCA','chca-5-32',102,'common'),
  ('CHCA','chca-5-32',103,'rare'),
  ('CHCA','chca-5-33',101,'many'),
  ('CHCA','chca-5-33',102,'common'),
  ('CHCA','chca-5-33',103,'rare'),
  ('CHCA','chca-5-34',101,'many'),
  ('CHCA','chca-5-34',102,'common'),
  ('CHCA','chca-5-34',103,'rare'),
  ('CHCA','chca-5-35',101,'many'),
  ('CHCA','chca-5-35',102,'common'),
  ('CHCA','chca-5-35',103,'rare'),
  ('CHCA','chca-5-36',101,'many'),
  ('CHCA','chca-5-36',102,'common'),
  ('CHCA','chca-5-36',103,'rare'),
  ('CHCA','chca-8-1',101,'many'),
  ('CHCA','chca-8-1',102,'common'),
  ('CHCA','chca-8-1',103,'rare'),
  ('CHCA','chca-8-2',101,'many'),
  ('CHCA','chca-8-2',102,'common'),
  ('CHCA','chca-8-2',103,'rare'),
  ('CHCA','chca-8-3',101,'many'),
  ('CHCA','chca-8-3',102,'common'),
  ('CHCA','chca-8-3',103,'rare'),
  ('CHCA','chca-8-4',101,'many'),
  ('CHCA','chca-8-4',102,'common'),
  ('CHCA','chca-8-4',103,'rare'),
  ('CHCA','chca-8-5',101,'many'),
  ('CHCA','chca-8-5',102,'common'),
  ('CHCA','chca-8-5',103,'rare'),
  ('CHCA','chca-8-6',101,'many'),
  ('CHCA','chca-8-6',102,'common'),
  ('CHCA','chca-8-6',103,'rare'),
  ('CHCA','chca-8-7',101,'many'),
  ('CHCA','chca-8-7',102,'common'),
  ('CHCA','chca-8-7',103,'rare'),
  ('CHCA','chca-8-8',101,'many'),
  ('CHCA','chca-8-8',102,'common'),
  ('CHCA','chca-8-8',103,'rare'),
  ('CHCA','chca-8-9',101,'many'),
  ('CHCA','chca-8-9',102,'common'),
  ('CHCA','chca-8-9',103,'rare'),
  ('CHCA','chca-8-10',101,'many'),
  ('CHCA','chca-8-10',102,'common'),
  ('CHCA','chca-8-10',103,'rare'),
  ('CHCA','chca-8-11',101,'many'),
  ('CHCA','chca-8-11',102,'common'),
  ('CHCA','chca-8-11',103,'rare'),
  ('CHCA','chca-8-12',101,'many'),
  ('CHCA','chca-8-12',102,'common'),
  ('CHCA','chca-8-12',103,'rare'),
  ('CHCA','chca-8-13',101,'many'),
  ('CHCA','chca-8-13',102,'common'),
  ('CHCA','chca-8-13',103,'rare'),
  ('CHCA','chca-8-14',101,'many'),
  ('CHCA','chca-8-14',102,'common'),
  ('CHCA','chca-8-14',103,'rare'),
  ('CHCA','chca-8-15',101,'many'),
  ('CHCA','chca-8-15',102,'common'),
  ('CHCA','chca-8-15',103,'rare'),
  ('CHCA','chca-8-16',101,'many'),
  ('CHCA','chca-8-16',102,'common'),
  ('CHCA','chca-8-16',103,'rare'),
  ('CHCA','chca-8-17',101,'many'),
  ('CHCA','chca-8-17',102,'common'),
  ('CHCA','chca-8-17',103,'rare'),
  ('CHCA','chca-8-18',101,'many'),
  ('CHCA','chca-8-18',102,'common'),
  ('CHCA','chca-8-18',103,'rare'),
  ('CHCA','chca-8-19',101,'many'),
  ('CHCA','chca-8-19',102,'common'),
  ('CHCA','chca-8-19',103,'rare'),
  ('CHCA','chca-8-20',101,'many'),
  ('CHCA','chca-8-20',102,'common'),
  ('CHCA','chca-8-20',103,'rare'),
  ('CHCA','chca-8-21',101,'many'),
  ('CHCA','chca-8-21',102,'common'),
  ('CHCA','chca-8-21',103,'rare'),
  ('CHCA','chca-8-22',101,'many'),
  ('CHCA','chca-8-22',102,'common'),
  ('CHCA','chca-8-22',103,'rare'),
  ('CHCA','chca-10-1',101,'many'),
  ('CHCA','chca-10-1',102,'common'),
  ('CHCA','chca-10-1',103,'rare'),
  ('CHCA','chca-10-2',101,'many'),
  ('CHCA','chca-10-2',102,'common'),
  ('CHCA','chca-10-2',103,'rare'),
  ('CHCA','chca-10-3',101,'many'),
  ('CHCA','chca-10-3',102,'common'),
  ('CHCA','chca-10-3',103,'rare'),
  ('CHCA','chca-10-4',101,'many'),
  ('CHCA','chca-10-4',102,'common'),
  ('CHCA','chca-10-4',103,'rare'),
  ('CHCA','chca-10-5',101,'many'),
  ('CHCA','chca-10-5',102,'common'),
  ('CHCA','chca-10-5',103,'rare'),
  ('CHCA','chca-10-6',101,'many'),
  ('CHCA','chca-10-6',102,'common'),
  ('CHCA','chca-10-6',103,'rare'),
  ('CHCA','chca-10-7',101,'many'),
  ('CHCA','chca-10-7',102,'common'),
  ('CHCA','chca-10-7',103,'rare'),
  ('CHCA','chca-10-8',101,'many'),
  ('CHCA','chca-10-8',102,'common'),
  ('CHCA','chca-10-8',103,'rare'),
  ('CHCA','chca-10-9',101,'many'),
  ('CHCA','chca-10-9',102,'common'),
  ('CHCA','chca-10-9',103,'rare'),
  ('CHCA','chca-10-10',101,'many'),
  ('CHCA','chca-10-10',102,'common'),
  ('CHCA','chca-10-10',103,'rare'),
  ('CHCA','chca-10-11',101,'many'),
  ('CHCA','chca-10-11',102,'common'),
  ('CHCA','chca-10-11',103,'rare'),
  ('CHCA','chca-10-12',101,'many'),
  ('CHCA','chca-10-12',102,'common'),
  ('CHCA','chca-10-12',103,'rare'),
  ('CHCA','chca-10-13',101,'many'),
  ('CHCA','chca-10-13',102,'common'),
  ('CHCA','chca-10-13',103,'rare'),
  ('CHCA','chca-10-14',101,'many'),
  ('CHCA','chca-10-14',102,'common'),
  ('CHCA','chca-10-14',103,'rare'),
  ('CHCA','chca-10-15',101,'many'),
  ('CHCA','chca-10-15',102,'common'),
  ('CHCA','chca-10-15',103,'rare'),
  ('CHCA','chca-10-16',101,'many'),
  ('CHCA','chca-10-16',102,'common'),
  ('CHCA','chca-10-16',103,'rare'),
  ('CHCA','chca-10-17',101,'many'),
  ('CHCA','chca-10-17',102,'common'),
  ('CHCA','chca-10-17',103,'rare'),
  ('CHCA','chca-10-18',101,'many'),
  ('CHCA','chca-10-18',102,'common'),
  ('CHCA','chca-10-18',103,'rare'),
  ('CHCA','chca-10-19',101,'many'),
  ('CHCA','chca-10-19',102,'common'),
  ('CHCA','chca-10-19',103,'rare'),
  ('CHCA','chca-10-20',101,'many'),
  ('CHCA','chca-10-20',102,'common'),
  ('CHCA','chca-10-20',103,'rare'),
  ('CHCA','chca-10-21',101,'many'),
  ('CHCA','chca-10-21',102,'common'),
  ('CHCA','chca-10-21',103,'rare'),
  ('CHCA','chca-10-22',101,'many'),
  ('CHCA','chca-10-22',102,'common'),
  ('CHCA','chca-10-22',103,'rare'),
  ('CHCA','chca-15-1',101,'many'),
  ('CHCA','chca-15-1',102,'common'),
  ('CHCA','chca-15-1',103,'rare'),
  ('CHCA','chca-15-2',101,'many'),
  ('CHCA','chca-15-2',102,'common'),
  ('CHCA','chca-15-2',103,'rare'),
  ('CHCA','chca-15-3',101,'many'),
  ('CHCA','chca-15-3',102,'common'),
  ('CHCA','chca-15-3',103,'rare'),
  ('CHCA','chca-15-4',101,'many'),
  ('CHCA','chca-15-4',102,'common'),
  ('CHCA','chca-15-4',103,'rare'),
  ('CHCA','chca-15-5',101,'many'),
  ('CHCA','chca-15-5',102,'common'),
  ('CHCA','chca-15-5',103,'rare'),
  ('CHCA','chca-15-6',101,'many'),
  ('CHCA','chca-15-6',102,'common'),
  ('CHCA','chca-15-6',103,'rare'),
  ('CHCA','chca-15-7',101,'many'),
  ('CHCA','chca-15-7',102,'common'),
  ('CHCA','chca-15-7',103,'rare'),
  ('CHCA','chca-15-8',101,'many'),
  ('CHCA','chca-15-8',102,'common'),
  ('CHCA','chca-15-8',103,'rare'),
  ('CHCA','chca-15-9',101,'many'),
  ('CHCA','chca-15-9',102,'common'),
  ('CHCA','chca-15-9',103,'rare'),
  ('CHCA','chca-15-10',101,'many'),
  ('CHCA','chca-15-10',102,'common'),
  ('CHCA','chca-15-10',103,'rare'),
  ('CHCA','chca-15-11',101,'many'),
  ('CHCA','chca-15-11',102,'common'),
  ('CHCA','chca-15-11',103,'rare'),
  ('CHCA','chca-15-12',101,'many'),
  ('CHCA','chca-15-12',102,'common'),
  ('CHCA','chca-15-12',103,'rare'),
  ('CHCA','chca-15-13',101,'common'),
  ('CHCA','chca-15-13',102,'common'),
  ('CHCA','chca-15-13',103,'rare'),
  ('CHCA','chca-15-14',101,'common'),
  ('CHCA','chca-15-14',102,'common'),
  ('CHCA','chca-15-14',103,'rare'),
  ('CHCA','chca-15-15',101,'common'),
  ('CHCA','chca-15-15',102,'common'),
  ('CHCA','chca-15-15',103,'rare'),
  ('CHCA','chca-15-16',101,'common'),
  ('CHCA','chca-15-16',102,'common'),
  ('CHCA','chca-15-16',103,'rare'),
  ('CHCA','chca-15-17',101,'common'),
  ('CHCA','chca-15-17',102,'common'),
  ('CHCA','chca-15-17',103,'rare'),
  ('CHCA','chca-16-1',101,'many'),
  ('CHCA','chca-16-1',102,'common'),
  ('CHCA','chca-16-1',103,'rare'),
  ('CHCA','chca-16-2',101,'many'),
  ('CHCA','chca-16-2',102,'common'),
  ('CHCA','chca-16-2',103,'rare'),
  ('CHCA','chca-16-3',101,'many'),
  ('CHCA','chca-16-3',102,'common'),
  ('CHCA','chca-16-3',103,'rare'),
  ('CHCA','chca-16-4',101,'many'),
  ('CHCA','chca-16-4',102,'common'),
  ('CHCA','chca-16-4',103,'rare'),
  ('CHCA','chca-16-5',101,'many'),
  ('CHCA','chca-16-5',102,'common'),
  ('CHCA','chca-16-5',103,'rare'),
  ('CHCA','chca-16-6',101,'many'),
  ('CHCA','chca-16-6',102,'common'),
  ('CHCA','chca-16-6',103,'rare'),
  ('CHCA','chca-16-7',101,'many'),
  ('CHCA','chca-16-7',102,'common'),
  ('CHCA','chca-16-7',103,'rare'),
  ('CHCA','chca-16-8',101,'many'),
  ('CHCA','chca-16-8',102,'common'),
  ('CHCA','chca-16-8',103,'rare'),
  ('CHCA','chca-16-9',101,'many'),
  ('CHCA','chca-16-9',102,'common'),
  ('CHCA','chca-16-9',103,'rare'),
  ('CHCA','chca-16-10',101,'many'),
  ('CHCA','chca-16-10',102,'common'),
  ('CHCA','chca-16-10',103,'rare'),
  ('CHCA','chca-16-11',101,'many'),
  ('CHCA','chca-16-11',102,'common'),
  ('CHCA','chca-16-11',103,'rare'),
  ('CHCA','chca-16-12',101,'many'),
  ('CHCA','chca-16-12',102,'common'),
  ('CHCA','chca-16-12',103,'rare'),
  ('CHCA','chca-16-13',101,'common'),
  ('CHCA','chca-16-13',102,'common'),
  ('CHCA','chca-16-13',103,'rare'),
  ('CHCA','chca-16-14',101,'common'),
  ('CHCA','chca-16-14',102,'common'),
  ('CHCA','chca-16-14',103,'rare'),
  ('CHCA','chca-16-15',101,'common'),
  ('CHCA','chca-16-15',102,'common'),
  ('CHCA','chca-16-15',103,'rare'),
  ('CHCA','chca-16-16',101,'common'),
  ('CHCA','chca-16-16',102,'common'),
  ('CHCA','chca-16-16',103,'rare'),
  ('CHCA','chca-16-17',101,'common'),
  ('CHCA','chca-16-17',102,'common'),
  ('CHCA','chca-16-17',103,'rare'),
  ('CHCA','chca-20-1',101,'many'),
  ('CHCA','chca-20-1',102,'common'),
  ('CHCA','chca-20-1',103,'rare'),
  ('CHCA','chca-20-2',101,'many'),
  ('CHCA','chca-20-2',102,'common'),
  ('CHCA','chca-20-2',103,'rare'),
  ('CHCA','chca-20-3',101,'many'),
  ('CHCA','chca-20-3',102,'common'),
  ('CHCA','chca-20-3',103,'rare'),
  ('CHCA','chca-20-4',101,'many'),
  ('CHCA','chca-20-4',102,'common'),
  ('CHCA','chca-20-4',103,'rare'),
  ('CHCA','chca-20-5',101,'many'),
  ('CHCA','chca-20-5',102,'common'),
  ('CHCA','chca-20-5',103,'rare'),
  ('CHCA','chca-20-6',101,'many'),
  ('CHCA','chca-20-6',102,'common'),
  ('CHCA','chca-20-6',103,'rare'),
  ('CHCA','chca-20-7',101,'many'),
  ('CHCA','chca-20-7',102,'common'),
  ('CHCA','chca-20-7',103,'rare'),
  ('CHCA','chca-20-8',101,'many'),
  ('CHCA','chca-20-8',102,'common'),
  ('CHCA','chca-20-8',103,'rare'),
  ('CHCA','chca-20-9',101,'many'),
  ('CHCA','chca-20-9',102,'common'),
  ('CHCA','chca-20-9',103,'rare'),
  ('CHCA','chca-20-10',101,'many'),
  ('CHCA','chca-20-10',102,'common'),
  ('CHCA','chca-20-10',103,'rare'),
  ('CHCA','chca-20-11',101,'many'),
  ('CHCA','chca-20-11',102,'common'),
  ('CHCA','chca-20-11',103,'rare'),
  ('CHCA','chca-20-12',101,'many'),
  ('CHCA','chca-20-12',102,'common'),
  ('CHCA','chca-20-12',103,'rare'),
  ('CHCA','chca-20-13',101,'common'),
  ('CHCA','chca-20-13',102,'common'),
  ('CHCA','chca-20-13',103,'rare'),
  ('CHCA','chca-20-14',101,'common'),
  ('CHCA','chca-20-14',102,'common'),
  ('CHCA','chca-20-14',103,'rare'),
  ('CHCA','chca-20-15',101,'common'),
  ('CHCA','chca-20-15',102,'common'),
  ('CHCA','chca-20-15',103,'rare'),
  ('CHCA','chca-20-16',101,'common'),
  ('CHCA','chca-20-16',102,'common'),
  ('CHCA','chca-20-16',103,'rare'),
  ('CHCA','chca-20-17',101,'common'),
  ('CHCA','chca-20-17',102,'common'),
  ('CHCA','chca-20-17',103,'rare'),
  ('CHCA','chca-32-1-1',101,'many'),
  ('CHCA','chca-32-1-1',102,'common'),
  ('CHCA','chca-32-1-1',103,'rare'),
  ('CHCA','chca-32-1',101,'many'),
  ('CHCA','chca-32-1',102,'common'),
  ('CHCA','chca-32-1',103,'rare'),
  ('CHCA','chca-32-2-2',101,'many'),
  ('CHCA','chca-32-2-2',102,'common'),
  ('CHCA','chca-32-2-2',103,'rare'),
  ('CHCA','chca-32-2',101,'many'),
  ('CHCA','chca-32-2',102,'common'),
  ('CHCA','chca-32-2',103,'rare'),
  ('CHCA','chca-32-3-2',101,'many'),
  ('CHCA','chca-32-3-2',102,'common'),
  ('CHCA','chca-32-3-2',103,'rare'),
  ('CHCA','chca-32-3',101,'many'),
  ('CHCA','chca-32-3',102,'common'),
  ('CHCA','chca-32-3',103,'rare'),
  ('CHCA','chca-32-4-2',101,'many'),
  ('CHCA','chca-32-4-2',102,'common'),
  ('CHCA','chca-32-4-2',103,'rare'),
  ('CHCA','chca-32-4',101,'many'),
  ('CHCA','chca-32-4',102,'common'),
  ('CHCA','chca-32-4',103,'rare'),
  ('CHCA','chca-32-5-2',101,'many'),
  ('CHCA','chca-32-5-2',102,'common'),
  ('CHCA','chca-32-5-2',103,'rare'),
  ('CHCA','chca-32-5',101,'many'),
  ('CHCA','chca-32-5',102,'common'),
  ('CHCA','chca-32-5',103,'rare'),
  ('CHCA','chca-32-6-2',101,'many'),
  ('CHCA','chca-32-6-2',102,'common'),
  ('CHCA','chca-32-6-2',103,'rare'),
  ('CHCA','chca-32-6',101,'many'),
  ('CHCA','chca-32-6',102,'common'),
  ('CHCA','chca-32-6',103,'rare'),
  ('CHCA','chca-32-7-2',101,'many'),
  ('CHCA','chca-32-7-2',102,'common'),
  ('CHCA','chca-32-7-2',103,'rare'),
  ('CHCA','chca-32-7',101,'many'),
  ('CHCA','chca-32-7',102,'common'),
  ('CHCA','chca-32-7',103,'rare'),
  ('CHCA','chca-32-8-2',101,'many'),
  ('CHCA','chca-32-8-2',102,'common'),
  ('CHCA','chca-32-8-2',103,'rare'),
  ('CHCA','chca-32-8',101,'many'),
  ('CHCA','chca-32-8',102,'common'),
  ('CHCA','chca-32-8',103,'rare'),
  ('CHCA','chca-32-9-2',101,'common'),
  ('CHCA','chca-32-9-2',102,'common'),
  ('CHCA','chca-32-9-2',103,'rare'),
  ('CHCA','chca-32-9',101,'common'),
  ('CHCA','chca-32-9',102,'common'),
  ('CHCA','chca-32-9',103,'rare'),
  ('CHCA','chca-32-10-2',101,'common'),
  ('CHCA','chca-32-10-2',102,'common'),
  ('CHCA','chca-32-10-2',103,'rare'),
  ('CHCA','chca-32-10',101,'common'),
  ('CHCA','chca-32-10',102,'common'),
  ('CHCA','chca-32-10',103,'rare'),
  ('CHCA','chca-32-11-2',101,'common'),
  ('CHCA','chca-32-11-2',102,'common'),
  ('CHCA','chca-32-11-2',103,'rare'),
  ('CHCA','chca-32-11',101,'common'),
  ('CHCA','chca-32-11',102,'common'),
  ('CHCA','chca-32-11',103,'rare'),
  ('CHCA','chca-32-12-2',101,'common'),
  ('CHCA','chca-32-12-2',102,'common'),
  ('CHCA','chca-32-12-2',103,'rare'),
  ('CHCA','chca-32-12',101,'common'),
  ('CHCA','chca-32-12',102,'common'),
  ('CHCA','chca-32-12',103,'rare'),
  ('CHCA','chca-32-13-2',101,'rare'),
  ('CHCA','chca-32-13-2',102,'rare'),
  ('CHCA','chca-32-13-2',103,'rare'),
  ('CHCA','chca-32-13',101,'rare'),
  ('CHCA','chca-32-13',102,'rare'),
  ('CHCA','chca-32-13',103,'rare'),
  ('CHCA','chca-32-14-2',101,'rare'),
  ('CHCA','chca-32-14-2',102,'rare'),
  ('CHCA','chca-32-14-2',103,'rare'),
  ('CHCA','chca-32-14',101,'rare'),
  ('CHCA','chca-32-14',102,'rare'),
  ('CHCA','chca-32-14',103,'rare'),
  ('CHCA','chca-45-1-1',101,'many'),
  ('CHCA','chca-45-1-1',102,'common'),
  ('CHCA','chca-45-1-1',103,'rare'),
  ('CHCA','chca-45-1',101,'many'),
  ('CHCA','chca-45-1',102,'common'),
  ('CHCA','chca-45-1',103,'rare'),
  ('CHCA','chca-45-2-2',101,'many'),
  ('CHCA','chca-45-2-2',102,'common'),
  ('CHCA','chca-45-2-2',103,'rare'),
  ('CHCA','chca-45-2',101,'many'),
  ('CHCA','chca-45-2',102,'common'),
  ('CHCA','chca-45-2',103,'rare'),
  ('CHCA','chca-45-3-2',101,'many'),
  ('CHCA','chca-45-3-2',102,'common'),
  ('CHCA','chca-45-3-2',103,'rare'),
  ('CHCA','chca-45-3',101,'many'),
  ('CHCA','chca-45-3',102,'common'),
  ('CHCA','chca-45-3',103,'rare'),
  ('CHCA','chca-45-4-2',101,'many'),
  ('CHCA','chca-45-4-2',102,'common'),
  ('CHCA','chca-45-4-2',103,'rare'),
  ('CHCA','chca-45-4',101,'many'),
  ('CHCA','chca-45-4',102,'common'),
  ('CHCA','chca-45-4',103,'rare'),
  ('CHCA','chca-45-5-2',101,'many'),
  ('CHCA','chca-45-5-2',102,'common'),
  ('CHCA','chca-45-5-2',103,'rare'),
  ('CHCA','chca-45-5',101,'many'),
  ('CHCA','chca-45-5',102,'common'),
  ('CHCA','chca-45-5',103,'rare'),
  ('CHCA','chca-45-6-2',101,'many'),
  ('CHCA','chca-45-6-2',102,'common'),
  ('CHCA','chca-45-6-2',103,'rare'),
  ('CHCA','chca-45-6',101,'many'),
  ('CHCA','chca-45-6',102,'common'),
  ('CHCA','chca-45-6',103,'rare'),
  ('CHCA','chca-45-7-2',101,'common'),
  ('CHCA','chca-45-7-2',102,'common'),
  ('CHCA','chca-45-7-2',103,'rare'),
  ('CHCA','chca-45-7',101,'common'),
  ('CHCA','chca-45-7',102,'common'),
  ('CHCA','chca-45-7',103,'rare'),
  ('CHCA','chca-45-8-2',101,'rare'),
  ('CHCA','chca-45-8-2',102,'rare'),
  ('CHCA','chca-45-8-2',103,'rare'),
  ('CHCA','chca-45-8',101,'rare'),
  ('CHCA','chca-45-8',102,'rare'),
  ('CHCA','chca-45-8',103,'rare'),
  ('CHCA','chca-45-9-2',101,'rare'),
  ('CHCA','chca-45-9-2',102,'rare'),
  ('CHCA','chca-45-9-2',103,'rare'),
  ('CHCA','chca-45-9',101,'rare'),
  ('CHCA','chca-45-9',102,'rare'),
  ('CHCA','chca-45-9',103,'rare'),
  ('CHCA','chca-45-10-2',101,'rare'),
  ('CHCA','chca-45-10-2',102,'rare'),
  ('CHCA','chca-45-10-2',103,'rare'),
  ('CHCA','chca-45-10',101,'rare'),
  ('CHCA','chca-45-10',102,'rare'),
  ('CHCA','chca-45-10',103,'rare'),
  ('CHCA','chca-45-11-2',101,'rare'),
  ('CHCA','chca-45-11-2',102,'rare'),
  ('CHCA','chca-45-11-2',103,'rare'),
  ('CHCA','chca-45-11',101,'rare'),
  ('CHCA','chca-45-11',102,'rare'),
  ('CHCA','chca-45-11',103,'rare'),
  ('CHCA','chca-45-12-2',101,'rare'),
  ('CHCA','chca-45-12-2',102,'rare'),
  ('CHCA','chca-45-12-2',103,'rare'),
  ('CHCA','chca-45-12',101,'rare'),
  ('CHCA','chca-45-12',102,'rare'),
  ('CHCA','chca-45-12',103,'rare'),
  ('CHCA','chca-45-13-2',101,'rare'),
  ('CHCA','chca-45-13-2',102,'rare'),
  ('CHCA','chca-45-13-2',103,'rare'),
  ('CHCA','chca-64-1-1',101,'many'),
  ('CHCA','chca-64-1-1',102,'common'),
  ('CHCA','chca-64-1-1',103,'rare'),
  ('CHCA','chca-64-1',101,'many'),
  ('CHCA','chca-64-1',102,'common'),
  ('CHCA','chca-64-1',103,'rare'),
  ('CHCA','chca-64-2-2',101,'many'),
  ('CHCA','chca-64-2-2',102,'common'),
  ('CHCA','chca-64-2-2',103,'rare'),
  ('CHCA','chca-64-2-1',101,'many'),
  ('CHCA','chca-64-2-1',102,'common'),
  ('CHCA','chca-64-2-1',103,'rare'),
  ('CHCA','chca-64-2',101,'many'),
  ('CHCA','chca-64-2',102,'common'),
  ('CHCA','chca-64-2',103,'rare'),
  ('CHCA','chca-64-3-2',101,'many'),
  ('CHCA','chca-64-3-2',102,'common'),
  ('CHCA','chca-64-3-2',103,'rare'),
  ('CHCA','chca-64-3-1',101,'many'),
  ('CHCA','chca-64-3-1',102,'common'),
  ('CHCA','chca-64-3-1',103,'rare'),
  ('CHCA','chca-64-3',101,'many'),
  ('CHCA','chca-64-3',102,'common'),
  ('CHCA','chca-64-3',103,'rare'),
  ('CHCA','chca-64-4-2',101,'many'),
  ('CHCA','chca-64-4-2',102,'common'),
  ('CHCA','chca-64-4-2',103,'rare'),
  ('CHCA','chca-64-4-1',101,'many'),
  ('CHCA','chca-64-4-1',102,'common'),
  ('CHCA','chca-64-4-1',103,'rare'),
  ('CHCA','chca-64-4',101,'many'),
  ('CHCA','chca-64-4',102,'common'),
  ('CHCA','chca-64-4',103,'rare'),
  ('CHCA','chca-64-5-2',101,'common'),
  ('CHCA','chca-64-5-2',102,'common'),
  ('CHCA','chca-64-5-2',103,'rare'),
  ('CHCA','chca-64-5-1',101,'common'),
  ('CHCA','chca-64-5-1',102,'common'),
  ('CHCA','chca-64-5-1',103,'rare'),
  ('CHCA','chca-64-5',101,'common'),
  ('CHCA','chca-64-5',102,'common'),
  ('CHCA','chca-64-5',103,'rare'),
  ('CHCA','chca-64-6-2',101,'common'),
  ('CHCA','chca-64-6-2',102,'common'),
  ('CHCA','chca-64-6-2',103,'rare'),
  ('CHCA','chca-64-6-1',101,'common'),
  ('CHCA','chca-64-6-1',102,'common'),
  ('CHCA','chca-64-6-1',103,'rare'),
  ('CHCA','chca-64-6',101,'common'),
  ('CHCA','chca-64-6',102,'common'),
  ('CHCA','chca-64-6',103,'rare'),
  ('CHCA','chca-64-7-2',101,'rare'),
  ('CHCA','chca-64-7-2',102,'rare'),
  ('CHCA','chca-64-7-2',103,'rare'),
  ('CHCA','chca-64-7-1',101,'rare'),
  ('CHCA','chca-64-7-1',102,'rare'),
  ('CHCA','chca-64-7-1',103,'rare'),
  ('CHCA','chca-64-7',101,'rare'),
  ('CHCA','chca-64-7',102,'rare'),
  ('CHCA','chca-64-7',103,'rare'),
  ('CHCA','chca-64-8-2',101,'rare'),
  ('CHCA','chca-64-8-2',102,'rare'),
  ('CHCA','chca-64-8-2',103,'rare'),
  ('CHCA','chca-64-8-1',101,'rare'),
  ('CHCA','chca-64-8-1',102,'rare'),
  ('CHCA','chca-64-8-1',103,'rare'),
  ('CHCA','chca-90-1-1',101,'common'),
  ('CHCA','chca-90-1-1',102,'common'),
  ('CHCA','chca-90-1-1',103,'rare'),
  ('CHCA','chca-90-1',101,'common'),
  ('CHCA','chca-90-1',102,'common'),
  ('CHCA','chca-90-1',103,'rare'),
  ('CHCA','chca-90-2-2',101,'common'),
  ('CHCA','chca-90-2-2',102,'common'),
  ('CHCA','chca-90-2-2',103,'rare'),
  ('CHCA','chca-90-2',101,'common'),
  ('CHCA','chca-90-2',102,'common'),
  ('CHCA','chca-90-2',103,'rare'),
  ('CHCA','chca-90-3-2',101,'common'),
  ('CHCA','chca-90-3-2',102,'common'),
  ('CHCA','chca-90-3-2',103,'rare'),
  ('CHCA','chca-90-3',101,'common'),
  ('CHCA','chca-90-3',102,'common'),
  ('CHCA','chca-90-3',103,'rare'),
  ('CHCA','chca-90-4-2',101,'common'),
  ('CHCA','chca-90-4-2',102,'common'),
  ('CHCA','chca-90-4-2',103,'rare'),
  ('CHCA','chca-90-4',101,'common'),
  ('CHCA','chca-90-4',102,'common'),
  ('CHCA','chca-90-4',103,'rare'),
  ('CHCA','chca-90-5-2',101,'common'),
  ('CHCA','chca-90-5-2',102,'common'),
  ('CHCA','chca-90-5-2',103,'rare'),
  ('CHCA','chca-90-5',101,'common'),
  ('CHCA','chca-90-5',102,'common'),
  ('CHCA','chca-90-5',103,'rare'),
  ('CHCA','chca-90-6-2',101,'common'),
  ('CHCA','chca-90-6-2',102,'common'),
  ('CHCA','chca-90-6-2',103,'rare'),
  ('CHCA','chca-90-6',101,'common'),
  ('CHCA','chca-90-6',102,'common'),
  ('CHCA','chca-90-6',103,'rare'),
  ('CHCA','chca-120-1',101,'common'),
  ('CHCA','chca-120-1',102,'common'),
  ('CHCA','chca-120-1',103,'rare'),
  ('CHCA','chca-120-2-2',101,'common'),
  ('CHCA','chca-120-2-2',102,'common'),
  ('CHCA','chca-120-2-2',103,'rare'),
  ('CHCA','chca-120-2-1',101,'common'),
  ('CHCA','chca-120-2-1',102,'common'),
  ('CHCA','chca-120-2-1',103,'rare'),
  ('CHCA','chca-120-2',101,'common'),
  ('CHCA','chca-120-2',102,'common'),
  ('CHCA','chca-120-2',103,'rare'),
  ('CHCA','chca-120-3-2',101,'common'),
  ('CHCA','chca-120-3-2',102,'common'),
  ('CHCA','chca-120-3-2',103,'rare'),
  ('CHCA','chca-120-3-1',101,'common'),
  ('CHCA','chca-120-3-1',102,'common'),
  ('CHCA','chca-120-3-1',103,'rare'),
  ('CHCA','chca-120-3',101,'common'),
  ('CHCA','chca-120-3',102,'common'),
  ('CHCA','chca-120-3',103,'rare'),
  ('CHCA','chca-120-4-2',101,'common'),
  ('CHCA','chca-120-4-2',102,'common'),
  ('CHCA','chca-120-4-2',103,'rare'),
  ('CHCA','chca-120-4-1',101,'common'),
  ('CHCA','chca-120-4-1',102,'common'),
  ('CHCA','chca-120-4-1',103,'rare'),
  ('CHCA','chca-120-4',101,'common'),
  ('CHCA','chca-120-4',102,'common'),
  ('CHCA','chca-120-4',103,'rare'),
  ('CHCA','chca-120-5-2',101,'common'),
  ('CHCA','chca-120-5-2',102,'common'),
  ('CHCA','chca-120-5-2',103,'rare'),
  ('CHCA','chca-120-5-1',101,'common'),
  ('CHCA','chca-120-5-1',102,'common'),
  ('CHCA','chca-120-5-1',103,'rare'),
  ('CHCA','chca-120-5',101,'common'),
  ('CHCA','chca-120-5',102,'common'),
  ('CHCA','chca-120-5',103,'rare'),
  ('CHCA','chca-120-6-2',101,'common'),
  ('CHCA','chca-120-6-2',102,'common'),
  ('CHCA','chca-120-6-2',103,'rare'),
  ('CHCA','chca-120-6-1',101,'common'),
  ('CHCA','chca-120-6-1',102,'common'),
  ('CHCA','chca-120-6-1',103,'rare'),
  ('CHCA','chca-120-6',101,'common'),
  ('CHCA','chca-120-6',102,'common'),
  ('CHCA','chca-120-6',103,'rare'),
  ('CHCA','chca-120-7-2',101,'common'),
  ('CHCA','chca-120-7-2',102,'common'),
  ('CHCA','chca-120-7-2',103,'rare'),
  ('CHCA','chca-120-7-1',101,'common'),
  ('CHCA','chca-120-7-1',102,'common'),
  ('CHCA','chca-120-7-1',103,'rare'),
  ('CHCA','chca-120-7',101,'common'),
  ('CHCA','chca-120-7',102,'common'),
  ('CHCA','chca-120-7',103,'rare'),
  ('CHCA','chca-150-1-1',101,'common'),
  ('CHCA','chca-150-1-1',102,'common'),
  ('CHCA','chca-150-1-1',103,'rare'),
  ('CHCA','chca-150-1',101,'common'),
  ('CHCA','chca-150-1',102,'common'),
  ('CHCA','chca-150-1',103,'rare'),
  ('CHCA','chca-150-2-2',101,'common'),
  ('CHCA','chca-150-2-2',102,'common'),
  ('CHCA','chca-150-2-2',103,'rare'),
  ('CHCA','chca-150-2-1',101,'common'),
  ('CHCA','chca-150-2-1',102,'common'),
  ('CHCA','chca-150-2-1',103,'rare'),
  ('CHCA','chca-150-2',101,'common'),
  ('CHCA','chca-150-2',102,'common'),
  ('CHCA','chca-150-2',103,'rare'),
  ('CHCA','chca-150-3-2',101,'common'),
  ('CHCA','chca-150-3-2',102,'common'),
  ('CHCA','chca-150-3-2',103,'rare'),
  ('CHCA','chca-150-3-1',101,'common'),
  ('CHCA','chca-150-3-1',102,'common'),
  ('CHCA','chca-150-3-1',103,'rare'),
  ('CHCA','chca-150-3',101,'common'),
  ('CHCA','chca-150-3',102,'common'),
  ('CHCA','chca-150-3',103,'rare'),
  ('CHCA','chca-150-4-2',101,'common'),
  ('CHCA','chca-150-4-2',102,'common'),
  ('CHCA','chca-150-4-2',103,'rare'),
  ('CHCA','chca-150-4-1',101,'common'),
  ('CHCA','chca-150-4-1',102,'common'),
  ('CHCA','chca-150-4-1',103,'rare'),
  ('CHCA','chca-150-4',101,'common'),
  ('CHCA','chca-150-4',102,'common'),
  ('CHCA','chca-150-4',103,'rare'),
  ('CHCA','chca-150-5-2',101,'common'),
  ('CHCA','chca-150-5-2',102,'common'),
  ('CHCA','chca-150-5-2',103,'rare'),
  ('CHCA','chca-150-5-1',101,'common'),
  ('CHCA','chca-150-5-1',102,'common'),
  ('CHCA','chca-150-5-1',103,'rare'),
  ('CHCA','chca-150-5',101,'common'),
  ('CHCA','chca-150-5',102,'common'),
  ('CHCA','chca-150-5',103,'rare'),
  ('CHCA','chca-150-6-2',101,'common'),
  ('CHCA','chca-150-6-2',102,'common'),
  ('CHCA','chca-150-6-2',103,'rare'),
  ('CHCA','chca-150-6-1',101,'common'),
  ('CHCA','chca-150-6-1',102,'common'),
  ('CHCA','chca-150-6-1',103,'rare'),
  ('CHCA','chca-150-6',101,'common'),
  ('CHCA','chca-150-6',102,'common'),
  ('CHCA','chca-150-6',103,'rare'),
  ('CHCA','chca-200-1-0-1',101,'rare'),
  ('CHCA','chca-200-1-0-1',102,'common'),
  ('CHCA','chca-200-1-0-1',103,'rare'),
  ('CHCA','chca-200-1-1',101,'rare'),
  ('CHCA','chca-200-1-1',102,'common'),
  ('CHCA','chca-200-1-1',103,'rare'),
  ('CHCA','chca-200-1',101,'rare'),
  ('CHCA','chca-200-1',102,'common'),
  ('CHCA','chca-200-1',103,'rare'),
  ('CHCA','chca-200-2-0-2',101,'rare'),
  ('CHCA','chca-200-2-0-2',102,'common'),
  ('CHCA','chca-200-2-0-2',103,'rare'),
  ('CHCA','chca-200-2-2',101,'rare'),
  ('CHCA','chca-200-2-2',102,'common'),
  ('CHCA','chca-200-2-2',103,'rare'),
  ('CHCA','chca-200-2-1',101,'rare'),
  ('CHCA','chca-200-2-1',102,'common'),
  ('CHCA','chca-200-2-1',103,'rare'),
  ('CHCA','chca-200-2',101,'rare'),
  ('CHCA','chca-200-2',102,'common'),
  ('CHCA','chca-200-2',103,'rare'),
  ('CHCA','chca-200-3-0-2',101,'rare'),
  ('CHCA','chca-200-3-0-2',102,'common'),
  ('CHCA','chca-200-3-0-2',103,'rare'),
  ('CHCA','chca-200-3-1-1',101,'rare'),
  ('CHCA','chca-200-3-1-1',102,'common'),
  ('CHCA','chca-200-3-1-1',103,'rare'),
  ('CHCA','chca-200-3-2',101,'rare'),
  ('CHCA','chca-200-3-2',102,'common'),
  ('CHCA','chca-200-3-2',103,'rare'),
  ('CHCA','chca-200-3-0-1',101,'rare'),
  ('CHCA','chca-200-3-0-1',102,'common'),
  ('CHCA','chca-200-3-0-1',103,'rare'),
  ('CHCA','chca-200-3-1',101,'rare'),
  ('CHCA','chca-200-3-1',102,'common'),
  ('CHCA','chca-200-3-1',103,'rare'),
  ('CHCA','chca-200-3',101,'rare'),
  ('CHCA','chca-200-3',102,'common'),
  ('CHCA','chca-200-3',103,'rare'),
  ('CHCA','chca-200-4-0-2',101,'rare'),
  ('CHCA','chca-200-4-0-2',102,'common'),
  ('CHCA','chca-200-4-0-2',103,'rare'),
  ('CHCA','chca-200-4-2',101,'rare'),
  ('CHCA','chca-200-4-2',102,'common'),
  ('CHCA','chca-200-4-2',103,'rare'),
  ('CHCA','chca-200-4-1',101,'rare'),
  ('CHCA','chca-200-4-1',102,'common'),
  ('CHCA','chca-200-4-1',103,'rare'),
  ('CHCA','chca-200-4',101,'rare'),
  ('CHCA','chca-200-4',102,'common'),
  ('CHCA','chca-200-4',103,'rare'),
  ('CHCA','chca-320-1-1',101,'rare'),
  ('CHCA','chca-320-1-1',102,'rare'),
  ('CHCA','chca-320-1-1',103,'rare'),
  ('CHCA','chca-320-1',101,'rare'),
  ('CHCA','chca-320-1',102,'rare'),
  ('CHCA','chca-320-1',103,'rare'),
  ('CHCA','chca-320-2-2',101,'rare'),
  ('CHCA','chca-320-2-2',102,'rare'),
  ('CHCA','chca-320-2-2',103,'rare'),
  ('CHCA','chca-320-2-1',101,'rare'),
  ('CHCA','chca-320-2-1',102,'rare'),
  ('CHCA','chca-320-2-1',103,'rare'),
  ('CHCA','chca-320-2',101,'rare'),
  ('CHCA','chca-320-2',102,'rare'),
  ('CHCA','chca-320-2',103,'rare'),
  ('CHCA','chca-320-3-2',101,'rare'),
  ('CHCA','chca-320-3-2',102,'rare'),
  ('CHCA','chca-320-3-2',103,'rare'),
  ('CHCA','chca-320-3-1',101,'rare'),
  ('CHCA','chca-320-3-1',102,'rare'),
  ('CHCA','chca-320-3-1',103,'rare'),
  ('MOVITEK','movitek-10-1',101,'many'),
  ('MOVITEK','movitek-10-1',102,'common'),
  ('MOVITEK','movitek-10-1',103,'rare'),
  ('MOVITEK','movitek-10-2',101,'many'),
  ('MOVITEK','movitek-10-2',102,'common'),
  ('MOVITEK','movitek-10-2',103,'rare'),
  ('MOVITEK','movitek-10-3',101,'many'),
  ('MOVITEK','movitek-10-3',102,'common'),
  ('MOVITEK','movitek-10-3',103,'rare'),
  ('MOVITEK','movitek-10-4',101,'many'),
  ('MOVITEK','movitek-10-4',102,'common'),
  ('MOVITEK','movitek-10-4',103,'rare'),
  ('MOVITEK','movitek-10-5',101,'many'),
  ('MOVITEK','movitek-10-5',102,'common'),
  ('MOVITEK','movitek-10-5',103,'rare'),
  ('MOVITEK','movitek-10-6',101,'many'),
  ('MOVITEK','movitek-10-6',102,'common'),
  ('MOVITEK','movitek-10-6',103,'rare'),
  ('MOVITEK','movitek-10-7',101,'many'),
  ('MOVITEK','movitek-10-7',102,'common'),
  ('MOVITEK','movitek-10-7',103,'rare'),
  ('MOVITEK','movitek-10-8',101,'many'),
  ('MOVITEK','movitek-10-8',102,'common'),
  ('MOVITEK','movitek-10-8',103,'rare'),
  ('MOVITEK','movitek-10-9',101,'many'),
  ('MOVITEK','movitek-10-9',102,'common'),
  ('MOVITEK','movitek-10-9',103,'rare'),
  ('MOVITEK','movitek-10-10',101,'many'),
  ('MOVITEK','movitek-10-10',102,'common'),
  ('MOVITEK','movitek-10-10',103,'rare'),
  ('MOVITEK','movitek-10-11',101,'many'),
  ('MOVITEK','movitek-10-11',102,'common'),
  ('MOVITEK','movitek-10-11',103,'rare'),
  ('MOVITEK','movitek-10-12',101,'many'),
  ('MOVITEK','movitek-10-12',102,'common'),
  ('MOVITEK','movitek-10-12',103,'rare'),
  ('MOVITEK','movitek-10-13',101,'many'),
  ('MOVITEK','movitek-10-13',102,'common'),
  ('MOVITEK','movitek-10-13',103,'rare'),
  ('MOVITEK','movitek-10-14',101,'many'),
  ('MOVITEK','movitek-10-14',102,'common'),
  ('MOVITEK','movitek-10-14',103,'rare'),
  ('MOVITEK','movitek-10-15',101,'many'),
  ('MOVITEK','movitek-10-15',102,'common'),
  ('MOVITEK','movitek-10-15',103,'rare'),
  ('MOVITEK','movitek-10-16',101,'many'),
  ('MOVITEK','movitek-10-16',102,'common'),
  ('MOVITEK','movitek-10-16',103,'rare'),
  ('MOVITEK','movitek-10-17',101,'many'),
  ('MOVITEK','movitek-10-17',102,'common'),
  ('MOVITEK','movitek-10-17',103,'rare'),
  ('MOVITEK','movitek-10-18',101,'many'),
  ('MOVITEK','movitek-10-18',102,'common'),
  ('MOVITEK','movitek-10-18',103,'rare'),
  ('MOVITEK','movitek-10-19',101,'many'),
  ('MOVITEK','movitek-10-19',102,'common'),
  ('MOVITEK','movitek-10-19',103,'rare'),
  ('MOVITEK','movitek-10-20',101,'many'),
  ('MOVITEK','movitek-10-20',102,'common'),
  ('MOVITEK','movitek-10-20',103,'rare'),
  ('MOVITEK','movitek-10-21',101,'many'),
  ('MOVITEK','movitek-10-21',102,'common'),
  ('MOVITEK','movitek-10-21',103,'rare'),
  ('MOVITEK','movitek-15-1',101,'many'),
  ('MOVITEK','movitek-15-1',102,'common'),
  ('MOVITEK','movitek-15-1',103,'rare'),
  ('MOVITEK','movitek-15-2',101,'many'),
  ('MOVITEK','movitek-15-2',102,'common'),
  ('MOVITEK','movitek-15-2',103,'rare'),
  ('MOVITEK','movitek-15-3',101,'many'),
  ('MOVITEK','movitek-15-3',102,'common'),
  ('MOVITEK','movitek-15-3',103,'rare'),
  ('MOVITEK','movitek-15-4',101,'many'),
  ('MOVITEK','movitek-15-4',102,'common'),
  ('MOVITEK','movitek-15-4',103,'rare'),
  ('MOVITEK','movitek-15-5',101,'many'),
  ('MOVITEK','movitek-15-5',102,'common'),
  ('MOVITEK','movitek-15-5',103,'rare'),
  ('MOVITEK','movitek-15-6',101,'many'),
  ('MOVITEK','movitek-15-6',102,'common'),
  ('MOVITEK','movitek-15-6',103,'rare'),
  ('MOVITEK','movitek-15-7',101,'many'),
  ('MOVITEK','movitek-15-7',102,'common'),
  ('MOVITEK','movitek-15-7',103,'rare'),
  ('MOVITEK','movitek-15-8',101,'many'),
  ('MOVITEK','movitek-15-8',102,'common'),
  ('MOVITEK','movitek-15-8',103,'rare'),
  ('MOVITEK','movitek-15-9',101,'many'),
  ('MOVITEK','movitek-15-9',102,'common'),
  ('MOVITEK','movitek-15-9',103,'rare'),
  ('MOVITEK','movitek-15-10',101,'many'),
  ('MOVITEK','movitek-15-10',102,'common'),
  ('MOVITEK','movitek-15-10',103,'rare'),
  ('MOVITEK','movitek-15-11',101,'many'),
  ('MOVITEK','movitek-15-11',102,'common'),
  ('MOVITEK','movitek-15-11',103,'rare'),
  ('MOVITEK','movitek-15-12',101,'many'),
  ('MOVITEK','movitek-15-12',102,'common'),
  ('MOVITEK','movitek-15-12',103,'rare'),
  ('MOVITEK','movitek-15-13',101,'common'),
  ('MOVITEK','movitek-15-13',102,'common'),
  ('MOVITEK','movitek-15-13',103,'rare'),
  ('MOVITEK','movitek-15-14',101,'common'),
  ('MOVITEK','movitek-15-14',102,'common'),
  ('MOVITEK','movitek-15-14',103,'rare'),
  ('MOVITEK','movitek-15-15',101,'common'),
  ('MOVITEK','movitek-15-15',102,'common'),
  ('MOVITEK','movitek-15-15',103,'rare'),
  ('MOVITEK','movitek-15-16',101,'common'),
  ('MOVITEK','movitek-15-16',102,'common'),
  ('MOVITEK','movitek-15-16',103,'rare'),
  ('MOVITEK','movitek-15-17',101,'common'),
  ('MOVITEK','movitek-15-17',102,'common'),
  ('MOVITEK','movitek-15-17',103,'rare');

CREATE OR REPLACE FUNCTION keystock.pump_slot_code_v50226(family text, slot integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
  select family||':'||case when family='BPT' and slot=0 then 'SKU'
    when family in ('CHCA','MOVITEK') then family||case slot when 101 then '' when 102 then 'S' when 103 then 'N' end when family in ('BSW-G','BSS','JET','BMB','POOL') then case slot when 11 then 'MA' when 1 then 'M' when 3 then 'T' end
    else slot||'Ph' end
$function$;

CREATE OR REPLACE FUNCTION keystock.pump_model_name_v50226(family text, model text, slot integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
  select case
    when family in ('CHCA','MOVITEK') then split_part(model,' ',1)||
      case slot when 101 then '' when 102 then 'S' when 103 then 'N' end||substr(model,strpos(model,' '))
    when family='PM' then model
    else model||case when family in ('BSW-G','BSS','JET','BMB','POOL') then case slot when 11 then 'MA' when 1 then 'M' when 3 then 'T' end
    else case slot when 3 then 'T' else '' end end end
$function$;

CREATE OR REPLACE FUNCTION keystock.horizontal_pump_in_scope(requested_family text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select requested_family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK') and auth.uid() is not null
    and public.keysuite_has_access() is true and (
        (requested_family in ('BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK') and lower(public.keysuite_current_role())='owner'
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
  select coalesce(family,'') not in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BGSH') or keystock.horizontal_pump_in_scope(family)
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
            case when c.phase=0 then ''
                 when m.family in ('CHCA','MOVITEK') then ' · '||m.outlet
                 else ' · ' || case c.phase when 11 then '1 Phase Auto' when 1 then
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
  if family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BGSH') and (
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
      if split_part(k,':',1) in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BGSH') then
        if not keystock.horizontal_pump_family_visible(split_part(k,':',1)) then
          raise exception 'The pump series is outside your stock authority' using errcode='42501';
        end if;
        if not keystock.horizontal_pump_valid_variant(k,requested_variant) then
          raise exception 'Select the exact catalogue configuration' using errcode='23514';
        end if;
      end if;
      if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS','DPV_A','DPV_B','DPHM','DRV','HU2','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK') then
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
      from public.ks_oem_brands b where b.company_id=p_company and b.active is distinct from false and b.brand_key='dp' union all select b.id::text,unnest(array['BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'])
      from public.ks_oem_brands b where b.company_id=p_company and b.active is distinct from false
        and lower(trim(b.brand_name))='b.g.reich'
      union all select b.id::text,unnest(array['B','BCP','BDX','BFI','BGF','BFI-A','BHI','BGJ','BRH','BSI','BSV','BSW','CHC_G1','CHC_G2','CR','ES','G','ISO','KV','MOTOR','ENGINE','HSC']) from public.ks_oem_brands b where b.company_id=p_company and coalesce(b.active,true) and (lower(b.brand_type)='master' or lower(b.brand_name)='b.g.reich') union select b.id::text,case when upper(m.master_family)='CHC' then 'CHC_G2' else upper(m.master_family) end from public.ks_oem_brand_family_map m join public.ks_oem_brands b on b.id=m.brand_id and b.company_id=m.company_id where m.company_id=p_company and coalesce(b.active,true) and coalesce(m.active,true) and lower(b.brand_name) not in ('keylargo','gws') and (lower(b.brand_type) is distinct from 'master' and lower(b.brand_name)<>'b.g.reich') and (upper(m.master_family)='CHC' or upper(m.master_family)=any(keysuite_staff.oem_price_groups()))) select coalesce(jsonb_agg(brand||'|'||series order by brand,series),'[]'::jsonb) from entries cross join account where scope ? (brand||'|'||series) or (series='GWS' and scope ? 'GWS|TANK') or (series in ('CHC_G1','CHC_G2') and scope ? (brand||'|CHC')) or (scope ? (brand||'|*') and (series<>'G' or role='owner'))
        or (series in ('BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK') and role='owner' and exists (
          select 1 from public.ks_oem_brands b where b.company_id=p_company and b.id::text=brand
            and b.active is distinct from false and lower(trim(b.brand_name))='b.g.reich'
        )); $function$;

CREATE OR REPLACE FUNCTION keysuite_staff.customer_price_access(p_customer text, p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select coalesce((select keysuite_staff.account_price_keys(c.company_id,auth.uid()) ? p_key and case when (right(p_key,4)='|BSI' or right(p_key,4)='|BHI' or right(p_key,4)='|BRH' or right(p_key,6)='|BFI-A' or right(p_key,4)='|BDX' or split_part(p_key,'|',2) in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK') or split_part(p_key,'|',2) in ('DPV_A','DPV_B','DPHM','DRV','HU2')) and c.staff_pricing_mode='live' and c.staff_pricing_profile_id is not null then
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
 if p_product_code is null or p_product_code not in ('B','BASEPLATE','BCP','BDX','BFI','BGF','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BFI-A','BHI','BGJ','BRH','BSI','DPV_A','DPV_B','DPHM','DRV','HU2','ENGINE','HSC','G','BSV','BSW','CHC_G1','CHC_G2','COUPLING','CR','ES','GWS','ISO','KEYPLC','KV','MANIFOLD','MOTOR') then raise exception 'Unknown product family'; end if;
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
        and (source->>'motor_phase') is not distinct from case when c.phase=0 then null when c.phase in (3,101,102,103) then '3Ph' else '1Ph' end
        and (source->>'pump_material') is not distinct from case requested_family
          when 'BPT' then null when 'BMB' then 'CI / CI / CS'
          when 'POOL' then 'Technopolymer'
          when 'PM' then case m.product_group when 'Mini' then 'Technopolymer'
            when 'SIL-PM' then 'CI / CI / SS' else 'Stainless Steel 304' end
          when 'CHCA' then case c.phase when 102 then 'Stainless Steel 304'
            when 103 then 'Stainless Steel 316' else 'Standard construction' end
          when 'MOVITEK' then case c.phase when 102 then 'Stainless Steel 304'
            when 103 then 'Stainless Steel 316' else 'Standard construction' end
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
  if wanted_family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BGSH') then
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
        '$.** ? (@.product_family == "DPV_A" || @.product_family == "DPV_B" || @.product_family == "DPHM" || @.product_family == "DRV" || @.product_family == "HU2" || @.product_family == "BHI" || @.product_family == "BSI" || @.product_family == "BDX" || @.product_family == "BGH" || @.product_family == "BGSH" || @.product_family == "BGCH" || @.product_family == "BSW-G" || @.product_family == "BWO" || @.product_family == "DIVERTRON" || @.product_family == "SLJ" || @.product_family == "DRAINAGE" || @.product_family == "SLK" || @.product_family == "BKP-A" || @.product_family == "BPF" || @.product_family == "BSS" || @.product_family == "JET" || @.product_family == "BWD" || @.product_family == "BMB" || @.product_family == "BPT" || @.product_family == "POOL" || @.product_family == "PM" || @.product_family == "CHCA" || @.product_family == "MOVITEK")'))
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
      )) when m.family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','SLK','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK') then jsonb_build_object('catalogue_variants',(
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


-- Independent seal schedules. The blank company ID marks the approved source defaults.
create table public.ks_vertical_seal_prices_v50231 (
  company_id text not null default public.keysuite_current_company_id(),
  family text not null,
  seal_group text not null,
  ca_sic numeric(12,2) not null check(ca_sic>=0),
  sic_sic numeric(12,2) not null check(sic_sic>=0),
  tc_tic numeric(12,2) not null check(tc_tic>=0),
  primary key(company_id,family,seal_group),
  check((family='CHCA' and seal_group in ('1–5','8–20','32–90','120–200','320'))
    or (family='MOVITEK' and seal_group='8–20'))
);
alter table public.ks_vertical_seal_prices_v50231 enable row level security;
revoke all on public.ks_vertical_seal_prices_v50231 from public, anon, authenticated;
grant select,insert,update on public.ks_vertical_seal_prices_v50231 to authenticated;
create policy read_series_seals_v50231 on public.ks_vertical_seal_prices_v50231 for select to authenticated using (
  company_id in ('', public.keysuite_current_company_id()) and keystock.horizontal_pump_in_scope(family)
  and (public.keysuite_can_view_costing_breakdown_v50031()
       or public.keysuite_permission_level_textid_v40401('manage_price_list') in ('view','full'))
);
create policy insert_series_seals_v50231 on public.ks_vertical_seal_prices_v50231 for insert to authenticated with check (
  company_id<>'' and company_id=public.keysuite_current_company_id() and keystock.horizontal_pump_in_scope(family)
  and public.keysuite_permission_level_textid_v40401('manage_price_list')='full'
);
create policy update_series_seals_v50231 on public.ks_vertical_seal_prices_v50231 for update to authenticated using (
  company_id<>'' and company_id=public.keysuite_current_company_id() and keystock.horizontal_pump_in_scope(family)
  and public.keysuite_permission_level_textid_v40401('manage_price_list')='full'
) with check (
  company_id<>'' and company_id=public.keysuite_current_company_id() and keystock.horizontal_pump_in_scope(family)
  and public.keysuite_permission_level_textid_v40401('manage_price_list')='full'
);

insert into public.ks_vertical_seal_prices_v50231 (company_id,family,seal_group,ca_sic,sic_sic,tc_tic) values
  ('','CHCA','1–5',0,250,350),
  ('','CHCA','8–20',0,300,400),
  ('','CHCA','32–90',0,500,600),
  ('','CHCA','120–200',0,800,900),
  ('','CHCA','320',0,1000,1200),
  ('','MOVITEK','8–20',0,300,400);


do $verify$
begin
  if (select count(*) from public.ks_horizontal_pump_configurations where family='POOL')<>18
    or (select count(*) from public.ks_horizontal_pump_configurations where family='PM')<>12
    or (select count(*) from public.ks_horizontal_pump_configurations where family='CHCA')<>1194
    or (select count(*) from public.ks_horizontal_pump_configurations where family='MOVITEK')<>114
    or not array['POOL','PM','CHCA','MOVITEK']::text[] <@ keysuite_staff.oem_price_groups()
  then raise exception 'V5.02.31 catalogue verification failed'; end if;
end $verify$;

commit;
