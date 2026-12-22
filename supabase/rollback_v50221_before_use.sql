begin;
set local lock_timeout = '5s';

-- Fail closed if pricing, stock, assembly, quotation or category data exists.
lock table public.ks_bfia_prices, public.ks_bfia_rates, keystock.items, keystock.configurations,
  keystock.model_stock_codes, keystock.stock_events, keystock.groups, keystock.series_mappings,
  keystock.catalogue_order_v50120, public.ks_assembly_items, public.ks_quotations,
  public.ks_quotation_archive_v409, public.ks_pricing_categories in share row exclusive mode;

do $rollback$
declare target record;
begin
  if exists (select 1 from public.ks_bfia_prices)
    or exists (select 1 from public.ks_bfia_rates)
    or exists (select 1 from keystock.items where family='BFI-A')
    or exists (select 1 from keystock.configurations where item_key like 'BFI-A:%')
    or exists (select 1 from keystock.stock_events where item_key like 'BFI-A:%')
    or exists (select 1 from keystock.model_stock_codes where item_key like 'BFI-A:%')
    or exists (select 1 from keystock.groups where series_key='BFI-A' or item_key like 'BFI-A:%')
    or exists (select 1 from keystock.series_mappings where series_key='BFI-A')
    or exists (select 1 from keystock.catalogue_order_v50120 where scope='BFI-A' or 'BFI-A'=any(codes))
    or exists (select 1 from public.ks_assembly_items i where to_jsonb(i)::text ~* 'BFI-A|bfia-')
    or exists (select 1 from public.ks_quotations q where q.quote_data::text ~* 'BFI-A|bfia-')
    or exists (select 1 from public.ks_quotation_archive_v409 q where q.quote_data::text ~* 'BFI-A|bfia-')
    or exists (select 1 from public.ks_pricing_categories c where c.product_rules ? 'BFI-A') then
    raise exception 'BFI-A has dependent business records. Preserve the database and use application rollback.';
  end if;
  for target in select * from keystock.bfia_function_baseline loop
    if pg_get_functiondef(to_regprocedure(target.signature)) is distinct from target.installed_ddl then
      raise exception 'Installed function changed since V5.02.21: %',target.signature;
    end if;
    execute target.previous_ddl;
  end loop;
end $rollback$;

drop trigger bfia_configuration_guard on keystock.configurations;
drop function keystock.bfia_configuration_guard();
drop function keystock.bfia_assembly_value(jsonb,jsonb,jsonb,text,boolean);
drop table public.ks_bfia_rates,public.ks_bfia_prices,public.ks_bfia_models;
drop function keystock.bfia_in_scope();
drop table keystock.bfia_function_baseline;
notify pgrst,'reload schema';
commit;
