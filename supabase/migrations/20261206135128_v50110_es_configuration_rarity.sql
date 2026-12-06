begin;

-- Keep the existing ES catalogue and source amounts. Initialize only absent
-- configuration rarity, using the same model fallback as the previous client.
update public.ks_products_es as product
set variants = (
  select jsonb_agg(
    case when config->>'rarity' in ('many','common','rare','fixed') then config
    else config || jsonb_build_object('rarity', coalesce(product.rarity,'common')) end
    order by position
  )
  from jsonb_array_elements(product.variants) with ordinality as entry(config,position)
)
where exists (select 1 from jsonb_array_elements(product.variants) as entry(config)
              where config->>'rarity' is null);

create function public.keysuite_save_es_configurations_v50110(
  p_product_id text, p_currency text, p_edits jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved jsonb;
  input_count integer;
  price_key text;
begin
  if auth.uid() is null or public.keysuite_permission_level_textid_v40401('manage_price_list') is distinct from 'full' then
    raise exception 'Your role cannot maintain ES pricing.';
  end if;
  price_key := case p_currency when 'USD' then 'priceUsd' when 'RMB' then 'priceRmb' when 'MYR' then 'priceMyr' end;
  if price_key is null or jsonb_typeof(p_edits) is distinct from 'array' then
    raise exception 'Invalid ES price changes.';
  end if;
  input_count := jsonb_array_length(p_edits);
  if input_count = 0 or input_count <> (select count(distinct edit->>'material') from jsonb_array_elements(p_edits) edits(edit))
    or exists (
      select 1 from jsonb_array_elements(p_edits) edits(edit)
      where edit->>'rarity' is null or edit->>'rarity' not in ('many','common','rare','fixed')
        or not edit ? 'price'
        or case jsonb_typeof(edit->'price')
          when 'number' then (edit->>'price')::numeric < 0
          when 'null' then false else true end
    ) then
    raise exception 'Invalid or duplicate ES configuration values.';
  end if;

  select product.variants into saved from public.ks_products_es product
    where product.id::text = p_product_id for update;
  if saved is null or exists (
    select 1 from jsonb_array_elements(p_edits) edits(edit)
    where regexp_replace(upper(edit->>'material'),'[^A-Z0-9]','','g') in ('CIBRSSMS','CIBRSSGP','CICISSDYNAMIC')
      or not exists (select 1 from jsonb_array_elements(saved) entries(config)
                     where config->>'material' = edit->>'material')
  ) then
    raise exception 'ES model or configuration is unavailable.';
  end if;
  update public.ks_products_es product
  set variants = (
    select jsonb_agg(
      case when edit is null then config else
        config || jsonb_build_object(price_key, edit->'price','rarity',edit->>'rarity') end
      order by position
    )
    from jsonb_array_elements(product.variants) with ordinality entries(config,position)
    left join jsonb_array_elements(p_edits) edits(edit) on edit->>'material'=config->>'material'
  )
  where product.id::text=p_product_id
  returning product.variants into saved;
  return saved;
end;
$$;
revoke all on function public.keysuite_save_es_configurations_v50110(text,text,jsonb) from public, anon;
grant execute on function public.keysuite_save_es_configurations_v50110(text,text,jsonb) to authenticated;

commit;
