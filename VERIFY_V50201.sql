begin read only;

select to_regprocedure('public.keysuite_catalogue_order_v50120(text,text[],integer)') as shared_sort_rpc,
       to_regclass('public.ks_so_component_prices_v50201') as so_component_prices;

select family,count(*) as models,sum(jsonb_array_length(choices)) as active_variations
from keystock.catalog() where family in ('ISO','SO') group by family order by family;

select id,model,rarity,jsonb_array_length(variants) as configurations,
       (select count(*) from jsonb_array_elements(variants) v
        where v->>'priceUsd' is not null or v->>'priceRmb' is not null or v->>'priceMyr' is not null) as priced_configurations
from public.ks_products_es where model in ('ES 65-16','ES 65-16H');

select scope,codes from keystock.catalogue_order_defaults_v50120 where scope in ('ISO','SO') order by scope;

select count(*) as previous_iso_models,
       sum(jsonb_array_length(choices)) as previous_iso_variations
from keystock.catalogue_before_v50201() where family='ISO';

select count(*) as iso_br_price_overrides
from public.ks_iso_price_overrides_v50011
where product_id like 'iso-%' and material in ('CI / BR / SS / MS','CI / BR / SS / GP');

commit;
