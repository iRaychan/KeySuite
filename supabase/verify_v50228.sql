-- Read-only structural verification. Follow with authenticated checks from the upgrade guide.
with picked as (
  select m.family,m.id,m.model,m.product_group,m.kw,m.hp,m.inlet,m.outlet,m.max_pressure,c.phase,
    keystock.pump_model_name_v50226(c.family,m.model,c.phase) exact_model,
    keystock.pump_slot_code_v50226(c.family,c.phase) exact_variant
  from public.ks_horizontal_pump_models m join public.ks_horizontal_pump_configurations c
    on (c.family,c.model_id)=(m.family,m.id)
  where m.family in ('BKP-A','BPF','BSS','JET')
)
select
  (select jsonb_object_agg(name,version) from supabase_migrations.schema_migrations
    where name like '%v50228_complete_pumps_and_valuation') as hosted_history,
  (select jsonb_object_agg(b.signature,jsonb_build_object(
    'body_matches',b.installed_ddl is not distinct from pg_get_functiondef(p.oid),
    'acl_matches',b.acl is not distinct from p.proacl,
    'owner_matches',b.function_owner is not distinct from p.proowner,
    'fingerprint',md5(pg_get_functiondef(p.oid))
  )) from keystock.v50228_function_baseline b left join pg_proc p on p.oid=to_regprocedure(b.signature)) as installed_functions,
  (select jsonb_object_agg(family,n) from
    (select family,count(*) n from public.ks_horizontal_pump_configurations group by 1) c) as installed_slots,
  (select jsonb_agg(to_jsonb(p) order by p.family,p.product_group,p.kw,p.phase) from picked p) as exact_configurations,
  (select count(*) from public.ks_horizontal_pump_prices where family in ('BKP-A','BPF','BSS','JET')) as new_price_rows,
  (select count(*) from public.ks_horizontal_pump_rates where family in ('BKP-A','BPF','BSS','JET')) as new_rate_rows,
  (select count(*)=4 and bool_and(relrowsecurity) from pg_class
    where relnamespace='public'::regnamespace and relname in (
      'ks_horizontal_pump_models','ks_horizontal_pump_configurations','ks_horizontal_pump_prices','ks_horizontal_pump_rates')) as rls_enabled,
  md5(pg_get_functiondef(to_regprocedure('public.keysuite_receipt_status_v50226(uuid)')))
    = '6e6cb0cf519d4c801004aec75b1920a9' as receipt_status_matches,
  not has_function_privilege('anon','public.keysuite_stock_reporting_v50205(text)','EXECUTE') as summary_denies_anon,
  not has_function_privilege('anon','public.keysuite_quick_stock_v50210(text[])','EXECUTE') as quick_stock_denies_anon;
