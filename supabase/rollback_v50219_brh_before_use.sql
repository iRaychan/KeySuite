begin;
set local lock_timeout = '5s';
lock table public.ks_brh_prices, public.ks_brh_rates, keystock.items, keystock.configurations
  in share row exclusive mode;

do $rollback$
declare target record;
begin
  if exists (select 1 from public.ks_brh_prices)
    or exists (select 1 from public.ks_brh_rates)
    or exists (select 1 from keystock.items where family='BRH')
    or exists (select 1 from keystock.configurations where split_part(item_key,':',1)='BRH') then
    raise exception 'BRH already has commercial or stock records. Preserve the database and use an application rollback.';
  end if;
  for target in select * from keystock.brh_function_baseline loop
    if pg_get_functiondef(to_regprocedure(target.signature)) is distinct from target.installed_ddl then
      raise exception 'Function changed after the BRH migration: %',target.signature;
    end if;
    execute target.previous_ddl;
  end loop;
end $rollback$;

drop trigger brh_configuration_guard on keystock.configurations;
drop function keystock.brh_configuration_guard();
drop table public.ks_brh_rates, public.ks_brh_prices, public.ks_brh_models;
drop function keystock.brh_in_scope();
drop table keystock.brh_function_baseline;
notify pgrst,'reload schema';
commit;
