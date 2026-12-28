begin;
set local lock_timeout = '5s';

create table public.ks_horizontal_pump_models (
  family text not null check (family in ('BGH','BGSH')),
  id text not null,
  model text not null unique,
  product_group text not null,
  kw numeric not null check (kw>0),
  hp numeric not null check (hp>0),
  max_pressure numeric not null check (max_pressure>0),
  inlet_pressure numeric not null check (inlet_pressure>0 and inlet_pressure<=max_pressure),
  inlet text not null,
  outlet text not null,
  stages integer not null check (stages>0),
  weight_kg numeric not null check (weight_kg>0),
  primary key (family,id),
  check (id=lower(replace(model,' ','-')) and starts_with(model,family||' '))
);
create table public.ks_horizontal_pump_configurations (
  family text not null,
  model_id text not null,
  phase integer not null check (phase in (1,3)),
  primary key (family,model_id,phase),
  foreign key (family,model_id) references public.ks_horizontal_pump_models(family,id),
  check (family<>'BGSH' or phase=1)
);

-- Amended BGH!B4:K42, BGSH!B4:K4 and each Pricelist's phase markers.
insert into public.ks_horizontal_pump_models
  (family,id,model,product_group,kw,hp,max_pressure,inlet_pressure,inlet,outlet,stages,weight_kg)
