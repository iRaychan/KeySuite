begin;
set local lock_timeout = '5s';

-- BDX!B4:G23 and Pricelist!C4:G23, workbook 261227 V1.0.
create table public.ks_bdx_models (
  id text primary key,
  model text not null unique,
  product_group text not null check (product_group in
    ('BDX 70','BDX 90','BDX 120','BDX 200','2BDX 70','2BDX 120','2BDX 200')),
  kw numeric not null check (kw>0),
  hp numeric not null check (hp>0),
  inlet text not null,
  outlet text not null
);

insert into public.ks_bdx_models(id,model,product_group,kw,hp,inlet,outlet) values
 ('bdx-70-05','BDX 70-05','BDX 70',.37,.5,'G1¼','G1'),
 ('bdx-70-07','BDX 70-07','BDX 70',.55,.75,'G1¼','G1'),
 ('bdx-90-10','BDX 90-10','BDX 90',.75,1,'G1¼','G1'),
 ('bdx-120-07','BDX 120-07','BDX 120',.55,.75,'G1¼','G1'),
 ('bdx-120-12','BDX 120-12','BDX 120',.9,1.25,'G1¼','G1'),
 ('bdx-120-20','BDX 120-20','BDX 120',1.5,2,'G1¼','G1'),
 ('bdx-200-12','BDX 200-12','BDX 200',.9,1.25,'G1½','G1'),
 ('bdx-200-20','BDX 200-20','BDX 200',1.5,2,'G1½','G1'),
 ('bdx-200-25','BDX 200-25','BDX 200',1.85,2.5,'G1½','G1'),
 ('2bdx-70-10','2BDX 70-10','2BDX 70',.75,1,'G1¼','G1'),
 ('2bdx-70-12','2BDX 70-12','2BDX 70',.9,1.25,'G1¼','G1'),
 ('2bdx-70-15','2BDX 70-15','2BDX 70',1.1,1.5,'G1¼','G1'),
 ('2bdx-70-20','2BDX 70-20','2BDX 70',1.5,2,'G1¼','G1'),
 ('2bdx-120-15','2BDX 120-15','2BDX 120',1.1,1.5,'G1¼','G1'),
 ('2bdx-120-20','2BDX 120-20','2BDX 120',1.5,2,'G1¼','G1'),
 ('2bdx-120-30','2BDX 120-30','2BDX 120',2.2,3,'G1¼','G1'),
 ('2bdx-120-40','2BDX 120-40','2BDX 120',3,4,'G1¼','G1'),
 ('2bdx-200-30','2BDX 200-30','2BDX 200',2.2,3,'G1½','G1'),
 ('2bdx-200-40','2BDX 200-40','2BDX 200',3,4,'G1½','G1'),
 ('2bdx-200-50','2BDX 200-50','2BDX 200',3.7,5,'G1½','G1');

create table public.ks_bdx_configurations (
  model_id text not null references public.ks_bdx_models(id),
  phase integer not null check (phase in (1,3)),
  primary key(model_id,phase)
);
insert into public.ks_bdx_configurations(model_id,phase)
select id,3 from public.ks_bdx_models
union all
select id,1 from public.ks_bdx_models where id not in ('2bdx-120-40','2bdx-200-40','2bdx-200-50');

create table public.ks_bdx_prices (
  company_id text not null default public.keysuite_current_company_id(),
  model_id text not null,
  phase integer not null,
  currency text not null check (currency in ('MYR','USD','RMB')),
  price numeric(14,2) check (price>0 and price<'Infinity'::numeric),
  rarity text not null default 'many' check (rarity in ('many','common','rare','fixed')),
  primary key(company_id,model_id,phase,currency),
  foreign key(model_id,phase) references public.ks_bdx_configurations(model_id,phase),
  check (rarity<>'fixed' or (currency='MYR' and price is not null))
);
create table public.ks_bdx_rates (
  company_id text not null default public.keysuite_current_company_id(),
  currency text not null check (currency in ('USD','RMB')),
  multiplier numeric(12,6) not null check (multiplier>0 and multiplier<'Infinity'::numeric),
  primary key(company_id,currency)
);

