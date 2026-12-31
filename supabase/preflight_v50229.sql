-- Read-only. All baseline checks must pass before an authorized migration.
with signatures(signature,fingerprint) as (values
('keystock.category_rule_v50089(text,text,jsonb,text)','da7c653442f91e1e0e9ce7daee1977a8'),
    ('keystock.dp_check_commercial(jsonb,text,text)','fd0d71a07a1947c6cac033565d349f13'),
    ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','7e6f40d490b59662576a867e39a47961'),
    ('keystock.horizontal_pump_configuration_guard()','f670f082abc52af991279cdc131ae689'),
    ('keystock.horizontal_pump_family_visible(text)','c2d9d24a1f7af14aa1f1d272246ef19d'),
    ('keystock.horizontal_pump_in_scope(text)','30c78523c8dbe852fbfadbb13e68c351'),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)','2096a8bd04176081dde3e271bd0bb64c'),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','63732cefe299b46fe7d7c220859f54d3'),
    ('public.keysuite_quick_stock_v50210(text[])','7ec71c466a53ac6ec6044607da36b04f'),
    ('public.keysuite_save_oem_series_mapping_v41503(jsonb)','7c52813fafe356a2a2481604ee56766e'),
    ('keysuite_staff.account_price_keys(text,uuid)','581dc6feb25e745d4bb543595f9460f5'),
    ('keysuite_staff.customer_price_access(text,text)','f6bdce58d8113424c60f4aeacbaec8c7'),
    ('keysuite_staff.oem_price_groups()','708ed5d6d7c904adff7779e5f250cbfb'),
  ('keystock.catalog()','397be423b117d6290cdfc88094412ee2'),
  ('keystock.reporting_v50205(text)','2047ed47f9de6bc55499a8156683973b'),
  ('keystock.pump_model_name_v50226(text,text,integer)','a32b8e9748393fead8f118a7e3b90388'),
  ('keystock.pump_slot_code_v50226(text,integer)','387354723588d246223c8e299ef2663e'),
  ('public.keysuite_receipt_status_v50226(uuid)','6e6cb0cf519d4c801004aec75b1920a9')
)
select (select jsonb_object_agg(signature,md5(pg_get_functiondef(to_regprocedure(signature))) is not distinct from fingerprint)
  from signatures) as function_checks,
  (select jsonb_object_agg(name,version) from supabase_migrations.schema_migrations
    where name in ('v50226_complete_pump_functions','v50227_slk_and_c6_retirement',
      'v50228_complete_pumps_and_valuation','stock_valuation_export_model','v50229_brand_mapping_bwd')) as hosted_history,
  (select jsonb_object_agg(family,n) from
    (select family,count(*) n from public.ks_horizontal_pump_configurations group by family) counts) as configuration_counts,
  (select count(*) from public.ks_oem_brand_family_map) as existing_mapping_count,
  (select md5(coalesce(string_agg(to_jsonb(c)::text,E'\n' order by c.family,c.model_id,c.phase),'')) from public.ks_horizontal_pump_configurations c
    where c.family<>'BWD') as previous_configuration_digest,
  (select md5(coalesce(string_agg(to_jsonb(m)::text,E'\n' order by m.id),'')) from public.ks_oem_brand_family_map m) as mapping_digest,
  keysuite_staff.oem_price_groups() as before_supported_groups;