values
  ('BGH', 'bgh-2-2', 'BGH 2-2', 'BGH 2', 0.37, 0.5, 10, 8, 'G1', 'G1', '2', 8),
  ('BGH', 'bgh-2-3', 'BGH 2-3', 'BGH 2', 0.37, 0.5, 10, 7, 'G1', 'G1', '3', 8.5),
  ('BGH', 'bgh-2-4', 'BGH 2-4', 'BGH 2', 0.55, 0.75, 10, 6, 'G1', 'G1', '4', 9.5),
  ('BGH', 'bgh-2-5', 'BGH 2-5', 'BGH 2', 0.55, 0.75, 10, 5, 'G1', 'G1', '5', 11),
  ('BGH', 'bgh-2-6', 'BGH 2-6', 'BGH 2', 0.75, 1, 10, 4, 'G1', 'G1', 6, 12),
  ('BGH', 'bgh-4-2', 'BGH 4-2', 'BGH 4', 0.55, 0.75, 10, 8, 'G1¼', 'G1', '2', 7),
  ('BGH', 'bgh-4-3', 'BGH 4-3', 'BGH 4', 0.75, 1, 10, 7, 'G1¼', 'G1', '3', 10),
  ('BGH', 'bgh-4-4', 'BGH 4-4', 'BGH 4', 0.75, 1, 10, 6, 'G1¼', 'G1', '4', 13),
  ('BGH', 'bgh-4-5', 'BGH 4-5', 'BGH 4', 1, 1.34, 10, 5, 'G1¼', 'G1', '5', 20),
  ('BGH', 'bgh-4-6', 'BGH 4-6', 'BGH 4', 1.1, 1.5, 10, 4, 'G1¼', 'G1', '6', 24),
  ('BGH', 'bgh-8-10', 'BGH 8-10', 'BGH 8', 0.55, 0.75, 10, 8, 'G1½', 'G1½', 1, 10.5),
  ('BGH', 'bgh-8-20-1', 'BGH 8-20-1', 'BGH 8', 0.75, 1, 10, 7, 'G1½', 'G1½', 2, 12),
  ('BGH', 'bgh-8-20', 'BGH 8-20', 'BGH 8', 1, 1.34, 10, 6, 'G1½', 'G1½', 2, 14),
  ('BGH', 'bgh-8-30-1', 'BGH 8-30-1', 'BGH 8', 1.5, 2, 10, 5, 'G1½', 'G1½', 3, 17),
  ('BGH', 'bgh-8-30', 'BGH 8-30', 'BGH 8', 1.85, 2.5, 10, 4, 'G1½', 'G1½', 3, 21.5),
  ('BGH', 'bgh-8-40-1', 'BGH 8-40-1', 'BGH 8', 2.2, 3, 10, 3, 'G1½', 'G1½', 4, 23),
  ('BGH', 'bgh-8-40', 'BGH 8-40', 'BGH 8', 2.2, 3, 10, 3, 'G1½', 'G1½', 4, 24),
  ('BGH', 'bgh-8-50', 'BGH 8-50', 'BGH 8', 2.2, 3, 10, 5, 'G2', 'G2', 5, 29),
  ('BGH', 'bgh-8-1b', 'BGH 8-1B', 'BGH 8', 0.55, 0.75, 10, 8, 'G1½', 'G1½', 1, 10),
  ('BGH', 'bgh-8-2b', 'BGH 8-2B', 'BGH 8', 0.75, 1, 10, 7, 'G1½', 'G1½', 2, 11.5),
  ('BGH', 'bgh-8-3b', 'BGH 8-3B', 'BGH 8', 1.1, 1.5, 10, 6, 'G1½', 'G1½', 3, 13),
  ('BGH', 'bgh-8-4b', 'BGH 8-4B', 'BGH 8', 1.5, 2, 10, 5, 'G1½', 'G1½', 4, 16),
  ('BGH', 'bgh-8-5b', 'BGH 8-5B', 'BGH 8', 2.2, 3, 10, 4, 'G1½', 'G1½', 5, 25),
  ('BGH', 'bgh-12-10', 'BGH 12-10', 'BGH 12', 1, 1.34, 10, 8, 'G1½', 'G1½', 1, 12),
  ('BGH', 'bgh-12-20-1', 'BGH 12-20-1', 'BGH 12', 1.5, 2, 10, 7, 'G1½', 'G1½', 2, 13.5),
  ('BGH', 'bgh-12-20', 'BGH 12-20', 'BGH 12', 1.85, 2.5, 10, 6, 'G1½', 'G1½', '2', 21),
  ('BGH', 'bgh-12-30-1', 'BGH 12-30-1', 'BGH 12', 2.2, 3, 10, 5, 'G1½', 'G1½', 3, 24),
  ('BGH', 'bgh-12-30', 'BGH 12-30', 'BGH 12', 3, 4, 10, 4, 'G1½', 'G1½', 3, 27),
  ('BGH', 'bgh-12-1b', 'BGH 12-1B', 'BGH 12', 0.75, 1, 10, 8, 'G1½', 'G1½', 1, 11),
  ('BGH', 'bgh-12-2b', 'BGH 12-2B', 'BGH 12', 1.1, 1.5, 10, 7, 'G1½', 'G1½', 2, 13),
  ('BGH', 'bgh-12-3b', 'BGH 12-3B', 'BGH 12', 1.85, 2.5, 10, 6, 'G1½', 'G1½', 3, 23),
  ('BGH', 'bgh-12-4b', 'BGH 12-4B', 'BGH 12', 2.2, 3, 10, 4, 'G1½', 'G1½', 4, 24),
  ('BGH', 'bgh-12-5b', 'BGH 12-5B', 'BGH 12', 3, 4, 10, 3, 'G1½', 'G1½', 5, 27),
  ('BGH', 'bgh-16-1', 'BGH 16-1', 'BGH 16', 1, 1.34, 10, 8, 'G2', 'G2', 1, 13.5),
  ('BGH', 'bgh-16-2', 'BGH 16-2', 'BGH 16', 1.5, 2, 10, 7, 'G2', 'G2', '2', 17),
  ('BGH', 'bgh-16-3', 'BGH 16-3', 'BGH 16', 2.2, 3, 10, 5, 'G2', 'G2', '3', 23),
  ('BGH', 'bgh-20-1', 'BGH 20-1', 'BGH 20', 1, 1.34, 10, 8, 'G2', 'G2', 1, 20),
  ('BGH', 'bgh-20-2', 'BGH 20-2', 'BGH 20', 1.85, 2.5, 10, 7, 'G2', 'G2', '2', 22),
  ('BGH', 'bgh-20-3', 'BGH 20-3', 'BGH 20', 3, 4, 10, 5, 'G2', 'G2', '3', 25),
  ('BGSH', 'bgsh-2-5', 'BGSH 2-5', 'BGSH', 0.55, 0.75, 10, 5, 'G1', 'G1', '5', 22);

