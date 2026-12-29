begin read only;
select version,name from supabase_migrations.schema_migrations
where name='v50225_horizontal_pumps' or name like 'v50226_%' order by version;

select family,count(*) as configurations
from public.ks_horizontal_pump_configurations where family in ('BGH','BGSH','BGCH') group by family;

select
  (select count(*) from keystock.items where family='BGSH' or split_part(key,':',1)='BGSH') as legacy_items,
  (select count(*) from keystock.configurations where split_part(item_key,':',1)='BGSH') as legacy_configurations,
  (select count(*) from keystock.stock_events where split_part(item_key,':',1)='BGSH') as legacy_events,
  (select count(*) from keystock.model_stock_codes where item_key='BGSH:bgsh-2-5') as stock_codes,
  (select count(*) from public.ks_horizontal_pump_prices where family='BGSH') as source_prices,
  (select count(*) from public.ks_horizontal_pump_rates where family='BGSH') as multipliers,
  (select count(*) from public.ks_user_selection_scope_v41706 s
   where exists(select from jsonb_array_elements_text(s.selection_scope->'keys') key where right(key,5)='|BGSH')) as staff_assignments,
  (select count(*) from public.ks_customer_brand_price_preference_v41710 p
   where exists(select from jsonb_array_elements_text(p.selection->'price_keys') key where right(key,5)='|BGSH')) as customer_assignments,
  (select count(*) from public.ks_pricing_categories where product_rules ? 'BGSH') as category_rules;

select signature from keystock.v50225_function_baseline
where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature));
commit;
