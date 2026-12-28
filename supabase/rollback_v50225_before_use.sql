-- Restore the V5.02.24 frontend and stop writes before applying this rollback.
begin;
set local lock_timeout='5s';
lock table public.ks_horizontal_pump_prices,public.ks_horizontal_pump_rates,keystock.items,
  keystock.configurations,keystock.model_stock_codes,keystock.stock_events,public.ks_quotations,
  public.ks_quotation_archive_v409,public.ks_assembly_items,public.ks_assemblies in share row exclusive mode;

do $rollback$
declare target record;
begin
  if exists (select 1 from public.ks_horizontal_pump_prices)
    or exists (select 1 from public.ks_horizontal_pump_rates)
    or exists (select 1 from keystock.items where family in ('BGH','BGSH') or split_part(key,':',1) in ('BGH','BGSH'))
    or exists (select 1 from keystock.configurations where split_part(item_key,':',1) in ('BGH','BGSH'))
    or exists (select 1 from keystock.model_stock_codes where split_part(item_key,':',1) in ('BGH','BGSH'))
    or exists (select 1 from keystock.stock_events where split_part(item_key,':',1) in ('BGH','BGSH'))
    or exists (select 1 from public.ks_quotations where quote_data::text ~* '\m(BGH|BGSH)[[:space:]:|"\-]')
    or exists (select 1 from public.ks_quotation_archive_v409 where quote_data::text ~* '\m(BGH|BGSH)[[:space:]:|"\-]')
    or exists (select 1 from public.ks_assembly_items where to_jsonb(ks_assembly_items)::text ~* '\m(BGH|BGSH)[[:space:]:|"\-]')
  then raise exception 'BGH or BGSH business records exist. Keep the migration and correct forward'; end if;
  if (select count(*) from keystock.v50225_function_baseline)<>12 then
    raise exception 'V5.02.25 function baseline is incomplete';
  end if;
  for target in select * from keystock.v50225_function_baseline order by signature loop
    if pg_get_functiondef(to_regprocedure(target.signature)) is distinct from target.installed_ddl then
      raise exception 'Database changed after BGH/BGSH installation: %',target.signature;
    end if;
    execute target.previous_ddl;
  end loop;
end $rollback$;

drop trigger horizontal_pump_configuration_guard on keystock.configurations;
drop trigger horizontal_pump_event_guard on keystock.stock_events;
drop function keystock.horizontal_pump_event_guard();
drop function keystock.horizontal_pump_configuration_guard();
drop function keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text);
drop function keystock.horizontal_pump_position_visible(text,uuid);
drop function keystock.horizontal_pump_family_visible(text);
drop function keystock.horizontal_pump_valid_variant(text,text);
drop table public.ks_horizontal_pump_prices,public.ks_horizontal_pump_rates,
  public.ks_horizontal_pump_configurations,public.ks_horizontal_pump_models;
drop function keystock.horizontal_pump_in_scope(text);
drop table keystock.v50225_function_baseline;
notify pgrst,'reload schema';
commit;