create function keystock.bdx_in_scope() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.keysuite_has_access() is true and exists (
    select 1 from public.ks_user_selection_scope_v41706 s
    join public.ks_oem_brands b on b.company_id::text=s.company_id::text
    where s.company_id::text=public.keysuite_current_company_id()::text
      and s.email=lower(trim(coalesce(auth.jwt()->>'email','')))
      and coalesce(b.active,true) and lower(trim(b.brand_name))='b.g.reich'
      and (s.selection_scope->'keys') ?| array[b.id::text||'|BDX',b.id::text||'|*']
  )
$$;
revoke all on function keystock.bdx_in_scope() from public,anon,authenticated;
grant execute on function keystock.bdx_in_scope() to authenticated;

do $policy$
declare relation text;
begin
  foreach relation in array array['ks_bdx_models','ks_bdx_configurations','ks_bdx_prices','ks_bdx_rates'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant select on public.%I to authenticated',relation);
    if relation in ('ks_bdx_models','ks_bdx_configurations') then
      execute format('create policy bdx_catalogue_read on public.%I for select to authenticated
        using ((select keystock.bdx_in_scope()) and (
          (select public.keysuite_permission_level_textid_v40401(''use_product'')) in (''full'',''view'')
          or (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
          or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
    else
      execute format('grant insert,update on public.%I to authenticated',relation);
      execute format('create policy bdx_price_read on public.%I for select to authenticated
        using (company_id=(select public.keysuite_current_company_id())::text
          and (select keystock.bdx_in_scope()) and (
            (select public.keysuite_permission_level_textid_v40401(''manage_price_list'')) in (''full'',''view'')
            or (select public.keysuite_can_view_costing_breakdown_v50031())))',relation);
      execute format('create policy bdx_price_write on public.%I for all to authenticated
        using (company_id=(select public.keysuite_current_company_id())::text
          and (select keystock.bdx_in_scope()) and
          (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')
        with check (company_id=(select public.keysuite_current_company_id())::text
          and (select keystock.bdx_in_scope()) and
          (select public.keysuite_permission_level_textid_v40401(''manage_price_list''))=''full'')',relation);
    end if;
  end loop;
end $policy$;

create function keystock.bdx_valid_configuration(model_id text, variant text) returns boolean
language sql stable set search_path='' as $$
  select exists (select 1 from public.ks_bdx_configurations c
    where c.model_id=$1 and variant='BDX:'||c.phase||'Ph')
$$;
revoke all on function keystock.bdx_valid_configuration(text,text) from public,anon,authenticated;

create function keystock.bdx_configuration_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if split_part(new.item_key,':',1)='BDX' and (
    keystock.bdx_valid_configuration(split_part(new.item_key,':',2),new.variant) is not true
    or new.item_key<>'BDX:'||split_part(new.item_key,':',2)
    or exists (select 1 from keystock.groups g where g.company_id=new.company_id and g.kind='linked'
      and (g.series_key='BDX' or g.item_key=new.item_key) and new.selections ? g.id::text)
  ) then raise exception 'Select the exact BDX phase configuration' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function keystock.bdx_configuration_guard() from public,anon,authenticated;
create trigger bdx_configuration_guard before insert or update on keystock.configurations
  for each row execute function keystock.bdx_configuration_guard();

create function keystock.bdx_stock_position_visible(tenant text, position_id uuid) returns boolean
language sql stable set search_path='' as $$
  select keystock.bdx_in_scope() or not exists (
    select 1 from keystock.positions p join keystock.configurations cfg
      on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
    where p.company_id=tenant and p.id=position_id and split_part(cfg.item_key,':',1)='BDX'
  )
$$;
revoke all on function keystock.bdx_stock_position_visible(text,uuid) from public,anon,authenticated;

create function keystock.bdx_stock_event_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if keystock.bdx_in_scope() is not true and (
    split_part(new.item_key,':',1)='BDX'
    or not keystock.bdx_stock_position_visible(new.company_id,new.source_id)
    or not keystock.bdx_stock_position_visible(new.company_id,new.destination_id)
  ) then raise exception 'BDX is outside your stock authority' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function keystock.bdx_stock_event_guard() from public,anon,authenticated;
create trigger bdx_stock_event_guard before insert or update on keystock.stock_events
  for each row execute function keystock.bdx_stock_event_guard();

-- Record original V5.02.23 functions and refuse drift during apply or rollback.
create table keystock.v50224_function_baseline (
  signature text primary key, previous_ddl text not null, installed_ddl text not null
);
alter table keystock.v50224_function_baseline enable row level security;
revoke all on keystock.v50224_function_baseline from public,anon,authenticated;

do $patch$
declare target record; definition text;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BCP','BFI','BGF'$old$, $new$'BCP','BDX','BFI','BGF'$new$),
    ('keysuite_staff.account_price_keys(text,uuid)', $old$'BCP','BFI','BGF'$old$, $new$'BCP','BDX','BFI','BGF'$new$),
    ('keysuite_staff.customer_price_access(text,text)', $old$right(p_key,6)='|BFI-A'$old$, $new$right(p_key,6)='|BFI-A' or right(p_key,4)='|BDX'$new$),
    ('keystock.allowed_family(text)', $old$and (upper(trim(family))<>'BFI-A' or keystock.bfia_in_scope())$old$,
      $new$and (upper(trim(family))<>'BFI-A' or keystock.bfia_in_scope())
        and (upper(trim(family))<>'BDX' or keystock.bdx_in_scope())$new$),
    ('keystock.stock_state(text,boolean)', $old$where p.company_id=c and p.quantity>0$old$,
      $new$where p.company_id=c and p.quantity>0 and keystock.bdx_stock_position_visible(c,p.id)$new$),
    ('keystock.stock_state(text,boolean)', $old$from keystock.lots l where l.company_id=c$old$,
      $new$from keystock.lots l where l.company_id=c and not exists (
        select 1 from keystock.positions p where p.company_id=c and p.lot_id=l.id
          and not keystock.bdx_stock_position_visible(c,p.id)
      )$new$),
    ('keystock.stock_state(text,boolean)', $old$and a.reservation_id=r.id and a.remaining>0$old$,
      $new$and a.reservation_id=r.id and a.remaining>0 and keystock.bdx_stock_position_visible(c,a.position_id)$new$),
    ('keystock.stock_state(text,boolean)', $old$from keystock.stock_events e where e.company_id=c$old$,
      $new$from keystock.stock_events e where e.company_id=c
        and (split_part(e.item_key,':',1)<>'BDX' or keystock.bdx_in_scope())$new$),
    ('keystock.state_v105(text,jsonb,boolean)', $old$where p.company_id=c and (visible.entry$old$,
      $new$where p.company_id=c and keystock.bdx_stock_position_visible(c,p.id) and (visible.entry$new$),
    ('keystock.state_v105(text,jsonb,boolean)', $old$where u.company_id=c)$old$,
      $new$where u.company_id=c and keystock.bdx_stock_position_visible(c,u.position_id))$new$),
    ('keystock.state_v105(text,jsonb,boolean)', $old$where a.company_id=c)$old$,
      $new$where a.company_id=c and keystock.bdx_stock_position_visible(c,r.position_id))$new$),
    ('keystock.catalog()', $old$from public.ks_bfia_models m where keystock.bfia_in_scope()$old$,
      $new$from public.ks_bfia_models m where keystock.bfia_in_scope()
      union all
      select 'BDX:'||m.id,'BDX',m.model,'B.G.Reich',(
        select jsonb_agg(jsonb_build_object('code','BDX:'||c.phase||'Ph',
          'label',m.model||case c.phase when 1 then 'M' else 'T' end||' · '||c.phase||' Phase') order by c.phase)
        from public.ks_bdx_configurations c where c.model_id=m.id
      ) from public.ks_bdx_models m where keystock.bdx_in_scope()$new$),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)',
      $old$if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS','DPV_A','DPV_B','DPHM','DRV','HU2') then$old$,
      $new$if split_part(k,':',1)='BDX' then
        if keystock.bdx_in_scope() is not true then
          raise exception 'BDX is outside your stock authority' using errcode='42501';
        end if;
        if keystock.bdx_valid_configuration(split_part(k,':',2),requested_variant) is not true then
          raise exception 'Select the exact BDX phase configuration' using errcode='23514';
        end if;
      end if;
      if split_part(k,':',1) not in ('BHI','BRH','BFI-A','GWS','DPV_A','DPV_B','DPHM','DRV','HU2','BDX') then$new$),
    ('public.keysuite_quick_stock_v50210(text[])',
      $old$and (family<>'BFI-A' or keystock.bfia_in_scope())$old$,
      $new$and (family<>'BFI-A' or keystock.bfia_in_scope()) and (family<>'BDX' or keystock.bdx_in_scope())$new$),
    ('public.keysuite_quick_stock_v50210(text[])',
      $old$'configurations',coalesce(q.rows,'[]'::jsonb)) order by m.family,m.model)$old$,
      $new$'configurations',coalesce(q.rows,'[]'::jsonb)) ||
      case when m.family='BDX' then jsonb_build_object('bdx_variants',(
        select jsonb_agg('BDX:'||c.phase||'Ph' order by c.phase)
        from public.ks_bdx_configurations c where m.key='BDX:'||c.model_id
      )) else '{}'::jsonb end order by m.family,m.model)$new$),
    ('keystock.reporting_v50205(text)', $old$and p.quantity>0$old$,
      $new$and p.quantity>0 and (i.family<>'BDX' or keystock.bdx_in_scope())$new$),
    ('keystock.reporting_v50205(text)', $old$and u.closed_at is null$old$,
      $new$and u.closed_at is null and (i.family<>'BDX' or keystock.bdx_in_scope())$new$),
    ('keystock.reporting_v50205(text)', $old$select family from keystock.items where company_id=tenant$old$,
      $new$select family from keystock.items where company_id=tenant and (family<>'BDX' or keystock.bdx_in_scope())$new$),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)',
      $old$@.product_family == "BSI"$old$, $new$@.product_family == "BSI" || @.product_family == "BDX"$new$),
    ('keystock.dp_check_commercial(jsonb,text,text)', $old$if wanted_family in ('DPV_A','DPV_B','DPHM','DRV','HU2') then$old$,
      $new$if wanted_family='BDX' then
        if tenant is distinct from public.keysuite_current_company_id()
          or keystock.bdx_in_scope() is not true
          or public.keysuite_can_view_costing_breakdown_v50031() is not true
          or public.keysuite_permission_level_textid_v40401('create_quotations') is distinct from 'full'
          or nullif(customer,'') is null or source->>'customer_id' is distinct from customer
          or (keystock.bsi_cost_has_stock(item) and keystock.bsi_can_stock_cost(tenant) is not true)
          or not exists (
            select 1 from public.ks_bdx_models m join public.ks_bdx_configurations c on c.model_id=m.id
            join public.ks_oem_brands b on b.company_id=tenant
            where m.id=source->>'product_id' and source->>'variant'='BDX:'||c.phase||'Ph'
              and source->>'stock_variant'=source->>'variant' and source->>'motor_phase'=c.phase||'Ph'
              and source->>'pump_material'='Stainless Steel 304'
              and source->>'model'=m.model||case c.phase when 1 then 'M' else 'T' end
              and lower(trim(b.brand_name))='b.g.reich' and b.active is distinct from false
              and b.id::text=source->>'v391_brand_id'
              and keysuite_staff.customer_price_access(customer,b.id::text||'|BDX')
          ) then raise exception 'BDX model, configuration or customer pricing access is invalid' using errcode='42501'; end if;
      end if;
      if wanted_family in ('DPV_A','DPV_B','DPHM','DRV','HU2') then$new$)
  ) as changes(signature,anchor,replacement)
  loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    if definition is null or length(definition)-length(replace(definition,target.anchor,''))<>length(target.anchor) then
      raise exception 'Unexpected V5.02.23 function: %',target.signature;
    end if;
    execute replace(definition,target.anchor,target.replacement);
    insert into keystock.v50224_function_baseline values
      (target.signature,definition,pg_get_functiondef(to_regprocedure(target.signature)))
    on conflict (signature) do update set installed_ddl=excluded.installed_ddl;
  end loop;
end $patch$;

notify pgrst,'reload schema';
commit;
