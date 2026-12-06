begin;

alter table public.ks_baseplate_tank_prices add column rarity text
  check (rarity in ('many','common','rare','fixed'));
alter table public.ks_engine_battery_prices add column rarity text
  check (rarity in ('many','common','rare','fixed'));
alter table public.ks_app_settings add column shared_c_channel_costing jsonb
  check (jsonb_typeof(shared_c_channel_costing) = 'object');

-- Merge only agreed legacy values. The exception reports every disagreement
-- and rolls back the entire migration before any production price is changed.
do $$
declare master jsonb; conflicts jsonb;
begin
  with settings as (
    select baseplate_costing es, iso_baseplate_costing iso,
      (select costing from public.ks_hsc_baseplate_costing where id='default') hsc
    from public.ks_app_settings where id='default' for update
  ), defaults(size, stock, labour, misc) as (
    values ('1½" x 3"',205,150,50), ('2" x 4"',270,200,100),
      ('2½" x 5"',390,250,150), ('3" x 6"',540,300,200),
      ('3½" x 7"',950,350,250), ('3½" x 8"',1080,400,300)
  ), fields as (
    select d.size, f.key, f.legacy_key, f.fallback
    from defaults d cross join lateral (values
      ('pricePerStock','price_per_stock',d.stock),
      ('labour','labour',d.labour), ('misc','misc',d.misc)
    ) f(key,legacy_key,fallback)
  ), resolved as (
    select f.size, f.key, coalesce(min(v.amount),f.fallback) amount,
      count(distinct v.amount)>1 disputed,
      jsonb_object_agg(b.family,to_jsonb(v.amount)) filter (where v.amount is not null) sources
    from fields f cross join settings s
    cross join lateral (values ('ES',s.es),('ISO',s.iso),('HSC',s.hsc)) b(family,book)
    cross join lateral (select coalesce(b.book->'cChannels',b.book->'c_channels')->f.size row_data) c
    cross join lateral (select coalesce(c.row_data->>f.key,c.row_data->>f.legacy_key) raw_amount) r
    cross join lateral (select case when r.raw_amount ~ '^[0-9]+(\.[0-9]+)?$' then r.raw_amount::numeric end amount) v
    group by f.size,f.key,f.fallback
  ), channels as (
    select size, jsonb_object_agg(key,amount) fields from resolved group by size
  )
  select (select jsonb_object_agg(size,fields) from channels),
    (select jsonb_agg(jsonb_build_object('size',size,'field',key,'saved',sources) order by size,key)
     from resolved where disputed)
  into master,conflicts;
  if conflicts is not null then
    raise exception 'Conflicting legacy C-Channel values. Review approved prices before migration.'
      using detail=conflicts::text;
  end if;
  if master is null then raise exception 'KeySuite default costing settings were not found.'; end if;
  update public.ks_app_settings set shared_c_channel_costing=master where id='default';
end;
$$;

create function public.keysuite_save_shared_c_channel_v50109(p_costing jsonb,p_expected jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare saved jsonb;
begin
  if auth.uid() is null or public.keysuite_permission_level_textid_v40401('manage_price_list') is distinct from 'full' then
    raise exception 'Your role cannot maintain shared C-Channel costing.';
  end if;
  if p_costing is null or jsonb_typeof(p_costing) is distinct from 'object' then
    raise exception 'Invalid shared C-Channel costing.';
  end if;
  if (select count(*) from jsonb_object_keys(p_costing)) <> 6 or not
      p_costing ?& array['1½" x 3"','2" x 4"','2½" x 5"','3" x 6"','3½" x 7"','3½" x 8"'] then
    raise exception 'Invalid shared C-Channel sizes.';
  end if;
  if exists (select 1 from jsonb_each(p_costing) as channel(size,fields)
    where jsonb_typeof(fields) is distinct from 'object' or
      not fields ?& array['pricePerStock','labour','misc']) then
    raise exception 'Invalid shared C-Channel fields.';
  end if;
  if exists (select 1 from jsonb_each(p_costing) channel
    cross join lateral jsonb_each(channel.value) field
    where field.key not in ('pricePerStock','labour','misc') or
      case jsonb_typeof(field.value)
        when 'null' then false when 'number' then (field.value::text)::numeric<0 else true end) then
    raise exception 'Shared C-Channel values must be non-negative numbers or blank.';
  end if;
  update public.ks_app_settings set shared_c_channel_costing=p_costing
    where id='default' and shared_c_channel_costing is not distinct from p_expected
    returning shared_c_channel_costing into saved;
  if saved is null then raise exception 'Shared C-Channel costing changed. Reload before saving.'; end if;
  return saved;
end;
$$;
revoke all on function public.keysuite_save_shared_c_channel_v50109(jsonb,jsonb) from public,anon;
grant execute on function public.keysuite_save_shared_c_channel_v50109(jsonb,jsonb) to authenticated;

commit;
