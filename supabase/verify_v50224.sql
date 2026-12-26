-- Run as the database operator on the isolated migrated test database.
do $verify$
begin
  if (select count(*) from public.ks_bdx_models)<>20
    or (select count(*) from public.ks_bdx_configurations where phase=1)<>17
    or (select count(*) from public.ks_bdx_configurations where phase=3)<>20
    or (select array_agg(model_id order by model_id) from public.ks_bdx_configurations where phase=3
        and model_id not in (select model_id from public.ks_bdx_configurations where phase=1))
        is distinct from array['2bdx-120-40','2bdx-200-40','2bdx-200-50'] then
    raise exception 'BDX catalogue reconciliation failed';
  end if;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname in ('ks_bdx_models','ks_bdx_configurations','ks_bdx_prices','ks_bdx_rates')
      and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT'))) then
    raise exception 'BDX permissions are unsafe';
  end if;
  if exists (select 1 from keystock.v50224_function_baseline
    where pg_get_functiondef(to_regprocedure(signature)) is distinct from installed_ddl) then
    raise exception 'BDX functions do not match the recorded installation';
  end if;
end $verify$;
select m.product_group,count(distinct m.id) as models,
  count(*) filter (where c.phase=1) as single_phase,
  count(*) filter (where c.phase=3) as three_phase
from public.ks_bdx_models m join public.ks_bdx_configurations c on c.model_id=m.id
group by m.product_group order by m.product_group;
