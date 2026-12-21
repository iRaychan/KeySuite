begin;

-- Run before the BHI catalogue rollback. Retain the commercial interface once
-- BHI has live or archived quotations, private costing evidence or assignments.
lock table public.ks_quotations, public.ks_quotation_archive_v409, keystock.bhi_quote_cost_evidence,
  public.ks_user_selection_scope_v41706, public.ks_customer_brand_price_preference_v41710,
  keysuite_staff.profiles, public.ks_pricing_categories in share row exclusive mode;

do $$
declare
  target record;
  fn oid;
begin
  if exists(select 1 from keystock.bhi_quote_cost_evidence)
    or exists(select 1 from public.ks_quotations where keystock.bhi_mentions(quote_data))
    or exists(select 1 from public.ks_quotation_archive_v409 where keystock.bhi_mentions(quote_data))
    or exists(select 1 from public.ks_user_selection_scope_v41706 s where to_jsonb(s)::text ~* '\|BHI"')
    or exists(select 1 from public.ks_customer_brand_price_preference_v41710 p where to_jsonb(p)::text ~* '\|BHI"')
    or exists(select 1 from keysuite_staff.profiles p where to_jsonb(p)::text ~* '\|BHI"')
    or exists(select 1 from public.ks_pricing_categories c where to_jsonb(c)::text ~* '"BHI"') then
    raise exception 'BHI commercial data or assignments exist. Preserve the installed BHI functions.';
  end if;

  if (select count(*) from keystock.bhi_commercial_function_baseline)<>4 then
    raise exception 'BHI commercial function baseline is incomplete';
  end if;
  for target in select * from keystock.bhi_commercial_function_baseline loop
    fn:=to_regprocedure(target.signature);
    if not exists (
      select 1 from pg_proc p where p.oid=fn and pg_get_functiondef(fn)=target.installed_ddl
        and p.proacl is not distinct from target.installed_acl and p.proowner=target.installed_owner
    ) then raise exception 'BHI commercial function changed: %',target.signature; end if;
    execute target.original_ddl;
    if not exists (
      select 1 from pg_proc p where p.oid=fn and pg_get_functiondef(fn)=target.original_ddl
        and p.proacl is not distinct from target.installed_acl and p.proowner=target.installed_owner
    ) then raise exception 'Option A function restoration could not be verified: %',target.signature; end if;
  end loop;
end $$;

drop trigger bhi_quote_guard on public.ks_quotations;
drop trigger bhi_quote_archive_guard on public.ks_quotation_archive_v409;
drop function public.keysuite_bhi_quote_cost_v50215(uuid);
drop function keystock.bhi_quote_guard(),keystock.bhi_visible_evidence(uuid);
drop function keystock.bhi_commercial_lines(jsonb),keystock.bhi_document_has_item(jsonb);
drop function keystock.bhi_public_item(jsonb),keystock.bhi_nested_item(jsonb),keystock.bhi_quote_item(jsonb),
  keystock.bhi_mentions(jsonb),keystock.bhi_can_quote(text,text,text);
drop table keystock.bhi_quote_cost_evidence,keystock.bhi_commercial_function_baseline;
notify pgrst,'reload schema';
commit;