insert into public.ks_horizontal_pump_configurations (family,model_id,phase)
select m.family,m.id,phase.n
from public.ks_horizontal_pump_models m cross join (values (1),(3)) phase(n)
where (m.family='BGH' and (phase.n=3 or m.id not in ('bgh-12-30','bgh-12-5b','bgh-20-3')))
   or (m.family='BGSH' and phase.n=1);


create table public.ks_horizontal_pump_prices (
  company_id text not null default public.keysuite_current_company_id(),
  family text not null,
  model_id text not null,
  phase integer not null,
  currency text not null check (currency in ('MYR','USD','RMB')),
  price numeric(14,2) check (price>0 and price<'Infinity'::numeric),
  rarity text not null default 'many' check (rarity in ('many','common','rare','fixed')),
  primary key (company_id,family,model_id,phase,currency),
  foreign key (family,model_id,phase) references public.ks_horizontal_pump_configurations(family,model_id,phase),
  check (rarity<>'fixed' or (currency='MYR' and price is not null))
);
create index horizontal_pump_prices_configuration_idx
  on public.ks_horizontal_pump_prices(family,model_id,phase);

create table public.ks_horizontal_pump_rates (
  company_id text not null default public.keysuite_current_company_id(),
  family text not null check (family in ('BGH','BGSH')),
  currency text not null check (currency in ('USD','RMB')),
  multiplier numeric(12,6) not null check (multiplier>0 and multiplier<'Infinity'::numeric),
  primary key (company_id,family,currency)
);

create function keystock.horizontal_pump_in_scope(requested_family text) returns boolean
language sql stable security definer set search_path='' as $$
  select requested_family in ('BGH','BGSH') and auth.uid() is not null
    and public.keysuite_has_access() is true and exists (
      select 1 from public.ks_user_selection_scope_v41706 s
      join public.ks_oem_brands b on b.company_id::text=s.company_id::text
      where s.company_id::text=public.keysuite_current_company_id()::text
        and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
        and b.active is distinct from false and lower(trim(b.brand_name))='b.g.reich'
        and (s.selection_scope->'keys') ?| array[b.id::text||'|'||requested_family,b.id::text||'|*']
    )
$$;
revoke all on function keystock.horizontal_pump_in_scope(text) from public,anon,authenticated;
grant execute on function keystock.horizontal_pump_in_scope(text) to authenticated;

