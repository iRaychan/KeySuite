begin;
-- Only stored Price keys on linked Live customers whose resolved keys differ.
-- Fixed / independent customers, rates, margins and Curve preferences are preserved.
do $$
declare tenant text;
begin
  for tenant in select distinct company_id from public.ks_customers where staff_pricing_mode='live'
  loop
    perform keysuite_staff.refresh_live_price_keys(tenant);
  end loop;
end
$$;
commit;
