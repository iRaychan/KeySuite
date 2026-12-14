select
  to_regprocedure('keystock.api_before_v50203(text,jsonb)') is not null as previous_api_present,
  position('correct_component_removal' in pg_get_functiondef('keystock.api(text,jsonb)'::regprocedure))>0 as component_edit,
  position('edit_spare_movement' in pg_get_functiondef('keystock.api(text,jsonb)'::regprocedure))>0 as spare_edit,
  has_function_privilege('authenticated','keystock.api(text,jsonb)','EXECUTE') as authenticated_api,
  not has_function_privilege('anon','keystock.api(text,jsonb)','EXECUTE') as anon_blocked,
  not has_function_privilege('authenticated','keystock.api_before_v50203(text,jsonb)','EXECUTE') as prior_api_private,
  exists(select 1 from information_schema.columns where table_schema='keystock'
    and table_name='spare_movements_v50117' and column_name='edit_revision') as spare_revision;
