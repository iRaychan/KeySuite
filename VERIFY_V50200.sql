-- Run with psql in a maintenance window before and after the candidate migration.
-- Save stdout securely. This script does not output individual historical quotation rows.
\set ON_ERROR_STOP on
begin isolation level repeatable read read only;

select column_name,data_type,is_nullable,column_default
from information_schema.columns
where table_schema='public' and table_name='ks_products_es'
order by ordinal_position;

select e.id,e.model,e.source_row,e.rarity,count(v.value) as total_configurations,
       md5(coalesce(string_agg(v.value::text,E'\n' order by v.ordinality)
         filter (where v.value->>'material' <> 'CI / CI / SS / DS'),'')) as existing_configuration_digest,
       count(*) filter (where v.value->>'material'='CI / CI / SS / DS') as ds_count
from public.ks_products_es e
left join lateral jsonb_array_elements(e.variants) with ordinality v on true
group by e.id,e.model,e.source_row,e.rarity
order by e.id;

select format(
  'select %L as relation, count(*) as row_count, md5(coalesce(string_agg(row_hash, '''' order by row_hash), '''')) as digest from (select md5(to_jsonb(t)::text) as row_hash from %I.%I t) hashes;',
  table_schema||'.'||table_name,table_schema,table_name)
from information_schema.tables
where table_type='BASE TABLE'
  and (table_schema='keystock'
       or table_schema='public' and (
         table_name in ('ks_quotations','ks_quotation_history_v50087','ks_bgj_prices')
         or table_name ilike '%bom%' or table_name ilike '%assembly%'
         or table_name ilike '%price%' or table_name ilike 'ks_products_%'))
  and table_name not in ('ks_products_es','catalogue_order_defaults_v50120','catalogue_order_v50120')
order by table_schema,table_name
\gexec

select coalesce(sum(quantity),0) as total_position_quantity,
       count(*) as position_count
from keystock.positions;

rollback;
