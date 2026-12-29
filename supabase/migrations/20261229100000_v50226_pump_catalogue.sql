begin;
set local lock_timeout='5s';

-- A ledger or configuration means physical identity must be reviewed first.
lock table keystock.configurations,keystock.stock_events,keystock.items in share row exclusive mode;
do $guard$
begin
  if exists (select from keystock.configurations where split_part(item_key,':',1)='BGSH')
    or exists (select from keystock.stock_events where split_part(item_key,':',1)='BGSH')
    or exists (select from keystock.items where family='BGSH' or split_part(key,':',1)='BGSH')
  then raise exception 'Existing BGSH stock metadata requires physical compatibility review'; end if;
  if (select count(*) from public.ks_horizontal_pump_models where family='BGSH'
      and id='bgsh-2-5' and model='BGSH 2-5')<>1
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BGSH'
      and model_id='bgsh-2-5' and phase=1)<>1
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BGH')<>75
    or exists (select from public.ks_horizontal_pump_models where family not in ('BGH','BGSH'))
  then raise exception 'Expected the installed V5.02.25 catalogue'; end if;
end $guard$;

alter table public.ks_horizontal_pump_models
  drop constraint ks_horizontal_pump_models_family_check,
  drop constraint ks_horizontal_pump_models_check1,
  alter column inlet drop not null,
  alter column inlet_pressure drop not null,
  alter column stages drop not null,
  alter column weight_kg drop not null,
  add constraint pump_family_v50226 check (family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','BGSH')),
  add constraint pump_model_id_v50226 check (
    (family='BGCH' and id='bgsh-2-5' and model='BGCH 2-5') or
    (family<>'BGCH' and id=lower(replace(model,' ','-')) and
       (starts_with(upper(model),family||' ') or (family='BSW-G' and starts_with(model,'BSW ')))));

alter table public.ks_horizontal_pump_configurations
  drop constraint ks_horizontal_pump_configurations_check,
  drop constraint ks_horizontal_pump_configurations_phase_check,
  drop constraint ks_horizontal_pump_configurations_family_model_id_fkey,
  add foreign key (family,model_id) references public.ks_horizontal_pump_models(family,id) on update cascade,
  add constraint pump_slot_v50226 check (
    (family in ('BGH','BWO') and phase in (1,3)) or
    (family='BSW-G' and phase in (11,1,3)) or
    (family in ('BGSH','BGCH','SLJ','DIVERTRON','DRAINAGE') and phase=1));

alter table public.ks_horizontal_pump_prices
  drop constraint ks_horizontal_pump_prices_family_model_id_phase_fkey,
  add foreign key (family,model_id,phase)
    references public.ks_horizontal_pump_configurations(family,model_id,phase) on update cascade;

alter table public.ks_horizontal_pump_rates
  drop constraint ks_horizontal_pump_rates_family_check,
  add constraint pump_rate_family_v50226 check (family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','BGSH'));

-- Keep the immutable model ID and cascade the family to pricing and configuration.
update public.ks_horizontal_pump_models set family='BGCH',model='BGCH 2-5',product_group='BGCH'
where family='BGSH' and id='bgsh-2-5';
update public.ks_horizontal_pump_rates set family='BGCH' where family='BGSH';
update keystock.model_stock_codes set item_key='BGCH:bgsh-2-5' where item_key='BGSH:bgsh-2-5';
alter table public.ks_horizontal_pump_models add constraint pump_no_legacy_family_v50226 check (family<>'BGSH');
alter table public.ks_horizontal_pump_rates add constraint pump_no_legacy_rate_v50226 check (family<>'BGSH');

insert into public.ks_horizontal_pump_models(family,id,model,product_group,kw,hp,max_pressure,inlet,outlet)
values
  ('BSW-G','bsw-40g07','BSW 40G07','BSW-G',0.55,0.75,2,null,'G1½'),
  ('BSW-G','bsw-40g10','BSW 40G10','BSW-G',0.75,1,2,null,'G1½'),
  ('BSW-G','bsw-40g15','BSW 40G15','BSW-G',1.1,1.5,2,null,'G1½'),
  ('BSW-G','bsw-50g15','BSW 50G15','BSW-G',1.1,1.5,2,null,'G2'),
  ('BWO','bwo-50','BWO 50','BWO',0.37,0.5,10,'G1¼','G1'),
  ('BWO','bwo-75','BWO 75','BWO',0.55,0.75,10,'G1½','G1½'),
  ('BWO','bwo-100','BWO 100','BWO',0.75,1,10,'G1½','G1½'),
  ('BWO','bwo-150','BWO 150','BWO',1.1,1.5,10,'G2','G2'),
  ('BWO','bwo-200','BWO 200','BWO',1.5,2,10,'G2','G2'),
  ('BWO','bwo-300','BWO 300','BWO',2.2,3,10,'G2½','G2'),
  ('BWO','bwo-400','BWO 400','BWO',3,4,10,'G2½','G2'),
  ('DIVERTRON','divertron-3ma','Divertron 3Ma','DIVERTRON',0.55,0.75,5,null,'G1'),
  ('DIVERTRON','divertron-4ma','Divertron 4Ma','DIVERTRON',0.75,1,5,null,'G1'),
  ('SLJ','slj-400','SLJ 400','SLJ',0.4,0.55,2,'G1½','G2'),
  ('SLJ','slj-400v','SLJ 400V','SLJ',0.4,0.55,2,'G1½','G2'),
  ('DRAINAGE','drainage-34ma','Drainage 34Ma','DRAINAGE',0.25,0.34,2,null,'G1¼'),
  ('DRAINAGE','drainage-50ma','Drainage 50Ma','DRAINAGE',0.37,0.5,2,null,'G1½'),
  ('DRAINAGE','drainage-75ma','Drainage 75Ma','DRAINAGE',0.55,0.75,2,null,'G1½'),
  ('DRAINAGE','drainage-100ma','Drainage 100Ma','DRAINAGE',0.75,1,2,null,'G1½'),
  ('DRAINAGE','drainage-150ma','Drainage 150Ma','DRAINAGE',1.1,1.5,2,null,'G1½'),
  ('DRAINAGE','drainage-200ma','Drainage 200Ma','DRAINAGE',1.5,2,2,null,'G1½');

-- In the legacy schema the phase column is the configuration slot key. Slot 11
-- identifies 1Ph Auto; its physical phase is 1 and its exact stock variant is MA.
insert into public.ks_horizontal_pump_configurations(family,model_id,phase)
select family,id,slot
from public.ks_horizontal_pump_models m
cross join lateral unnest(case m.family
  when 'BSW-G' then array[11,1,3]
  when 'BWO' then case m.id when 'bwo-400' then array[3] else array[1,3] end
  else array[1] end) as s(slot)
where m.family in ('BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE');

create function keystock.pump_slot_code_v50226(family text, slot integer)
returns text language sql immutable strict set search_path='' as $$
  select family||':'||case when family='BSW-G' then case slot when 11 then 'MA' when 1 then 'M' when 3 then 'T' end
    else slot||'Ph' end
$$;
create function keystock.pump_model_name_v50226(family text, model text, slot integer)
returns text language sql immutable strict set search_path='' as $$
  select model||case when family='BSW-G' then case slot when 11 then 'MA' when 1 then 'M' when 3 then 'T' end
    else case slot when 3 then 'T' else '' end end
$$;
revoke all on function keystock.pump_slot_code_v50226(text,integer),
  keystock.pump_model_name_v50226(text,text,integer) from public,anon,authenticated;

create table keystock.v50226_function_baseline (
  signature text primary key, previous_ddl text not null, installed_ddl text not null
);
alter table keystock.v50226_function_baseline enable row level security;
revoke all on keystock.v50226_function_baseline from public,anon,authenticated;

do $patch$
declare target record; definition text;
begin
  if exists(select from keystock.v50225_function_baseline
    where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature))) then
    raise exception 'Installed V5.02.25 function definitions have drifted';
  end if;
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BGH','BGSH'$old$, $new$'BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE'$new$),
    ('keysuite_staff.account_price_keys(text,uuid)', $old$'BGH','BGSH'$old$, $new$'BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE'$new$),
    ('keysuite_staff.customer_price_access(text,text)', $old$right(p_key,4) in ('|BDX','|BGH') or right(p_key,5)='|BGSH'$old$, $new$right(p_key,4)='|BDX' or split_part(p_key,'|',2) in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE')$new$),
    ('keystock.catalog()', $old$'code',c.family||':'||c.phase||'Ph',
          'label',m.model||case c.phase when 3 then 'T' else '' end||' · '||c.phase||' Phase') order by c.phase$old$, $new$'code',keystock.pump_slot_code_v50226(c.family,c.phase),
          'label',keystock.pump_model_name_v50226(m.family,m.model,c.phase)||' · '||
            case c.phase when 11 then '1 Phase Auto' when 1 then
              case m.family when 'BSW-G' then '1 Phase Non Auto' else '1 Phase' end
            else case m.family when 'BSW-G' then '3 Phase Non Auto' else '3 Phase' end end)
          order by case c.phase when 11 then 0 else c.phase end$new$),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)', $old$in ('BGH','BGSH') then$old$, $new$in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','BGSH') then$new$),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)', $old$'BDX','BGH','BGSH') then$old$, $new$'BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE') then$new$),
    ('public.keysuite_quick_stock_v50210(text[])', $old$m.family in ('BGH','BGSH')$old$, $new$m.family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE')$new$),
    ('public.keysuite_quick_stock_v50210(text[])', $old$jsonb_agg(c.family||':'||c.phase||'Ph' order by c.phase)$old$, $new$jsonb_agg(keystock.pump_slot_code_v50226(c.family,c.phase) order by case c.phase when 11 then 0 else c.phase end)$new$),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)', $old$@.product_family == "BGSH"$old$, $new$@.product_family == "BGSH" || @.product_family == "BGCH" || @.product_family == "BSW-G" || @.product_family == "BWO" || @.product_family == "DIVERTRON" || @.product_family == "SLJ" || @.product_family == "DRAINAGE"$new$),
    ('keystock.dp_check_commercial(jsonb,text,text)', $old$in ('BGH','BGSH') then$old$, $new$in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','BGSH') then$new$),
    ('keystock.horizontal_pump_in_scope(text)', $old$'BGH','BGSH'$old$, $new$'BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE'$new$),
    ('keystock.horizontal_pump_configuration_guard()', $old$'BGH','BGSH'$old$, $new$'BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','BGSH'$new$),
    ('keystock.horizontal_pump_family_visible(text)', $old$'BGH','BGSH'$old$, $new$'BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','DRAINAGE','BGSH'$new$),
    ('keystock.horizontal_pump_valid_variant(text,text)', $old$c.family||':'||c.phase||'Ph'$old$, $new$keystock.pump_slot_code_v50226(c.family,c.phase)$new$)
  ) as changes(signature,anchor,replacement)
  loop
    definition:=pg_get_functiondef(to_regprocedure(target.signature));
    if definition is null or length(definition)-length(replace(definition,target.anchor,''))<>length(target.anchor) then
      raise exception 'Unexpected V5.02.25 function for %',target.signature;
    end if;
    execute replace(definition,target.anchor,target.replacement);
    insert into keystock.v50226_function_baseline values
      (target.signature,definition,pg_get_functiondef(to_regprocedure(target.signature)))
    on conflict (signature) do update set installed_ddl=excluded.installed_ddl;
  end loop;
