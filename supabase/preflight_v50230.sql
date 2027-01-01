-- Read-only. Save this result immediately before authorized application.
with expected(signature,fingerprint,owner_name,acl) as (values
  ('keystock.pump_slot_code_v50226(text,integer)','387354723588d246223c8e299ef2663e','postgres','{postgres=X/postgres}'),
  ('keystock.pump_model_name_v50226(text,text,integer)','a32b8e9748393fead8f118a7e3b90388','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_in_scope(text)','b953cb2d1656b7093791ac0792da9192','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.horizontal_pump_family_visible(text)','04bf5ec02c2ac3b084d61ee4833e73a0','postgres','{postgres=X/postgres}'),
  ('keystock.catalog()','397be423b117d6290cdfc88094412ee2','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_configuration_guard()','9364ab4d73344d6dbcb4e5a5633f3561','postgres','{postgres=X/postgres}'),
  ('keystock.receipt_configuration_v102(text,text,jsonb,text)','8478471e6ab67925b1ee44cbe1a5650f','postgres','{postgres=X/postgres}'),
  ('keysuite_staff.account_price_keys(text,uuid)','ddc5bb804415375090fc13e42c5e40f3','postgres','{postgres=X/postgres}'),
  ('keysuite_staff.customer_price_access(text,text)','b5f3f9c62dcee741de2173c43cb7f603','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.category_rule_v50089(text,text,jsonb,text)','85134ab482980e062ad35eb5829e02df','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','435fe1cd2c58737c33f37cf02890a76d','postgres','{postgres=X/postgres}'),
  ('keystock.dp_check_commercial(jsonb,text,text)','ceeb3e175f7fe3986b236be2763fe6a5','postgres','{postgres=X/postgres}'),
  ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','42e58148214fd869cd3480fb6848994e','postgres','{postgres=X/postgres}'),
  ('keysuite_quick_stock_v50210(text[])','a58b15890a38433b3de9e0a3c118c852','postgres','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'),
  ('keystock.receipt_status_v50226(uuid)','425066fafc9dd1e2f8d31c110bcc9a5c','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.catalogue_before_v50120()','3e3bf07c5ed003c8fea969ec2071ac88','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_event_guard()','686aac6d35f85023566dcfed71299538','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_valid_variant(text,text)','59c9703693a84ec06521e57e6ba5d7d6','postgres','{postgres=X/postgres}'),
  ('keystock.reporting_v50205(text)','2047ed47f9de6bc55499a8156683973b','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keysuite_receipt_status_v50226(uuid)','6e6cb0cf519d4c801004aec75b1920a9','postgres','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'),
  ('keysuite_staff.oem_price_groups()','d665ae655afd236c81573f40b5b1ef5c','postgres','{postgres=X/postgres}'),
  ('keysuite_save_oem_series_mapping_v41503(jsonb)','9fdd3ed725c7613b49ddd352bb289c9a','postgres','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}'),
  ('keysuite_save_customer_price_preference_v41710(text,jsonb)','65972ceecdbb247daeedeb6cfa432192','postgres','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}')
), functions as (
  select e.signature, md5(pg_get_functiondef(p.oid)) is not distinct from e.fingerprint as definition_ok,
    p.oid is not null and pg_get_userbyid(p.proowner)=e.owner_name and p.proacl::text is not distinct from e.acl as authority_ok
  from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)
),
constraints(relation_name, constraint_name, definition) as (values
  ('ks_horizontal_pump_configurations','pump_slot_v50228','CHECK ((((family = ANY (ARRAY[''BGH''::text, ''BWO''::text, ''BPF''::text, ''JET''::text])) AND (phase = ANY (ARRAY[1, 3]))) OR ((family = ''BSW-G''::text) AND (phase = ANY (ARRAY[11, 1, 3]))) OR ((family = ''BSS''::text) AND (phase = ANY (ARRAY[11, 3]))) OR ((family = ANY (ARRAY[''BGSH''::text, ''BGCH''::text, ''SLJ''::text, ''SLK''::text, ''DIVERTRON''::text, ''DRAINAGE''::text, ''BKP-A''::text, ''BWD''::text])) AND (phase = 1))))'),
  ('ks_horizontal_pump_models','pump_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''DIVERTRON''::text, ''SLJ''::text, ''SLK''::text, ''DRAINAGE''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text])))'),
  ('ks_horizontal_pump_models','pump_pressure_v50228','CHECK (((max_pressure IS NOT NULL) OR (family = ''BSS''::text)))'),
  ('ks_horizontal_pump_rates','pump_rate_family_v50228','CHECK ((family = ANY (ARRAY[''BGH''::text, ''BGCH''::text, ''BSW-G''::text, ''BWO''::text, ''DIVERTRON''::text, ''SLJ''::text, ''SLK''::text, ''DRAINAGE''::text, ''BGSH''::text, ''BKP-A''::text, ''BPF''::text, ''BSS''::text, ''JET''::text, ''BWD''::text])))')
)
select
  (select jsonb_object_agg(signature, jsonb_build_object('definition',definition_ok,'authority',authority_ok)) from functions) as function_checks,
  (select bool_and(definition_ok and authority_ok) from functions) as functions_ok,
  (select jsonb_object_agg(name,version) from supabase_migrations.schema_migrations
    where name in ('v50229_brand_mapping_bwd','stock_valuation_export_model','v50230_bpt_bmb_hsc')) as hosted_ledger,
  keysuite_staff.oem_price_groups() as brand_groups,
  (select jsonb_object_agg(family,n) from (select family,count(*) n from public.ks_horizontal_pump_configurations group by family) c) as counts,
  (select jsonb_object_agg(c.relname,jsonb_build_object('rls',c.relrowsecurity,'owner',pg_get_userbyid(c.relowner),'acl',c.relacl::text))
   from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='r'
     and (c.relname like 'ks_horizontal_pump_%' or c.relname in ('ks_hsc_catalogue','ks_hsc_price_overrides'))) as table_authority,
  (select md5(string_agg(to_jsonb(p)::text,E'\n' order by tablename,policyname)) from pg_policies p where schemaname='public'
     and (tablename like 'ks_horizontal_pump_%' or tablename like 'ks_hsc_%')) as catalogue_policy_digest,
  (select md5(string_agg(pg_get_triggerdef(t.oid),E'\n' order by t.tgrelid,t.tgname)) from pg_trigger t where not t.tgisinternal
     and t.tgrelid in ('keystock.stock_events'::regclass,'keystock.configurations'::regclass)) as stock_trigger_digest,
  (select md5(string_agg(to_jsonb(c)::text,E'\n' order by c.family,c.model_id,c.phase))
   from public.ks_horizontal_pump_configurations c where c.family not in ('BMB','BPT')) as prior_configuration_digest,
  (select md5(string_agg(to_jsonb(c)::text,E'\n' order by c.id)) from public.ks_hsc_catalogue c
   where id not in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30')) as prior_hsc_catalogue_digest,
  (select md5(string_agg((to_jsonb(m)-'capacity_l')::text,E'\n' order by m.family,m.id))
   from public.ks_horizontal_pump_models m where m.family not in ('BMB','BPT')) as prior_model_digest,
  (select md5(coalesce(string_agg(to_jsonb(p)::text,E'\n' order by p.company_id,p.family,p.model_id,p.phase,p.currency),''))
   from public.ks_horizontal_pump_prices p where p.family not in ('BMB','BPT')) as prior_pump_price_digest,
  (select md5(coalesce(string_agg(to_jsonb(p)::text,E'\n' order by p.product_id,p.material,p.currency),''))
   from public.ks_hsc_price_overrides p where p.product_id not in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30')) as prior_hsc_price_digest,
  (select md5(coalesce(string_agg(to_jsonb(c)::text,E'\n' order by c.id),'')) from public.ks_oem_brand_family_map c) as brand_mapping_digest,
  not has_function_privilege('anon','public.keysuite_stock_reporting_v50205(text)','EXECUTE') as anonymous_report_denied,
  (select bool_and(c.convalidated and pg_get_constraintdef(c.oid)=e.definition) and count(c.oid)=4
    from constraints e left join pg_constraint c on c.conrelid=to_regclass('public.'||e.relation_name)
    and c.conname=e.constraint_name) as constraints_ok,
  (select count(*) from public.ks_hsc_catalogue) as hsc_model_count,
  (select count(*) from public.ks_horizontal_pump_models where family in ('BPT','BMB')) as new_family_models;
