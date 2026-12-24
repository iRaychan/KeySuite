-- Reverts V5.02.23 only before any new catalogue or protected assembly use.
begin;
set local lock_timeout='5s';
lock table keystock.items, keystock.configurations, keystock.model_stock_codes, public.ks_dp_prices, public.ks_assembly_items,
  public.ks_quotations, public.ks_quotation_archive_v409 in share row exclusive mode;
do $rollback$
declare saved record;
begin
  if exists (select 1 from public.ks_dp_prices where model_id in ('dpvf-4-20b','dpve-15-4b'))
    or exists (select 1 from keystock.items where key in ('DPV_B:dpvf-4-20b','DPV_B:dpvf-6-2b','HU2:dpve-15-4b'))
    or exists (select 1 from keystock.model_stock_codes
      where item_key in ('DPV_B:dpvf-4-20b','DPV_B:dpvf-6-2b','HU2:dpve-15-4b'))
    or exists (select 1 from public.ks_assembly_items i where
      (to_jsonb(i)::text ~* 'dpvf-4-20b|dpve-15-4b|DPVCF 6/2B')
      or keystock.bhi_nested_item(to_jsonb(i)) or keystock.bsi_nested_item(to_jsonb(i)))
    or exists (select 1 from (
      select quote_data from public.ks_quotations union all
      select quote_data from public.ks_quotation_archive_v409
    ) q where q.quote_data::text ~* 'dpvf-4-20b|dpve-15-4b|DPVCF 6/2B'
      or exists (select 1 from jsonb_array_elements(coalesce(q.quote_data->'items','[]')) x
        where keystock.bsi_source(x)->>'product_family'='ASSEMBLY'
          and (keystock.bhi_nested_item(x) or keystock.bsi_nested_item(x))))
  then raise exception 'New V5.02.23 business data exists. Use a forward correction that preserves its history.'; end if;
  for saved in select * from keystock.v50223_function_baseline loop
    if pg_get_functiondef(to_regprocedure(saved.signature)) is distinct from saved.installed_ddl then
      raise exception 'Function changed after V5.02.23: %',saved.signature;
    end if;
    execute saved.previous_ddl;
  end loop;
end $rollback$;
drop trigger v50223_complete_assembly_guard on public.ks_assembly_items;
drop function keystock.v50223_complete_assembly_guard();
drop function keystock.v50223_complete_pump_bill(jsonb,text,text,text,boolean);
drop table keystock.v50223_function_baseline;
delete from public.ks_dp_models where id in ('dpvf-4-20b','dpve-15-4b');
update public.ks_dp_models set model='DPVF 6/2B',configuration='DPVF' where id='dpvf-6-2b';
alter table public.ks_dp_models
  drop constraint ks_dp_models_hu2_check,
  drop constraint ks_dp_models_family_check,
  drop constraint ks_dp_models_configuration_check,
  add constraint ks_dp_models_family_check check (family in ('DPV_A','DPV_B','DPHM','DRV')),
  add constraint ks_dp_models_configuration_check check (configuration in ('DPVF','DPVCF','DPHMC','DRV'));
notify pgrst,'reload schema';
commit;
