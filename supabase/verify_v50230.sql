-- Read-only. Compare existing data and policy digests to preflight_v50230.sql.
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
), functions as (
  select e.signature, md5(pg_get_functiondef(p.oid)) is not distinct from e.fingerprint as definition_ok,
    p.oid is not null and pg_get_userbyid(p.proowner)=e.owner_name and p.proacl::text is not distinct from e.acl as authority_ok
  from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)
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
  (select jsonb_agg(jsonb_build_object('model',m.model,'slot',keystock.pump_slot_code_v50226(c.family,c.phase),
    'capacity_l',m.capacity_l,'type',case when m.family='BPT' then m.product_group end,'kw',m.kw,'hp',m.hp,'connection',m.outlet,
    'pressure',m.max_pressure) order by m.family,m.model,c.phase)
   from public.ks_horizontal_pump_models m join public.ks_horizontal_pump_configurations c
     on (c.family,c.model_id)=(m.family,m.id) where m.family in ('BMB','BPT')) as new_catalogue,
  (select jsonb_agg(to_jsonb(c) order by c.id) from public.ks_hsc_catalogue c
   where id in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30')) as new_hsc_models,
  (select count(*) from public.ks_horizontal_pump_prices where family in ('BPT','BMB')) as new_source_prices,
  (select count(*) from public.ks_horizontal_pump_rates where family in ('BPT','BMB')) as new_source_rates,
  (select count(*) from public.ks_hsc_price_overrides where product_id in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30')) as new_hsc_prices;
