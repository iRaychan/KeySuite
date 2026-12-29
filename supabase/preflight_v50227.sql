begin read only;
select version,name from supabase_migrations.schema_migrations
where name in ('v50226_pump_catalogue','v50226_receipt_status','v50226_complete_pump_functions',
               'v50227_slk_and_c6_retirement') order by version;

select count(*) as baseline_functions,
       count(*) filter(where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature))) as drift
from keystock.v50226_function_baseline;

select family,count(*) as configurations from public.ks_horizontal_pump_configurations group by family order by family;

with cfg as (
  select * from keystock.configurations where item_key='CHC_G2:CHCP0316'
), pos as (
  select p.* from keystock.positions p join cfg c on (p.company_id,p.configuration_id)=(c.company_id,c.id)
)
select
  (select count(*) from keystock.catalog() where family='CHC_G2' and model ~ '^CHC 45-') as c6_chc45_models,
  (select count(*) from cfg) as recorded_configurations,
  (select coalesce(sum(quantity),0) from pos) as active_stock,
  (select coalesce(sum(a.remaining),0) from keystock.allocations a join pos p
     on (p.company_id,p.id)=(a.company_id,a.position_id)) as reservations,
  (select count(*) from keystock.reservations r join cfg c
     on (r.company_id,r.configuration_id)=(c.company_id,c.id)
     where r.released_at is null and r.quantity>r.fulfilled) as active_reservation_rows,
  (select count(*) from keystock.serial_units s join pos p
     on (s.company_id,s.position_id)=(p.company_id,p.id)) as serial_references,
  (select count(*) from keystock.incomplete_units_v105 u join cfg c
     on (u.company_id,u.configuration_id)=(c.company_id,c.id) where u.closed_at is null) as active_incomplete,
  (select count(*) from keystock.stock_events where item_key='CHC_G2:CHCP0316') as movement_events,
  (select count(*) from keystock.model_stock_codes where item_key='CHC_G2:CHCP0316') as stock_codes,
  (select count(*) from public.ks_products_chc where id='CHCP0316') as preserved_pricelist_rows,
  (select count(*) from public.ks_quotations
     where quote_data::text like '%CHCP0316%' or quote_data::text like '%CHC 45-10-2%') as quotation_matches,
  (select count(*) from public.ks_quotation_archive_v409
     where quote_data::text like '%CHCP0316%' or quote_data::text like '%CHC 45-10-2%') as archive_matches;
commit;
