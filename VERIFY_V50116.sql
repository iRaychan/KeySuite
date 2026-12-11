-- Read-only prerequisite/post-migration verification. Run as database administrator.
select to_regprocedure('keystock.cancel_batch_v50115(text,jsonb)') as cancellation_function,
       to_regprocedure('keystock.api(text,jsonb)') as restricted_api,
       to_regprocedure('keystock.api_v50116_prior(text,jsonb)') as migration_prior,
       to_regprocedure('public.keysuite_stock_v100(text,jsonb)') as public_rpc;
select p.oid::regprocedure as routine, p.prosecdef as security_definer,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where (n.nspname='keystock' and p.proname in ('cancel_batch_v50115','api','api_v50116_prior'))
   or (n.nspname='public' and p.proname='keysuite_stock_v100');
select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='keystock' and c.relkind='r' order by c.relname;
-- Expected after upgrade: migration_prior present; helper/prior private; authenticated API and RPC
-- executable, anon not executable. Do not invoke cancel_batch on production stock for testing.
