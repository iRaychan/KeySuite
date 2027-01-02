-- Read-only production verification. Compare prior-data digests to preflight_v50231.sql.
with expected(signature,fingerprint,owner_name,acl) as (values
  ('keystock.pump_slot_code_v50226(text,integer)','d92e4cf6ef4c5f18f981c23c354e89ff','postgres','{postgres=X/postgres}'),
  ('keystock.pump_model_name_v50226(text,text,integer)','7295e2aba2c916b9cb21299dbf46c2cc','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_in_scope(text)','24bb2fbb36681e4e444b21cb9e6d6757','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.horizontal_pump_family_visible(text)','24550ea0addbd87427bd74389cbb7fcf','postgres','{postgres=X/postgres}'),
  ('keystock.catalog()','f54be371781dca5d6e1aaaa661874a51','postgres','{postgres=X/postgres}'),
  ('keystock.horizontal_pump_configuration_guard()','9ff7477e8453a002fbd558b71c1bd7a4','postgres','{postgres=X/postgres}'),
  ('keystock.receipt_configuration_v102(text,text,jsonb,text)','64c6aed37fbc72ed0943b5fd6732ad48','postgres','{postgres=X/postgres}'),
  ('keysuite_staff.account_price_keys(text,uuid)','82efcf9db44811631005346ddc8fa42f','postgres','{postgres=X/postgres}'),
  ('keysuite_staff.customer_price_access(text,text)','7cc96da23d71302031db0fd5978eb840','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.category_rule_v50089(text,text,jsonb,text)','10e3cac3777d296a6fd6ae48ff23613a','postgres','{postgres=X/postgres,authenticated=X/postgres}'),
  ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','cbef0732590c01fc65552f9fae4cb8ad','postgres','{postgres=X/postgres}'),
  ('keystock.dp_check_commercial(jsonb,text,text)','fd16c300568fe49961733d9fa7c00da2','postgres','{postgres=X/postgres}'),
  ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','6a952107b7163daf83fa9d4cca2d1f5c','postgres','{postgres=X/postgres}'),
  ('keysuite_quick_stock_v50210(text[])','5985e2c776860666f944adb6b1e26a0e','postgres','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'),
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
  (select jsonb_object_agg(family,jsonb_build_object('models',models,'configurations',configurations))
     from (select m.family,count(distinct m.id) models,count(*) configurations
       from public.ks_horizontal_pump_models m join public.ks_horizontal_pump_configurations c
         on (m.family,m.id)=(c.family,c.model_id)
       where m.family in ('POOL','PM','CHCA','MOVITEK') group by m.family) counts) as additions,
  (select jsonb_object_agg(family,groups) from (select family,count(*) groups
     from public.ks_vertical_seal_prices_v50231 where company_id='' group by family) seals) as source_seal_groups,
  (select count(*) from public.ks_horizontal_pump_prices where family in ('POOL','PM','CHCA','MOVITEK')) as new_price_rows,
  (select count(*) from public.ks_horizontal_pump_rates where family in ('POOL','PM','CHCA','MOVITEK')) as new_rate_rows,
  (select relrowsecurity from pg_class where oid='public.ks_vertical_seal_prices_v50231'::regclass) as seal_rls,
  not has_table_privilege('anon','public.ks_vertical_seal_prices_v50231','SELECT') as seal_anon_denied;
