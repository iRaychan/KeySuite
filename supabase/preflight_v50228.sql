-- Read-only. All prerequisite booleans and function matches must be true.
with expected(signature,fingerprint) as (values
  ('keystock.category_rule_v50089(text,text,jsonb,text)','bf3a2ab2f65ed3a85c92d9b4fe7fc501'),
  ('keysuite_staff.account_price_keys(text,uuid)','b1b3cf877f84feeeb769cee02f529cef'),
  ('keysuite_staff.customer_price_access(text,text)','37a3b353714732a298c8fe8e76478432'),
  ('keystock.horizontal_pump_in_scope(text)','d18dfc7de357f49b4771ac981c700c89'),
  ('keystock.horizontal_pump_configuration_guard()','90e5b5b0d962df9c206df9f6ad8c960d'),
  ('keystock.horizontal_pump_family_visible(text)','c72c487163227839347ab0711607cfd7'),
  ('keystock.receipt_configuration_v102(text,text,jsonb,text)','e114f3850ac703051fc1de6135ab788b'),
  ('keystock.dp_check_commercial(jsonb,text,text)','24a86ccd916badd5cd0aa7a642f33c2a'),
  ('public.keysuite_quick_stock_v50210(text[])','d4b9bc0a345d93115ad4fef26f15db39'),
  ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','d2909305415dd312e8ef4bff879b5252'),
  ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','26d95faf9c2b84c668b576a433d5ac3b'),
  ('keystock.pump_model_name_v50226(text,text,integer)','4a5d4da1ab0304cf12b151a5e25fabcc'),
  ('keystock.pump_slot_code_v50226(text,integer)','ab1e4e7d9314f98baa3f3218fd8ad224'),
  ('keystock.reporting_v50205(text)','644894ca7734ebccbf18692054dbeae4')
)
select
  (select jsonb_object_agg(e.signature,
    md5(pg_get_functiondef(to_regprocedure(e.signature))) is not distinct from e.fingerprint)
    from expected e) as function_matches,
  (select count(*)=12 and bool_and(installed_ddl is not distinct from pg_get_functiondef(to_regprocedure(signature)))
    from keystock.v50227_function_baseline) as v50227_functions_match,
  (select jsonb_object_agg(name,version) from supabase_migrations.schema_migrations where name in (
    'v50226_pump_catalogue','v50226_receipt_status','v50226_complete_pump_functions','v50227_slk_and_c6_retirement'
  )) as hosted_history,
  md5(pg_get_functiondef(to_regprocedure('public.keysuite_receipt_status_v50226(uuid)')))
      = '6e6cb0cf519d4c801004aec75b1920a9' as receipt_status_matches,
  (select jsonb_object_agg(family,n) from
    (select family,count(*) n from public.ks_horizontal_pump_configurations group by 1) s) as existing_slots,
  not has_function_privilege('anon','public.keysuite_stock_reporting_v50205(text)','EXECUTE') as summary_denies_anon,
  not has_function_privilege('anon','public.keysuite_quick_stock_v50210(text[])','EXECUTE') as quick_stock_denies_anon;
