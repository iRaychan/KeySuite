begin read only;
do $verify$
begin
  if (select count(*) from keystock.v50227_function_baseline) <> 12
    or exists (select from keystock.v50227_function_baseline
      where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature)))
    then raise exception 'V5.02.27 installed function definitions do not match'; end if;
  if (select count(*) from public.ks_horizontal_pump_models where family='SLK') <> 8
    or (select count(*) from public.ks_horizontal_pump_configurations where family='SLK' and phase=1) <> 8
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BGH') <> 75
    or exists (select from public.ks_horizontal_pump_configurations where family='SLK' and phase<>1)
    or exists (select from public.ks_horizontal_pump_models where family='SLK' and
      not keystock.horizontal_pump_valid_variant('SLK:'||id,'SLK:1Ph'))
    then raise exception 'V5.02.27 catalogue verification failed'; end if;
  if (select count(*) from keystock.catalog() where family='CHC_G2' and model ~ '^CHC 45-') <> 24
    or not exists (select from public.ks_products_chc where id='CHCP0316')
    or not exists (select from keystock.catalog() where key='CHC_G1:G1:CHC 45-10-2')
    then raise exception 'CHC C6 retirement verification failed'; end if;
  if has_table_privilege('anon','public.ks_horizontal_pump_models','select')
    or has_function_privilege('anon','public.keysuite_quick_stock_v50210(text[])','execute')
    or has_function_privilege('anon','public.keysuite_receipt_status_v50226(uuid)','execute')
    then raise exception 'Unexpected anonymous authority'; end if;
end $verify$;
select family,count(*) as configurations from public.ks_horizontal_pump_configurations group by family order by family;
select signature,md5(previous_ddl) as previous_fingerprint,md5(installed_ddl) as installed_fingerprint
from keystock.v50227_function_baseline order by signature;
commit;
