begin;

create table keystock.model_stock_codes (
  company_id text not null,
  item_key text not null,
  stock_code text not null check (length(stock_code) between 1 and 120),
  primary key (company_id, item_key)
);
alter table keystock.model_stock_codes enable row level security;
revoke all on keystock.model_stock_codes from public, anon, authenticated;

create function public.keysuite_stock_codes_v50212(p_changes jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  tenant text := public.keysuite_current_company_id();
  perms jsonb;
begin
  if auth.uid() is null or public.keysuite_has_access() is not true or nullif(tenant,'') is null then
    raise exception 'Stock viewing permission required' using errcode = '42501';
  end if;
  perms := keystock.ledger_permissions(tenant, lower(public.keysuite_current_role()));
  if perms->>'view_stock' is distinct from 'true' then
    raise exception 'Stock viewing permission required' using errcode = '42501';
  end if;

  if p_changes is not null then
    if perms->>'manage_stock_dropdowns' is distinct from 'true' then
      raise exception 'Dropdown Management permission required' using errcode = '42501';
    end if;
    if jsonb_typeof(p_changes) <> 'object' or octet_length(p_changes::text) > 2000000 then
      raise exception 'Invalid Stock Code changes' using errcode = '22023';
    end if;
    if exists (
      with known as (
        select key from keystock.catalog() where keystock.allowed_family(family)
        union select key from keystock.items where company_id=tenant and keystock.allowed_family(family)
      )
      select 1 from jsonb_each(p_changes) c
      where jsonb_typeof(c.value) <> 'string' or length(btrim(c.value #>> '{}')) > 120
        or not exists (select 1 from known where known.key=c.key)
    ) then
      raise exception 'Invalid Stock Code or model. Refresh and try again.' using errcode = '22023';
    end if;
    delete from keystock.model_stock_codes s using jsonb_each_text(p_changes) c
      where s.company_id=tenant and s.item_key=c.key and btrim(c.value)='';
    insert into keystock.model_stock_codes (company_id,item_key,stock_code)
      select tenant,c.key,btrim(c.value) from jsonb_each_text(p_changes) c where btrim(c.value)<>''
      on conflict (company_id,item_key) do update set stock_code=excluded.stock_code;
  end if;

  return coalesce((
    with known as (
      select key from keystock.catalog() where keystock.allowed_family(family)
      union select key from keystock.items where company_id=tenant and keystock.allowed_family(family)
    )
    select jsonb_object_agg(s.item_key,s.stock_code)
    from keystock.model_stock_codes s join known on known.key=s.item_key
    where s.company_id=tenant
  ),'{}'::jsonb);
end;
$$;

revoke all on function public.keysuite_stock_codes_v50212(jsonb) from public, anon, authenticated;
grant execute on function public.keysuite_stock_codes_v50212(jsonb) to authenticated;

commit;
