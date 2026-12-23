begin read only;

select family,count(*) as models,count(distinct id) as unique_ids,count(distinct model) as unique_models
from public.ks_dp_models group by family order by family;

select model,configuration,kw,hp,inlet,outlet,phase,voltage,pole,hz
from public.ks_dp_models where model in ('DPVF 32-40','DPVCF 40/4B','DPHMC 2/6B','DRV 20-3S')
order by model;

select (select count(*) from public.ks_dp_prices) as price_rows,
       (select count(*) from public.ks_dp_rates) as rate_rows;

select c.relname,c.relrowsecurity,
       has_table_privilege('anon',c.oid,'select') as anonymous_read,
       has_table_privilege('authenticated',c.oid,'select') as authenticated_read
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('ks_dp_models','ks_dp_prices','ks_dp_rates')
order by c.relname;

select signature,pg_get_functiondef(to_regprocedure(signature))=installed_ddl as expected_definition
from keystock.dp_function_baseline order by signature;

rollback;
