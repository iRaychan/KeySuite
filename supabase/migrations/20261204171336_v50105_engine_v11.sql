begin;

-- V1.1 changed shaft diameters only. Existing source prices and rarity are
-- checked for differences and preserved, including intentional nulls.
create temporary table engine_v11_import (
  id text primary key, shaft_mm numeric not null, usd numeric, rarity text not null
) on commit drop;
insert into engine_v11_import values
  ('engine-bac-40', 24, null, 'many'),
  ('engine-bac-55', 24, null, 'many'),
  ('engine-bac-75', 24, null, 'many'),
  ('engine-bac-100', 24, null, 'many'),
  ('engine-bvac-200', 24, null, 'many'),
  ('engine-bvac-250', 24, null, 'many'),
  ('engine-bwc-3n25g', 55, 1170, 'common'),
  ('engine-bwc-3n30g', 55, 1201, 'common'),
  ('engine-bwc-4n40e', 55, 1264, 'common'),
  ('engine-bwc-4n45e', 55, 1302, 'common'),
  ('engine-bwc-4n55e', 55, 1414, 'common'),
  ('engine-bwc-4n60e', 55, 1494, 'common'),
  ('engine-bwc-4n85e', 55, 1817, 'common'),
  ('engine-bwc-4n95e', 55, 1932, 'common'),
  ('engine-bwc-4n100', 55, 2015, 'common'),
  ('engine-bwc-4t120e', 55, 2337, 'common'),
  ('engine-bwc-6t140b', 65, 4213, 'rare'),
  ('engine-bwc-6t170b', 65, 4452, 'rare'),
  ('engine-bwc-6i200b', 65, 4613, 'rare'),
  ('engine-bwc-6i240b', 65, 4855, 'rare'),
  ('engine-bwc-6i270a', 65, 6032, 'rare'),
  ('engine-bwc-6i300w', 75, 7960, 'rare'),
  ('engine-bwc-6i350w', 75, 8283, 'rare'),
  ('engine-bwc-4i75ds', 55, 2868, 'common'),
  ('engine-bwc-4i100ds', 55, 3027, 'common'),
  ('engine-bwc-6n105bs', 65, 3477, 'common'),
  ('engine-bwc-6i140bs', 65, 3922, 'rare'),
  ('engine-bwc-6i160bs', 65, 4097, 'rare'),
  ('engine-bwc-6i190js', 65, 4717, 'rare'),
  ('engine-bwc-6i200as', 65, 5815, 'rare'),
  ('engine-bwc-6i220as', 65, 6101, 'rare'),
  ('engine-bwc-6t270ws', 65, 6689, 'rare'),
  ('engine-bwc-6i325ws', 75, 6938, 'rare'),
  ('engine-bwc-6i350ws', 75, 7733, 'rare'),
  ('engine-bwc-6i400ws', 75, 8290, 'rare'),
  ('engine-bwc-6i475ms', 75, 11088, 'rare'),
  ('engine-bwc-6i540ms', 75, 13855, 'rare');

do $$
declare
  overridden_specs text[];
  price_conflicts text[];
begin
  if exists (
    select from engine_v11_import i
    left join public.ks_engine_catalogue c using (id)
    where c.id is null
  ) then
    raise exception 'V5.01.04 Engine catalogue is required before V1.1';
  end if;

  select array_agg(i.id order by i.id) into overridden_specs
  from engine_v11_import i join public.ks_engine_catalogue c using (id)
  where c.shaft_mm is not null and c.shaft_mm <> i.shaft_mm;
  if overridden_specs is not null then
    raise exception 'Review existing Engine shaft values before import: %', overridden_specs;
  end if;

  select array_agg(i.id order by i.id) into price_conflicts
  from engine_v11_import i
  left join public.ks_engine_prices p on p.product_id=i.id and p.currency='USD'
  where p.price is distinct from i.usd or p.rarity is distinct from i.rarity;
  if price_conflicts is not null then
    raise notice 'Preserved USD price/rarity differences for: %', price_conflicts;
  end if;
end;
$$;

update public.ks_engine_catalogue c
set shaft_mm=i.shaft_mm
from engine_v11_import i
where c.id=i.id and c.shaft_mm is null;

commit;
