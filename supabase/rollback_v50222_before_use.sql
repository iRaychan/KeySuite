begin;
set local lock_timeout = '5s';

-- This rollback is for an unused candidate. Prefer rolling back only the
-- application when DP has been used, so documents and inventory keep their identities.
lock table public.ks_dp_prices, public.ks_dp_rates, keystock.items, keystock.configurations,
  public.ks_quotations, public.ks_quotation_archive_v409, public.ks_assembly_items in share row exclusive mode;
do $rollback$
declare saved record;
begin
  if exists(select 1 from public.ks_dp_prices) or exists(select 1 from public.ks_dp_rates)
    or exists(select 1 from keystock.items where family in ('DPV_A','DPV_B','DPHM','DRV'))
    or exists(select 1 from keystock.configurations where split_part(item_key,':',1) in ('DPV_A','DPV_B','DPHM','DRV'))
    or exists(select 1 from public.ks_quotations where quote_data::text ~ '"(DPV_A|DPV_B|DPHM|DRV)"')
    or exists(select 1 from public.ks_quotation_archive_v409 where quote_data::text ~ '"(DPV_A|DPV_B|DPHM|DRV)"')
    or exists(select 1 from public.ks_assembly_items where (pricing_source::text||coalesce(item_data::text,'')) ~ '"(DPV_A|DPV_B|DPHM|DRV)"')
  then raise exception 'Rollback refused: dependent DP business records exist'; end if;

  for saved in select * from keystock.dp_function_baseline order by signature loop
    if pg_get_functiondef(to_regprocedure(saved.signature)) is distinct from saved.installed_ddl then
      raise exception 'Rollback refused: a later migration changed %',saved.signature;
    end if;
    execute saved.previous_ddl;
  end loop;
end $rollback$;

drop trigger dp_configuration_guard on keystock.configurations;
drop trigger dp_assembly_guard on public.ks_assembly_items;
drop trigger dp_quote_guard on public.ks_quotations;
drop function keystock.dp_configuration_guard(), keystock.dp_assembly_guard(), keystock.dp_quote_guard();
drop function keystock.dp_check_commercial(jsonb,text,text),
  keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean);
drop table public.ks_dp_prices,public.ks_dp_rates,public.ks_dp_models,keystock.dp_function_baseline;
drop function keystock.dp_any_scope(),keystock.dp_in_scope(text);

-- Keep the DP brand row and its stable ID. A later re-apply reuses the identity.
notify pgrst,'reload schema';
commit;