end $patch$;

create function keystock.bgch_assignment_keys_v50226(keys jsonb) returns jsonb
language sql immutable strict set search_path='' as $$
  select coalesce(jsonb_agg(new_key order by first_position),'[]'::jsonb)
  from (
    select case when right(key,5)='|BGSH' then left(key,-5)||'|BGCH' else key end as new_key,
        min(position) as first_position
    from jsonb_array_elements_text(keys) with ordinality as k(key,position)
    group by 1
  ) deduped
$$;
revoke all on function keystock.bgch_assignment_keys_v50226(jsonb) from public,anon,authenticated;

update public.ks_user_selection_scope_v41706
set selection_scope=jsonb_set(selection_scope,'{keys}',keystock.bgch_assignment_keys_v50226(selection_scope->'keys'))
where jsonb_typeof(selection_scope->'keys')='array'
  and exists(select from jsonb_array_elements_text(selection_scope->'keys') k where right(k,5)='|BGSH');

update public.ks_customer_brand_price_preference_v41710
set selection=jsonb_set(selection,'{price_keys}',keystock.bgch_assignment_keys_v50226(selection->'price_keys'))
where jsonb_typeof(selection->'price_keys')='array'
  and exists(select from jsonb_array_elements_text(selection->'price_keys') k where right(k,5)='|BGSH');

