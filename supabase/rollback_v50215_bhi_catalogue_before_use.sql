begin;

lock table public.ks_bhi_prices, public.ks_bhi_rates, public.ks_bhi_seal_adjustments
  in share row exclusive mode;

do $$
declare
  relation regclass;
  used boolean;
begin
  foreach relation in array array[
    'keystock.items','keystock.configurations','keystock.model_stock_codes','keystock.opening_balances',
    'keystock.mappings','keystock.series_mappings','keystock.groups','keystock.options',
    'keystock.catalogue_order_v50120','keystock.stock_events',
    'public.ks_quotations','public.ks_quotation_archive_v409','public.ks_user_selection_scope_v41706',
    'public.ks_customer_brand_price_preference_v41710','public.ks_customer_brand_scope_v41708',
    'public.ks_customer_brand_assignments','keysuite_staff.profiles','public.ks_pricing_categories'
  ]::regclass[] loop
    execute format('lock table %s in share row exclusive mode',relation);
    execute format('select exists(select 1 from %s r where to_jsonb(r)::text ~* %L)',relation,
      '(^|[^[:alnum:]_])BHI([^[:alnum:]_]|$)') into used;
    if used then
      raise exception 'BHI has persistent data in %. Preserve the installed catalogue.',relation;
    end if;
  end loop;
  if exists(select 1 from public.ks_bhi_prices) or exists(select 1 from public.ks_bhi_rates)
    or exists(select 1 from public.ks_bhi_seal_adjustments) then
    raise exception 'BHI commercial data exists. Preserve the installed catalogue.';
  end if;
end $$;

drop function keystock.receipt_configuration_v102(text,text,jsonb,text);
alter function keystock.receipt_configuration_before_v50215_bhi(text,text,jsonb,text) rename to receipt_configuration_v102;
drop function keystock.catalog();
alter function keystock.catalogue_before_v50215_bhi() rename to catalog;

do $$
declare
  entrypoint text;
begin
  foreach entrypoint in array array['keystock.catalog()','keystock.receipt_configuration_v102(text,text,jsonb,text)'] loop
    if not exists (
      select 1 from keystock.bsi_function_baseline b join pg_proc p on p.oid=to_regprocedure(b.signature)
      where b.signature=entrypoint and b.installed_ddl=pg_get_functiondef(p.oid)
        and b.installed_acl is not distinct from p.proacl and b.installed_owner=p.proowner
    ) then
      raise exception 'Option A function restoration could not be verified: %',entrypoint;
    end if;
  end loop;
end $$;

drop trigger bhi_configuration_guard on keystock.configurations;
drop policy bhi_master_brand_read on public.ks_oem_brands;
drop function keystock.bhi_configuration_guard();
drop table public.ks_bhi_prices, public.ks_bhi_rates, public.ks_bhi_seal_adjustments;
drop table public.ks_bhi_seals, public.ks_bhi_skus, public.ks_bhi_models;
drop function keystock.bhi_in_scope();
notify pgrst,'reload schema';
commit;
