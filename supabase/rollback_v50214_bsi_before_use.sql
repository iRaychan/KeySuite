begin;

-- Serialize the before-use checks with application writes. A missing expected
-- relation or function stops this transaction without changing data or objects.
lock table public.ks_oem_brands, public.ks_bsi_prices, public.ks_bsi_rates, public.ks_bsi_seal_adjustments,
  keystock.bsi_quote_cost_evidence, keystock.bsi_function_baseline in share row exclusive mode;

do $$
declare relation regclass; present boolean; target record; original text; actual record;
begin
  foreach relation in array array[
    'keystock.items','keystock.configurations','keystock.model_stock_codes','keystock.opening_balances',
    'keystock.mappings','keystock.series_mappings','keystock.groups','keystock.options','keystock.static_refs',
    'keystock.audit','keystock.stock_events','keystock.receipt_corrections_v105',
    'keystock.catalogue_order_v50120','keystock.catalogue_order_defaults_v50120',
    'public.ks_user_selection_scope_v41706','public.ks_customer_brand_price_preference_v41710',
    'public.ks_customer_brand_scope_v41708','public.ks_customer_brand_assignments',
    'keysuite_staff.profiles','keysuite_staff.profile_audit',
    'public.ks_pricing_categories','public.ks_oem_brand_family_map','public.ks_oem_brand_series',
    'public.ks_quotations','public.ks_quotation_archive_v409'
  ]::regclass[] loop
    execute format('lock table %s in share row exclusive mode',relation);
    execute format(
      'select exists(select 1 from %s r where keystock.bsi_mentions(to_jsonb(r)) or
        to_jsonb(r)::text ~* %L)',relation,
      '(^|[^[:alnum:]_])BSIN?([^[:alnum:]_]|$)') into present;
    if present then raise exception 'BSI has persistent records in %. Leave database objects installed.',relation; end if;
  end loop;
  if exists(select 1 from public.ks_bsi_prices) or exists(select 1 from public.ks_bsi_rates)
    or exists(select 1 from public.ks_bsi_seal_adjustments)
    or exists(select 1 from keystock.bsi_quote_cost_evidence)
    then raise exception 'BSI has persistent records. Leave database objects installed.'; end if;

  if (select count(*) from keystock.bsi_function_baseline)<>9
    then raise exception 'Expected BSI function baseline is missing'; end if;
  for target in select * from keystock.bsi_function_baseline loop
    select pg_get_functiondef(oid) ddl,proacl acl,proowner owner into actual
      from pg_proc where oid=to_regprocedure(target.signature);
    if not found or actual.ddl is distinct from target.installed_ddl or actual.acl is distinct from target.installed_acl
      or actual.owner is distinct from target.installed_owner
      then raise exception 'Installed BSI definition or permissions changed: %',target.signature; end if;
  end loop;
  for target in
    select * from keystock.bsi_function_baseline where signature not in (
      'keystock.catalog()','keystock.catalogue_before_v50214()',
      'keystock.receipt_configuration_v102(text,text,jsonb,text)',
      'keystock.receipt_configuration_before_v50214(text,text,jsonb,text)')
  loop
    execute target.original_ddl;
    select pg_get_functiondef(oid) ddl,proacl acl,proowner owner into strict actual
      from pg_proc where oid=to_regprocedure(target.signature);
    if actual.ddl is distinct from target.original_ddl or actual.acl is distinct from target.installed_acl
      or actual.owner is distinct from target.installed_owner
      then raise exception 'Original function could not be verified: %',target.signature; end if;
  end loop;

  drop function keystock.receipt_configuration_v102(text,text,jsonb,text);
  alter function keystock.receipt_configuration_before_v50214(text,text,jsonb,text) rename to receipt_configuration_v102;
  drop function keystock.catalog();
  alter function keystock.catalogue_before_v50214() rename to catalog;

  for target in select * from (values
    ('keystock.catalog()', 'keystock.catalogue_before_v50214()', 'catalogue_before_v50214','catalog'),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)',
     'keystock.receipt_configuration_before_v50214(text,text,jsonb,text)',
     'receipt_configuration_before_v50214','receipt_configuration_v102')
  ) restored(signature,baseline,former_name,current_name)
  loop
    select replace(original_ddl,'FUNCTION keystock.'||target.former_name||'(',
      'FUNCTION keystock.'||target.current_name||'(')
    into strict original from keystock.bsi_function_baseline where signature=target.baseline;
    if pg_get_functiondef(to_regprocedure(target.signature)) is distinct from original
      or not exists(select 1 from pg_proc p join keystock.bsi_function_baseline b on b.signature=target.baseline
        where p.oid=to_regprocedure(target.signature) and p.proacl is not distinct from b.installed_acl
          and p.proowner=b.installed_owner)
      then raise exception 'Original function could not be verified: %',target.signature; end if;
  end loop;
end $$;

drop trigger bsi_quote_guard on public.ks_quotations;
drop trigger bsi_quote_archive_guard on public.ks_quotation_archive_v409;
drop trigger bsi_configuration_guard on keystock.configurations;
drop policy bsi_master_brand_read on public.ks_oem_brands;
drop function public.keysuite_bsi_quote_cost_v50214(uuid);
drop function keystock.bsi_quote_guard(),keystock.bsi_visible_evidence(uuid),
  keystock.bsi_configuration_guard(),keystock.bsi_commercial_lines(jsonb),keystock.bsi_public_item(jsonb),
  keystock.bsi_cost_has_stock(jsonb),keystock.bsi_can_stock_cost(text),keystock.bsi_can_quote(text,text,text),
  keystock.bsi_document_has_item(jsonb),keystock.bsi_nested_item(jsonb),
  keystock.bsi_mentions(jsonb),keystock.bsi_quote_item(jsonb),keystock.bsi_source(jsonb);
drop table keystock.bsi_quote_cost_evidence,keystock.bsi_function_baseline,
  public.ks_bsi_prices,public.ks_bsi_rates,public.ks_bsi_seal_adjustments,
  public.ks_bsi_skus,public.ks_bsi_seals,public.ks_bsi_models;
drop function keystock.bsi_in_scope();

notify pgrst,'reload schema';
commit;
