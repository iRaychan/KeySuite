begin;

-- Preserve the existing exact identity even when its ID differs from the new-ID convention.
lock table public.ks_products_es in share row exclusive mode;
do $$
begin
  if exists (
    select regexp_replace(upper(model), '[^A-Z0-9]', '', 'g')
    from public.ks_products_es
    group by 1 having count(*) > 1
  ) then
    raise exception 'Resolve duplicate ES model names before applying V5.02.00';
  end if;
end $$;

with requested(id, model, normalized, sequence) as (
  values ('es-es-100-26h','ES 100-26H','ES10026H',1),
         ('es-es-100-32h','ES 100-32H','ES10032H',2)
), ordering as (
  select coalesce(max(source_row::integer),0) as last_row from public.ks_products_es
), configuration_labels as (
  select unnest(array[
    'CI / SS / SS / MS','CI / SS / SS / GP','CI / CI / SS / MS','CI / CI / SS / GP',
    'CI / BZ / SS / MS','CI / BZ / SS / GP','SS304','SS316','Duplex 2205','Duplex 2507'
  ]) as material
), blank_configurations as (
  select jsonb_agg(jsonb_build_object('material',material,'priceUsd',null,'priceRmb',null,
    'priceMyr',null,'rarity','many')) as variants
  from configuration_labels
)
insert into public.ks_products_es(id,model,source_row,rarity,variants)
select requested.id, requested.model, ordering.last_row+requested.sequence,'many',blank_configurations.variants
from requested cross join ordering cross join blank_configurations
where not exists (
  select 1 from public.ks_products_es current
  where regexp_replace(upper(current.model),'[^A-Z0-9]','','g')=requested.normalized
);

-- Append one exact commercial key without altering the value or order of any existing fields.
update public.ks_products_es
set variants=coalesce(variants,'[]'::jsonb)||jsonb_build_array(jsonb_build_object(
  'material','CI / CI / SS / DS','priceUsd',null,'priceRmb',null,'priceMyr',null,'rarity','many'))
where not exists (
  select 1 from jsonb_array_elements(variants) entry
  where regexp_replace(upper(entry->>'material'),'[^A-Z0-9]','','g')='CICISSDS'
);

commit;
