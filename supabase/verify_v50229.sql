-- Read-only. Compare digests to the matching fresh preflight. Keep the ledger version assigned by Supabase.
with expected(signature,fingerprint) as (values
  ('keystock.category_rule_v50089(text,text,jsonb,text)','85134ab482980e062ad35eb5829e02df'),
  ('keystock.dp_check_commercial(jsonb,text,text)','ceeb3e175f7fe3986b236be2763fe6a5'),
  ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)','435fe1cd2c58737c33f37cf02890a76d'),
  ('keystock.horizontal_pump_configuration_guard()','9364ab4d73344d6dbcb4e5a5633f3561'),
  ('keystock.horizontal_pump_family_visible(text)','04bf5ec02c2ac3b084d61ee4833e73a0'),
  ('keystock.horizontal_pump_in_scope(text)','b953cb2d1656b7093791ac0792da9192'),
  ('keystock.receipt_configuration_v102(text,text,jsonb,text)','8478471e6ab67925b1ee44cbe1a5650f'),
  ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)','42e58148214fd869cd3480fb6848994e'),
  ('keysuite_staff.account_price_keys(text,uuid)','ddc5bb804415375090fc13e42c5e40f3'),
  ('keysuite_staff.customer_price_access(text,text)','b5f3f9c62dcee741de2173c43cb7f603'),
  ('keysuite_staff.oem_price_groups()','d665ae655afd236c81573f40b5b1ef5c'),
  ('public.keysuite_quick_stock_v50210(text[])','a58b15890a38433b3de9e0a3c118c852'),
  ('public.keysuite_save_oem_series_mapping_v41503(jsonb)','9fdd3ed725c7613b49ddd352bb289c9a')
)
select
  (select jsonb_object_agg(signature,md5(pg_get_functiondef(to_regprocedure(signature))) is not distinct from fingerprint)
    from expected) as installed_function_checks,
  (select jsonb_object_agg(name,version) from supabase_migrations.schema_migrations where name like '%v50229_brand_mapping_bwd') as hosted_history,
  (select jsonb_agg(jsonb_build_object('id',m.id,'model',m.model,'kw',m.kw,'hp',m.hp,'max_pressure',m.max_pressure,
    'inlet',m.inlet,'outlet',m.outlet,'stages',m.stages,'weight_kg',m.weight_kg,
    'phase',c.phase,'variant',keystock.pump_slot_code_v50226(c.family,c.phase)) order by m.id)
    from public.ks_horizontal_pump_models m join public.ks_horizontal_pump_configurations c
      on (m.family,m.id)=(c.family,c.model_id) where m.family='BWD') as bwd_catalogue,
  (select count(*) from public.ks_horizontal_pump_prices where family='BWD') as bwd_price_rows,
  (select count(*) from public.ks_horizontal_pump_rates where family='BWD') as bwd_rate_rows,
  (select md5(coalesce(string_agg(to_jsonb(c)::text,E'\n' order by c.family,c.model_id,c.phase),'')) from public.ks_horizontal_pump_configurations c
    where c.family<>'BWD') as previous_configuration_digest,
  (select md5(coalesce(string_agg(to_jsonb(m)::text,E'\n' order by m.id),'')) from public.ks_oem_brand_family_map m) as mapping_digest,
  keysuite_staff.oem_price_groups() as supported_groups,
  (select count(*)=4 and bool_and(relrowsecurity) from pg_class where relnamespace='public'::regnamespace
    and relname in ('ks_horizontal_pump_models','ks_horizontal_pump_configurations','ks_horizontal_pump_prices','ks_horizontal_pump_rates')) as rls_enabled,
  md5(pg_get_functiondef('keystock.reporting_v50205(text)'::regprocedure))='2047ed47f9de6bc55499a8156683973b' as export_label_function_unchanged,
  md5(pg_get_functiondef('public.keysuite_receipt_status_v50226(uuid)'::regprocedure))='6e6cb0cf519d4c801004aec75b1920a9' as receipt_status_unchanged,
  not has_function_privilege('anon','public.keysuite_stock_reporting_v50205(text)','EXECUTE') as summary_denies_anon;
