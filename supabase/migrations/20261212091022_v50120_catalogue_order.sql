begin;

-- The catalogue is the source of physical SKUs. Couplings and tanks were
-- discoverable before Stage 1, but their pump receipt eligibility was never enabled.
create function keystock.receivable_family_v50120(family text) returns boolean
language sql immutable strict set search_path='' as $$
  select keystock.allowed_family(family)
    and family not in ('GWS','COUPLING','GENERAL','KEYLAB')
$$;
revoke all on function keystock.receivable_family_v50120(text) from public,anon,authenticated;

alter function keystock.catalog() rename to catalogue_before_v50120;
create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
  select * from keystock.catalogue_before_v50120()
  union all
  select 'G:'||p.id,'G',p.model,'B.G.Reich',
    jsonb_build_array(jsonb_build_object('code',case p.phase when '1Ph' then 'M' else 'T' end,'label',p.phase))
  from public.ks_products_g p where p.active
$$;
revoke all on function keystock.catalog(),keystock.catalogue_before_v50120() from public,anon,authenticated;

-- Keep the existing receipt validation chain and exact B/BCP phase behavior.
create or replace function keystock.receipt_configuration_before_bgj(c text, k text, sels jsonb, requested_variant text) returns uuid
language plpgsql volatile set search_path='' as $$
declare source record; linked jsonb; chosen text; config uuid;
begin
  select * into source from keystock.catalog() where key=k;
  if not found or not keystock.receivable_family_v50120(source.family) then
    raise exception 'Select a supported catalogue model';
  end if;
  insert into keystock.items(company_id,key,family,model,brand) values(c,k,source.family,source.model,source.brand)
    on conflict do nothing;
  perform keystock.validate_selections(c,k,sels);
  select jsonb_object_agg(g.id::text,sels->g.id::text) into linked
    from keystock.groups g where g.company_id=c and g.item_key=k and g.kind='linked' and not g.retired;
  if source.family in ('B','BCP','G') then
    chosen:=source.choices->0->>'code';
    if nullif(requested_variant,'') is not null and requested_variant<>chosen then
      raise exception 'Select the phase for this exact close-coupled pump SKU';
    end if;
  elsif linked is not null then
    select variant into chosen from keystock.mappings
      where company_id=c and item_key=k and selections=linked and not retired;
    if chosen is not null and not exists(select 1 from jsonb_array_elements(source.choices) v where v->>'code'=chosen) then
      chosen:=null;
    end if;
  elsif requested_variant<>'' then
    if not exists(select 1 from jsonb_array_elements(source.choices) v where v->>'code'=requested_variant) then
      raise exception 'Select an existing exact configuration';
    end if;
    chosen:=requested_variant;
  end if;
  insert into keystock.configurations(company_id,item_key,selections,variant)
    values(c,k,sels,coalesce(chosen,'')) on conflict do nothing;
  select id into strict config from keystock.configurations
    where company_id=c and item_key=k and selections=sels and variant=coalesce(chosen,'');
  return config;
end $$;
revoke all on function keystock.receipt_configuration_before_bgj(text,text,jsonb,text) from public,anon,authenticated;

-- Capture the starting catalogue order independently of the tenant's changes.
-- Keys registered after this migration follow the captured keys until reordered.
create table keystock.catalogue_order_defaults_v50120 (
  scope text primary key,
  codes text[] not null
);
alter table keystock.catalogue_order_defaults_v50120 enable row level security;
revoke all on keystock.catalogue_order_defaults_v50120 from public,anon,authenticated;

with catalogue as materialized (select * from keystock.catalog()),
variants as (
  select family, variant->>'code' code, min(position) position
  from catalogue cross join lateral jsonb_array_elements(choices) with ordinality as v(variant,position)
  where nullif(variant->>'code','') is not null
  group by family, variant->>'code'
)
insert into keystock.catalogue_order_defaults_v50120(scope,codes)
select '@series',array_agg(distinct family order by family) from catalogue having count(*)>0
union all
select family,array_agg(code order by position,code) from variants group by family;

create table keystock.catalogue_order_v50120 (
  company_id text not null,
  scope text not null,
  codes text[] not null,
  revision integer not null check (revision > 0),
  primary key (company_id, scope)
);
alter table keystock.catalogue_order_v50120 enable row level security;
revoke all on keystock.catalogue_order_v50120 from public, anon, authenticated;

create function keystock.catalogue_order_v50120(p_scope text, p_codes text[], p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  tenant text;
  known text[];
begin
  if auth.uid() is null or public.keysuite_has_access() is not true then
    raise exception 'Access denied' using errcode='42501';
  end if;
  tenant := public.keysuite_current_company_id();
  if nullif(tenant,'') is null then
    raise exception 'Company required' using errcode='42501';
  end if;

  if p_scope is not null then
    if keystock.ledger_permissions(tenant, lower(public.keysuite_current_role()))->>'manage_stock_dropdowns' is distinct from 'true' then
      raise exception 'Dropdown Management permission required' using errcode='42501';
    end if;
    if p_scope = '@series' then
      select array_agg(distinct family) into known from keystock.catalog();
    else
      select array_agg(distinct choice->>'code') into known
        from keystock.catalog() c cross join lateral jsonb_array_elements(c.choices) choice
        where c.family = p_scope and nullif(choice->>'code','') is not null;
    end if;
    if known is null or p_codes is null or p_revision is null or p_revision < 0
      or octet_length(p_codes::text) > 200000 or array_ndims(p_codes) is distinct from 1
      or cardinality(p_codes) <> cardinality(known)
      or not (p_codes @> known and known @> p_codes) then
      raise exception 'Catalogue changed. Refresh and try again.' using errcode='22023';
    end if;

    if p_revision = 0 then
      insert into keystock.catalogue_order_v50120(company_id,scope,codes,revision)
        values(tenant,p_scope,p_codes,1) on conflict do nothing;
    else
      update keystock.catalogue_order_v50120
        set codes=p_codes, revision=revision+1
        where company_id=tenant and scope=p_scope and revision=p_revision;
    end if;
    if not found then
      raise exception 'Another user changed this order. Refresh and try again.' using errcode='40001';
    end if;
  end if;

  return jsonb_build_object(
    'orders',coalesce((
      select jsonb_object_agg(scope,jsonb_build_object('codes',codes,'revision',revision))
      from keystock.catalogue_order_v50120 where company_id=tenant
    ),'{}'::jsonb),
    'defaults',coalesce((
      select jsonb_object_agg(scope,codes) from keystock.catalogue_order_defaults_v50120
    ),'{}'::jsonb),
    'receivable',coalesce((
      select jsonb_agg(family order by family)
      from (select distinct family from keystock.catalog() where keystock.receivable_family_v50120(family)) eligible
    ),'[]'::jsonb)
  );
end $$;

create function public.keysuite_catalogue_order_v50120(
  p_scope text default null, p_codes text[] default null, p_revision integer default null
) returns jsonb language sql security invoker set search_path='' as $$
  select keystock.catalogue_order_v50120(p_scope,p_codes,p_revision)
$$;

revoke all on function keystock.catalogue_order_v50120(text,text[],integer),
  public.keysuite_catalogue_order_v50120(text,text[],integer) from public, anon, authenticated;
grant execute on function keystock.catalogue_order_v50120(text,text[],integer),
  public.keysuite_catalogue_order_v50120(text,text[],integer) to authenticated;
notify pgrst,'reload schema';
commit;
