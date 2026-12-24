-- Read-only checks after applying the V5.02.23 migration.
select family,count(*) from public.ks_dp_models group by family order by family;
select id,family,model,configuration,kw,hp,inlet,outlet,phase,voltage,pole,hz
from public.ks_dp_models where id in ('dpvf-4-20b','dpvf-6-2b','dpve-15-4b') order by family,id;
select signature,pg_get_functiondef(to_regprocedure(signature))=installed_ddl as installed
from keystock.v50223_function_baseline order by signature;
select c.relname,c.relrowsecurity,
       has_table_privilege('anon',c.oid,'select') as anon_can_select
from pg_class c where c.oid in ('public.ks_dp_models'::regclass,'public.ks_dp_prices'::regclass,'public.ks_dp_rates'::regclass);
