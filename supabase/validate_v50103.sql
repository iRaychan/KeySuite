begin read only;

select column_name,is_generated from information_schema.columns
where table_schema='public' and table_name='ks_customers' and column_name='customer_entity_key';

select conname,pg_get_constraintdef(oid) as definition from pg_constraint
where conrelid='public.ks_customers'::regclass
  and conname in ('staff_pricing_mode_valid','ks_customers_staff_pricing_profile_id_fkey');

select has_function_privilege('anon','public.keysuite_retire_staff_profile_v50103(uuid,bigint,text)','execute') as anon_can_execute,
       has_function_privilege('authenticated','public.keysuite_retire_staff_profile_v50103(uuid,bigint,text)','execute') as authenticated_can_request,
       has_table_privilege('authenticated','keysuite_staff.profile_retirement_writes','insert') as authenticated_can_insert_internal_marker;

select customer_entity_key,count(*) as accounts,sum(jsonb_array_length(contacts)) as contacts
from public.ks_customers where lower(btrim(company_name))='keylargo industrial sdn bhd' and status='active'
group by customer_entity_key;

rollback;
