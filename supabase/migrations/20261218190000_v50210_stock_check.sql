begin;

-- Quantity-only projections of the same complete, reserved and incomplete
-- positions used by KeyStock. Configuration rows with no positions retain zeroes.
create function public.keysuite_quick_stock_v50210(p_families text[] default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  tenant text := public.keysuite_current_company_id();
  result jsonb;
begin
  if auth.uid() is null or public.keysuite_has_access() is not true
      or nullif(tenant,'') is null
      or keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock'
         is distinct from 'true' then
    raise exception 'Stock viewing permission required' using errcode='42501';
  end if;

  with models as (
    select key,family,model from keystock.catalog()
      where p_families is null or family=any(p_families)
    union
    select key,family,model from keystock.items
      where company_id=tenant and (p_families is null or family=any(p_families))
  ), configurations as (
    select c.* from keystock.configurations c
    where c.company_id=tenant and exists(select 1 from models m where m.key=c.item_key)
  ), reserved as (
    select position_id,sum(remaining) quantity from keystock.allocations
    where company_id=tenant and remaining>0 group by position_id
  ), complete as (
    select p.configuration_id,sum(p.quantity) quantity,sum(coalesce(r.quantity,0)) reserve
    from keystock.positions p join configurations cfg on cfg.id=p.configuration_id
    left join reserved r on r.position_id=p.id
    where p.company_id=tenant group by p.configuration_id
  ), incomplete as (
    select u.configuration_id,count(*) quantity from keystock.incomplete_units_v105 u
    join configurations cfg on cfg.id=u.configuration_id
    where u.company_id=tenant and u.closed_at is null group by u.configuration_id
  ), quantities as (
    select cfg.item_key, cfg.id, cfg.variant,
      coalesce(c.quantity,0)+coalesce(i.quantity,0) total,
      coalesce(c.reserve,0) reserve, coalesce(i.quantity,0) incomplete,
      coalesce(c.quantity,0)-coalesce(c.reserve,0) on_hand,
      coalesce(choices.dimensions,'{}'::jsonb) dimensions
    from configurations cfg left join complete c on c.configuration_id=cfg.id
    left join incomplete i on i.configuration_id=cfg.id
    left join lateral (
      select jsonb_object_agg(g.id,jsonb_build_object('label',g.label,'kind',g.kind,'values',opts.labels)) dimensions
      from jsonb_each(cfg.selections) sel
      join keystock.groups g on g.company_id=tenant and g.id::text=sel.key
      cross join lateral (
        select coalesce(jsonb_agg(o.label order by o.label),'[]'::jsonb) labels
        from jsonb_array_elements_text(case jsonb_typeof(sel.value)
          when 'array' then sel.value else jsonb_build_array(sel.value) end) opt(id)
        join keystock.options o on o.company_id=tenant and o.id::text=opt.id
      ) opts
    ) choices on true
  )
  select coalesce(jsonb_agg(jsonb_build_object('key',m.key,'family',m.family,'model',m.model,
    'configurations',coalesce(q.rows,'[]'::jsonb)) order by m.family,m.model),'[]'::jsonb)
  into result from models m
  left join lateral (
    select jsonb_agg(to_jsonb(q0)-'item_key' order by q0.variant,q0.id) rows
    from quantities q0 where q0.item_key=m.key
  ) q on true;

  return result;
end $$;

revoke all on function public.keysuite_quick_stock_v50210(text[]) from public,anon,authenticated;
grant execute on function public.keysuite_quick_stock_v50210(text[]) to authenticated;
notify pgrst,'reload schema';
commit;