update public.ks_pricing_categories
set product_rules=jsonb_set(product_rules,'{BGCH}',product_rules->'BGSH')
where product_rules ? 'BGSH' and not product_rules ? 'BGCH';

insert into keystock.v50226_function_baseline values
  ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)',
   pg_get_functiondef('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)'::regprocedure),'');
create or replace function keystock.horizontal_pump_check_commercial(item jsonb, source jsonb, tenant text, customer text, requested_family text)
returns void language plpgsql set search_path='' as $$
declare active_family text:=case requested_family when 'BGSH' then 'BGCH' else requested_family end;
begin
  if tenant is distinct from public.keysuite_current_company_id()
    or keystock.horizontal_pump_in_scope(active_family) is not true
    or public.keysuite_can_view_costing_breakdown_v50031() is not true
    or public.keysuite_permission_level_textid_v40401('create_quotations') is distinct from 'full'
    or nullif(customer,'') is null or source->>'customer_id' is distinct from customer
    or (keystock.bsi_cost_has_stock(item) and keystock.bsi_can_stock_cost(tenant) is not true)
    or not exists (
      select 1 from public.ks_horizontal_pump_models m
      join public.ks_horizontal_pump_configurations c on (c.family,c.model_id)=(m.family,m.id)
      join public.ks_oem_brands b on b.company_id=tenant
      where m.family=active_family and m.id=source->>'product_id'
        and source->>'variant'=keystock.pump_slot_code_v50226(requested_family,c.phase)
        and source->>'stock_variant'=source->>'variant'
        and source->>'motor_phase'=case c.phase when 3 then '3Ph' else '1Ph' end
        and source->>'pump_material'=case requested_family
          when 'BGCH' then 'SS (CI Connection)' when 'BSW-G' then 'CI / CI / CS'
          when 'DIVERTRON' then 'SS304 (Technopolymer)' when 'SLJ' then 'SS (Technopolymer)'
          else 'Stainless Steel 304' end
        and source->>'v41413_price_group_code'=requested_family
        and source->>'model'=case requested_family when 'BGSH' then 'BGSH 2-5'
          else keystock.pump_model_name_v50226(m.family,m.model,c.phase) end
        and lower(trim(b.brand_name))='b.g.reich' and b.active is distinct from false
        and b.id::text=source->>'v391_brand_id'
        and keysuite_staff.customer_price_access(customer,b.id::text||'|'||active_family)
    ) then raise exception '% model, configuration or customer pricing access is invalid',requested_family using errcode='42501'; end if;
end $$;
update keystock.v50226_function_baseline
set installed_ddl=pg_get_functiondef(to_regprocedure(signature))
where signature='keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)';

notify pgrst,'reload schema';
commit;
