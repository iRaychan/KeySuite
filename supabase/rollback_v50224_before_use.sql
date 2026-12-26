-- Restore the V5.02.23 frontend and put the environment in maintenance mode first.
begin;
set local lock_timeout='5s';
lock table public.ks_bdx_prices,public.ks_bdx_rates,keystock.items,keystock.configurations,
  keystock.model_stock_codes,keystock.stock_events,public.ks_quotations,public.ks_quotation_archive_v409,
  public.ks_assembly_items,public.ks_assemblies in share row exclusive mode;

do $rollback$
declare target record;
begin
  if exists (select 1 from public.ks_bdx_prices)
    or exists (select 1 from public.ks_bdx_rates)
    or exists (select 1 from keystock.items where family='BDX' or starts_with(key,'BDX:'))
    or exists (select 1 from keystock.configurations where starts_with(item_key,'BDX:'))
    or exists (select 1 from keystock.model_stock_codes where starts_with(item_key,'BDX:'))
    or exists (select 1 from keystock.stock_events where starts_with(item_key,'BDX:'))
    or exists (select 1 from public.ks_quotations where quote_data::text ~* '\m(2?BDX)[[:space:]:|"\-]')
    or exists (select 1 from public.ks_quotation_archive_v409 where quote_data::text ~* '\m(2?BDX)[[:space:]:|"\-]')
    or exists (select 1 from public.ks_assembly_items where to_jsonb(ks_assembly_items)::text ~* '\m(2?BDX)[[:space:]:|"\-]')
  then raise exception 'BDX business records exist. Keep the database migration and correct forward'; end if;
  for target in select * from keystock.v50224_function_baseline order by signature loop
    if pg_get_functiondef(to_regprocedure(target.signature)) is distinct from target.installed_ddl then
      raise exception 'Database changed after BDX installation: %',target.signature;
    end if;
    execute target.previous_ddl;
  end loop;
end $rollback$;

drop trigger bdx_configuration_guard on keystock.configurations;
drop trigger bdx_stock_event_guard on keystock.stock_events;
drop function keystock.bdx_configuration_guard();
drop function keystock.bdx_stock_event_guard();
drop function keystock.bdx_valid_configuration(text,text);
drop function keystock.bdx_stock_position_visible(text,uuid);
drop table public.ks_bdx_prices,public.ks_bdx_rates,public.ks_bdx_configurations,public.ks_bdx_models;
drop function keystock.bdx_in_scope();
drop table keystock.v50224_function_baseline;
notify pgrst,'reload schema';
commit;
