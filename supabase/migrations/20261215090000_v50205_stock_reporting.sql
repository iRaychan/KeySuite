begin;

-- Reuse the ledger's on-hand calculation: complete quantity less open allocations.
create function keystock.reporting_v50205(report text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  tenant text := public.keysuite_current_company_id();
  role_name text := lower(public.keysuite_current_role());
  result jsonb;
begin
  if auth.uid() is null or public.keysuite_has_access() is not true or nullif(tenant,'') is null then
    raise exception 'Stock reporting access denied' using errcode='42501';
  end if;

  if report='availability' then
    if keystock.ledger_permissions(tenant,role_name)->>'view_stock' is distinct from 'true' then
      raise exception 'Stock viewing permission required' using errcode='42501';
    end if;
    with allocated as (
      select position_id,sum(remaining) as reserved from keystock.allocations
      where company_id=tenant and remaining>0 group by position_id
    ), available as (
      select cfg.item_key,cfg.variant,sum(p.quantity-coalesce(a.reserved,0)) as quantity
      from keystock.positions p
      join keystock.configurations cfg on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
      left join allocated a on a.position_id=p.id
      where p.company_id=tenant group by cfg.item_key,cfg.variant
    ), models as (
      select key,family,model from keystock.catalog()
      union
      select key,family,model from keystock.items where company_id=tenant and independent
    )
    select coalesce(jsonb_agg(jsonb_build_object('key',m.key,'family',m.family,'model',m.model,
      'variants',coalesce(v.quantities,'{}'::jsonb))), '[]'::jsonb) into result
    from models m
    left join lateral (
      select jsonb_object_agg(coalesce(a.variant,''),a.quantity) as quantities
      from available a where a.item_key=m.key
    ) v on true;
    return result;
  end if;

  if report is distinct from 'summary' or coalesce(
    (select permissions->>'view_stock_summary' from public.ks_role_permissions
     where company_id::text=tenant and lower(role)=role_name limit 1),
    case when role_name='owner' then 'full' else 'none' end
  ) is distinct from 'full' then
    raise exception 'Stock Summary permission required' using errcode='42501';
  end if;

  with physical as (
    select i.family,i.model,'Complete stock' as kind,p.id as record_id,p.quantity,l.unit_cost_myr as cost
    from keystock.positions p
    join keystock.lots l on (l.company_id,l.id)=(p.company_id,p.lot_id)
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
    join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
    where p.company_id=tenant and p.quantity>0
    union all
    select i.family,i.model,'Incomplete pump',u.id,1,null
    from keystock.incomplete_units_v105 u
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
    join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
    where u.company_id=tenant and u.closed_at is null
    union all
    select i.family,i.model,'Spare batch',b.id,b.quantity,b.unit_cost_myr
    from keystock.spare_batches_v50117 b
    join keystock.items i on (i.company_id,i.key)=(b.company_id,b.item_key)
    where b.company_id=tenant and b.quantity>0
    union all
    select i.family,i.model,'Retained spare',m.id,held.quantity,null
    from keystock.missing_components_v105 m
    join keystock.incomplete_units_v105 u on (u.company_id,u.id)=(m.company_id,m.unit_id)
    join keystock.configurations cfg on (cfg.company_id,cfg.id)=(u.company_id,u.configuration_id)
    join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
    cross join lateral (select keystock.retained_available_v50117(m.company_id,m.id) as quantity) held
    where m.company_id=tenant and m.purpose='spare' and held.quantity>0
  ), series as (
    select family from keystock.catalog()
    union
    select family from keystock.items where company_id=tenant
  ), totals as (
    select family,sum(quantity) as quantity,round(sum(quantity*cost),2) as value,
      sum(quantity) filter (where cost is null) as unvalued_quantity
    from physical group by family
  ), cards as (
    select s.family,coalesce(t.quantity,0) as quantity,coalesce(t.value,0) as value,
      coalesce(t.unvalued_quantity,0) as unvalued_quantity
    from series s left join totals t using (family)
  )
  select jsonb_build_object(
    'series',coalesce((select jsonb_agg(to_jsonb(c) order by c.family) from cards c),'[]'::jsonb),
    'unvalued',coalesce((select jsonb_agg(to_jsonb(p)-'cost' order by p.family,p.model,p.record_id)
      from physical p where p.cost is null),'[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke all on function keystock.reporting_v50205(text) from public,anon,authenticated;
grant execute on function keystock.reporting_v50205(text) to authenticated;

create function public.keysuite_stock_reporting_v50205(p_report text) returns jsonb
language sql stable security invoker set search_path='' as $$
  select keystock.reporting_v50205(p_report)
$$;
revoke all on function public.keysuite_stock_reporting_v50205(text) from public,anon,authenticated;
grant execute on function public.keysuite_stock_reporting_v50205(text) to authenticated;
notify pgrst,'reload schema';
commit;
