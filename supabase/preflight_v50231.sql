-- Read-only baseline verification. Save the result for comparison after application.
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
), checks as (
  select e.signature,md5(pg_get_functiondef(p.oid)) is not distinct from fingerprint
     and pg_get_userbyid(p.proowner) is not distinct from owner_name
     and p.proacl::text is not distinct from acl as matched
  from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)
)
select
  (select bool_and(matched) from checks) as functions_ok,
  (select coalesce(jsonb_agg(signature order by signature) filter(where not matched),'[]') from checks) as function_mismatches,
  (select jsonb_object_agg(name,version) from supabase_migrations.schema_migrations
    where name in ('v50230_bpt_bmb_hsc','v50231_pump_catalogues')) as ledger,
  keysuite_staff.oem_price_groups() as brand_groups,
  (select count(*) from public.ks_horizontal_pump_configurations where family='BPT') as bpt_configurations,
  (select count(*) from public.ks_horizontal_pump_configurations where family='BMB') as bmb_configurations,
  (select count(*) from public.ks_hsc_catalogue where id in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30')) as hsc_additions,
  (select md5(string_agg((to_jsonb(m)-'max_rpm')::text,E'\n' order by m.family,m.id))
     from public.ks_horizontal_pump_models m where family not in ('POOL','PM','CHCA','MOVITEK')) as prior_models,
  (select md5(string_agg((to_jsonb(c)-'default_rarity')::text,E'\n' order by c.family,c.model_id,c.phase))
     from public.ks_horizontal_pump_configurations c where family not in ('POOL','PM','CHCA','MOVITEK')) as prior_configurations,
  (select md5(string_agg(to_jsonb(h)::text,E'\n' order by h.id)) from public.ks_hsc_catalogue h) as prior_hsc,
  (select md5(coalesce(string_agg(to_jsonb(p)::text,E'\n' order by p.company_id,p.family,p.model_id,p.phase,p.currency),''))
     from public.ks_horizontal_pump_prices p where family not in ('POOL','PM','CHCA','MOVITEK')) as prior_prices,
  (select md5(coalesce(string_agg(to_jsonb(r)::text,E'\n' order by r.company_id,r.family,r.currency),''))
     from public.ks_horizontal_pump_rates r where family not in ('POOL','PM','CHCA','MOVITEK')) as prior_rates,
  (select md5(coalesce(string_agg(to_jsonb(b)::text,E'\n' order by b.id),''))
     from public.ks_oem_brand_family_map b) as prior_brand_mapping,
  (select md5(string_agg(to_jsonb(p)::text,E'\n' order by tablename,policyname))
     from pg_policies p where schemaname='public' and (tablename like 'ks_horizontal_pump_%' or tablename like 'ks_hsc_%')) as catalogue_policy_digest,
  (select md5(string_agg(pg_get_triggerdef(oid),E'\n' order by tgrelid,tgname))
     from pg_trigger where not tgisinternal and tgrelid in ('keystock.configurations'::regclass,'keystock.stock_events'::regclass)) as stock_trigger_digest,
  (select count(*) from public.ks_horizontal_pump_models where family in ('POOL','PM','CHCA','MOVITEK')) as target_models,
  (select bool_and(coalesce(c.convalidated and pg_get_constraintdef(c.oid)=e.def,false))
    from (values ('pump_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''SLJ''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''SLK''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text, ''BMB''::text, ''BPT''::text])))'),
       ('pump_rate_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''SLJ''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''SLK''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text, ''BMB''::text, ''BPT''::text])))'),
       ('pump_slot_v50228','CHECK ((((family = ANY (ARRAY[''BGH''::text, ''BWO''::text, ''BPF''::text, ''JET''::text])) AND (phase = ANY (ARRAY[1, 3]))) OR ((family = ''BSW-G''::text) AND (phase = ANY (ARRAY[11, 1, 3]))) OR ((family = ''BSS''::text) AND (phase = ANY (ARRAY[11, 3]))) OR ((family = ANY (ARRAY[''BGSH''::text, ''BGCH''::text, ''SLJ''::text, ''SLK''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''BKP-A''::text, ''BWD''::text])) AND (phase = 1)) OR ((family = ''BMB''::text) AND ((phase = 3) OR ((phase = 1) AND (model_id <> ''bmb-25g7-3''::text)))) OR ((family = ''BPT''::text) AND (phase = 0))))'),
       ('pump_model_id_v50226','CHECK ((((family = ''BGCH''::text) AND (id = ''bgsh-2-5''::text) AND (model = ''BGCH 2-5''::text)) OR ((family <> ''BGCH''::text) AND (id = lower(replace(model, '' ''::text, ''-''::text))) AND (starts_with(upper(model), (family || '' ''::text)) OR ((family = ''BSW-G''::text) AND starts_with(model, ''BSW ''::text))))))'),
       ('pump_ratings_v50230','CHECK ((((family = ''BPT''::text) AND (capacity_l IS NOT NULL) AND (capacity_l > 0) AND (kw IS NULL) AND (hp IS NULL) AND (product_group = ANY (ARRAY[''Inline''::text, ''Vertical''::text])) AND (max_pressure = (10)::numeric)) OR ((family <> ''BPT''::text) AND (capacity_l IS NULL) AND (kw IS NOT NULL) AND (hp IS NOT NULL))))'),
       ('pump_pressure_v50228','CHECK (((max_pressure IS NOT NULL) OR (family = ANY (ARRAY[''BSS''::text, ''BMB''::text]))))')) e(name,def)
    left join pg_constraint c on c.conname=e.name and c.connamespace='public'::regnamespace) as constraints_ok;