do $policy$
declare relation text; write_scope text;
begin
  foreach relation in array array['ks_horizontal_pump_models','ks_horizontal_pump_configurations',
                                   'ks_horizontal_pump_prices','ks_horizontal_pump_rates'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select on public.%I to authenticated',relation);
    if relation in ('ks_horizontal_pump_models','ks_horizontal_pump_configurations') then
      execute format('create policy horizontal_catalogue_read on public.%I for select to authenticated
        using (keystock.horizontal_pump_in_scope(family) and (
          (select public.keysuite_permission_level_textid_v40401(''use_product'')) in (''full'',''view'')
          or (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
          or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
    else
      execute format('grant insert,update on public.%I to authenticated',relation);
      execute format('create policy horizontal_price_read on public.%I for select to authenticated
        using (company_id=(select public.keysuite_current_company_id())::text
          and keystock.horizontal_pump_in_scope(family) and (
            (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
            or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
      write_scope:='company_id=(select public.keysuite_current_company_id())::text
        and keystock.horizontal_pump_in_scope(family)
        and (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full''';
      execute format('create policy horizontal_price_insert on public.%I for insert to authenticated with check (%s)',
        relation,write_scope);
      execute format('create policy horizontal_price_update on public.%I for update to authenticated using (%s) with check (%s)',
        relation,write_scope,write_scope);
    end if;
  end loop;
end $policy$;

create function keystock.horizontal_pump_valid_variant(item_key text, variant text) returns boolean
language sql stable set search_path='' as $$
  select exists (select 1 from public.ks_horizontal_pump_configurations c
    where item_key=c.family||':'||c.model_id and variant=c.family||':'||c.phase||'Ph')
$$;

create function keystock.horizontal_pump_configuration_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare family text:=split_part(new.item_key,':',1);
begin
  if family in ('BGH','BGSH') and (
    not keystock.horizontal_pump_valid_variant(new.item_key,new.variant)
    or exists (select 1 from keystock.groups g where g.company_id=new.company_id and g.kind='linked'
      and (g.series_key=family or g.item_key=new.item_key) and new.selections ? g.id::text)
  ) then raise exception 'Select the exact % phase configuration',family using errcode='23514'; end if;
  return new;
end $$;
create trigger horizontal_pump_configuration_guard before insert or update on keystock.configurations
  for each row execute function keystock.horizontal_pump_configuration_guard();

create function keystock.horizontal_pump_family_visible(family text) returns boolean
language sql stable set search_path='' as $$
  select coalesce(family,'') not in ('BGH','BGSH') or keystock.horizontal_pump_in_scope(family)
$$;

create function keystock.horizontal_pump_position_visible(tenant text, position_id uuid) returns boolean
language sql stable set search_path='' as $$
  select not exists (
    select 1 from keystock.positions p join keystock.configurations cfg
      on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
    where p.company_id=tenant and p.id=position_id
      and not keystock.horizontal_pump_family_visible(split_part(cfg.item_key,':',1))
  )
$$;

create function keystock.horizontal_pump_event_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not keystock.horizontal_pump_family_visible(split_part(new.item_key,':',1))
    or not keystock.horizontal_pump_position_visible(new.company_id,new.source_id)
    or not keystock.horizontal_pump_position_visible(new.company_id,new.destination_id)
  then raise exception 'The pump series is outside your stock authority' using errcode='42501'; end if;
  return new;
end $$;
create trigger horizontal_pump_event_guard before insert or update on keystock.stock_events
  for each row execute function keystock.horizontal_pump_event_guard();

create function keystock.horizontal_pump_check_commercial(item jsonb, source jsonb, tenant text, customer text, requested_family text)
returns void language plpgsql set search_path='' as $$
begin
  if tenant is distinct from public.keysuite_current_company_id()
    or keystock.horizontal_pump_in_scope(requested_family) is not true
    or public.keysuite_can_view_costing_breakdown_v50031() is not true
    or public.keysuite_permission_level_textid_v40401('create_quotations') is distinct from 'full'
    or nullif(customer,'') is null or source->>'customer_id' is distinct from customer
    or (keystock.bsi_cost_has_stock(item) and keystock.bsi_can_stock_cost(tenant) is not true)
    or not exists (
      select 1 from public.ks_horizontal_pump_models m
      join public.ks_horizontal_pump_configurations c on (c.family,c.model_id)=(m.family,m.id)
      join public.ks_oem_brands b on b.company_id=tenant
      where m.family=requested_family
        and m.id=source->>'product_id' and source->>'variant'=m.family||':'||c.phase||'Ph'
        and source->>'stock_variant'=source->>'variant' and source->>'motor_phase'=c.phase||'Ph'
        and source->>'pump_material'='Stainless Steel 304'
        and source->>'v41413_price_group_code'=m.family
        and source->>'model'=m.model||case c.phase when 3 then 'T' else '' end
        and lower(trim(b.brand_name))='b.g.reich' and b.active is distinct from false
        and b.id::text=source->>'v391_brand_id'
        and keysuite_staff.customer_price_access(customer,b.id::text||'|'||m.family)
    ) then raise exception '% model, configuration or customer pricing access is invalid',requested_family using errcode='42501'; end if;
end $$;

revoke all on function keystock.horizontal_pump_valid_variant(text,text),
  keystock.horizontal_pump_configuration_guard(), keystock.horizontal_pump_family_visible(text),
  keystock.horizontal_pump_position_visible(text,uuid), keystock.horizontal_pump_event_guard(),
  keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text) from public,anon,authenticated;

create table keystock.v50225_function_baseline (
  signature text primary key, previous_ddl text not null, installed_ddl text not null
);
alter table keystock.v50225_function_baseline enable row level security;
revoke all on keystock.v50225_function_baseline from public,anon,authenticated;

-- Extend the installed V5.02.24 ledgers and commercial routes, with one-match guards.
do $patch$
declare target record; definition text;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BDX','BFI','BGF'$old$, $new$'BDX','BFI','BGF','BGH','BGSH'$new$),
    ('keysuite_staff.account_price_keys(text,uuid)',
      $old$union all select b.id::text,unnest(array['B','BCP','BDX'$old$,
      $new$union all select b.id::text,unnest(array['BGH','BGSH'])
      from public.ks_oem_brands b where b.company_id=p_company and b.active is distinct from false
        and lower(trim(b.brand_name))='b.g.reich'
      union all select b.id::text,unnest(array['B','BCP','BDX'$new$),
    ('keysuite_staff.customer_price_access(text,text)', $old$right(p_key,4)='|BDX'$old$,
      $new$right(p_key,4) in ('|BDX','|BGH') or right(p_key,5)='|BGSH'$new$),
    ('keystock.allowed_family(text)', $old$and (upper(trim(family))<>'BDX' or keystock.bdx_in_scope())$old$,
      $new$and (upper(trim(family))<>'BDX' or keystock.bdx_in_scope())
        and keystock.horizontal_pump_family_visible(upper(trim(family)))$new$),
    ('keystock.stock_state(text,boolean)', $old$where p.company_id=c and p.quantity>0 and keystock.bdx_stock_position_visible(c,p.id)$old$,
      $new$where p.company_id=c and p.quantity>0 and keystock.bdx_stock_position_visible(c,p.id)
        and keystock.horizontal_pump_position_visible(c,p.id)$new$),
    ('keystock.stock_state(text,boolean)', $old$and not keystock.bdx_stock_position_visible(c,p.id)$old$,
      $new$and (not keystock.bdx_stock_position_visible(c,p.id) or not keystock.horizontal_pump_position_visible(c,p.id))$new$),
    ('keystock.stock_state(text,boolean)', $old$and keystock.bdx_stock_position_visible(c,a.position_id)$old$,
      $new$and keystock.bdx_stock_position_visible(c,a.position_id) and keystock.horizontal_pump_position_visible(c,a.position_id)$new$),
    ('keystock.stock_state(text,boolean)', $old$and (split_part(e.item_key,':',1)<>'BDX' or keystock.bdx_in_scope())$old$,
      $new$and (split_part(e.item_key,':',1)<>'BDX' or keystock.bdx_in_scope())
        and keystock.horizontal_pump_family_visible(split_part(e.item_key,':',1))
        and keystock.horizontal_pump_position_visible(c,e.source_id)
        and keystock.horizontal_pump_position_visible(c,e.destination_id)$new$),
    ('keystock.state_v105(text,jsonb,boolean)', $old$and keystock.bdx_stock_position_visible(c,p.id)$old$,
      $new$and keystock.bdx_stock_position_visible(c,p.id) and keystock.horizontal_pump_position_visible(c,p.id)$new$),
    ('keystock.state_v105(text,jsonb,boolean)', $old$and keystock.bdx_stock_position_visible(c,u.position_id)$old$,
      $new$and keystock.bdx_stock_position_visible(c,u.position_id) and keystock.horizontal_pump_position_visible(c,u.position_id)$new$),
    ('keystock.state_v105(text,jsonb,boolean)', $old$and keystock.bdx_stock_position_visible(c,r.position_id)$old$,
      $new$and keystock.bdx_stock_position_visible(c,r.position_id) and keystock.horizontal_pump_position_visible(c,r.position_id)$new$),
    ('keystock.state_v105(text,jsonb,boolean)', $old$from keystock.missing_components_v105 m where m.company_id=c$old$,
      $new$from keystock.missing_components_v105 m
        join keystock.incomplete_units_v105 unit on (unit.company_id,unit.id)=(m.company_id,m.unit_id)
        where m.company_id=c and keystock.horizontal_pump_position_visible(c,unit.position_id)$new$),
    ('keystock.catalog()', $old$from public.ks_bdx_models m where keystock.bdx_in_scope()$old$,
      $new$from public.ks_bdx_models m where keystock.bdx_in_scope()
      union all
      select m.family||':'||m.id,m.family,m.model,'B.G.Reich',(
        select jsonb_agg(jsonb_build_object('code',c.family||':'||c.phase||'Ph',
          'label',m.model||case c.phase when 3 then 'T' else '' end||' · '||c.phase||' Phase') order by c.phase)
        from public.ks_horizontal_pump_configurations c where (c.family,c.model_id)=(m.family,m.id)
      ) from public.ks_horizontal_pump_models m where keystock.horizontal_pump_in_scope(m.family)$new$),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)',
      $old$if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS','DPV_A','DPV_B','DPHM','DRV','HU2','BDX') then$old$,
      $new$if split_part(k,':',1) in ('BGH','BGSH') then
        if not keystock.horizontal_pump_family_visible(split_part(k,':',1)) then
          raise exception 'The pump series is outside your stock authority' using errcode='42501';
        end if;
        if not keystock.horizontal_pump_valid_variant(k,requested_variant) then
          raise exception 'Select the exact pump phase configuration' using errcode='23514';
        end if;
      end if;
      if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS','DPV_A','DPV_B','DPHM','DRV','HU2','BDX','BGH','BGSH') then$new$),
    ('public.keysuite_quick_stock_v50210(text[])', $old$and (family<>'BDX' or keystock.bdx_in_scope())$old$,
      $new$and (family<>'BDX' or keystock.bdx_in_scope()) and keystock.horizontal_pump_family_visible(family)$new$),
    ('public.keysuite_quick_stock_v50210(text[])',
      $old$)) else '{}'::jsonb end order by m.family,m.model)$old$,
      $new$)) when m.family in ('BGH','BGSH') then jsonb_build_object('catalogue_variants',(
        select jsonb_agg(c.family||':'||c.phase||'Ph' order by c.phase)
        from public.ks_horizontal_pump_configurations c where m.key=c.family||':'||c.model_id
      )) else '{}'::jsonb end order by m.family,m.model)$new$),
    ('keystock.reporting_v50205(text)', $old$and p.quantity>0 and (i.family<>'BDX' or keystock.bdx_in_scope())$old$,
      $new$and p.quantity>0 and (i.family<>'BDX' or keystock.bdx_in_scope()) and keystock.horizontal_pump_family_visible(i.family)$new$),
    ('keystock.reporting_v50205(text)', $old$and u.closed_at is null and (i.family<>'BDX' or keystock.bdx_in_scope())$old$,
      $new$and u.closed_at is null and (i.family<>'BDX' or keystock.bdx_in_scope()) and keystock.horizontal_pump_family_visible(i.family)$new$),
    ('keystock.reporting_v50205(text)', $old$and (family<>'BDX' or keystock.bdx_in_scope())$old$,
      $new$and (family<>'BDX' or keystock.bdx_in_scope()) and keystock.horizontal_pump_family_visible(family)$new$),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)',
      $old$@.product_family == "BDX"$old$,
      $new$@.product_family == "BDX" || @.product_family == "BGH" || @.product_family == "BGSH"$new$),
    ('keystock.dp_check_commercial(jsonb,text,text)', $old$if wanted_family='BDX' then$old$,
      $new$if wanted_family in ('BGH','BGSH') then
        perform keystock.horizontal_pump_check_commercial(item,source,tenant,customer,wanted_family);
      end if;
      if wanted_family='BDX' then$new$)
  ) as changes(signature,anchor,replacement)
  loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    if definition is null or length(definition)-length(replace(definition,target.anchor,''))<>length(target.anchor) then
      raise exception 'Unexpected V5.02.24 function: % for anchor %',target.signature,target.anchor;
    end if;
    execute replace(definition,target.anchor,target.replacement);
    insert into keystock.v50225_function_baseline values
      (target.signature,definition,pg_get_functiondef(to_regprocedure(target.signature)))
    on conflict (signature) do update set installed_ddl=excluded.installed_ddl;
  end loop;
end $patch$;

notify pgrst,'reload schema';
commit;
