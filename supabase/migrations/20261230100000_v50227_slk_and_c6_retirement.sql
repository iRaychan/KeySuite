begin;
set local lock_timeout = '5s';

do $preflight$
begin
  if (select count(*) from keystock.v50226_function_baseline) <> 13
    or exists (select from keystock.v50226_function_baseline
      where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature)))
    or to_regprocedure('public.keysuite_receipt_status_v50226(uuid)') is null
  then raise exception 'The corrected V5.02.26 function baseline is required'; end if;
  if (select jsonb_object_agg(family,n) from
      (select family,count(*) n from public.ks_horizontal_pump_configurations group by 1) counts)
    is distinct from '{"BGH":75,"BGCH":1,"BSW-G":12,"BWO":13,"DIVERTRON":2,"SLJ":2,"DRAINAGE":6}'::jsonb
  then raise exception 'Unexpected V5.02.26 horizontal pump catalogue'; end if;
  if (select count(*) from public.ks_products_chc where id='CHCP0316' and model='CHC 45-10-2') <> 1
    or not exists (select from keystock.catalog() where key='CHC_G2:CHCP0316' and family='CHC_G2' and model='CHC 45-10-2')
    or (select count(*) from keystock.catalog() where family='CHC_G2' and model ~ '^CHC 45-') <> 25
  then raise exception 'Unexpected CHC C6 model baseline'; end if;
end $preflight$;

-- Keep the source price record and all historical documents and ledger entries.
-- Serialize with receipt and stock changes before checking active balances.
lock table keystock.configurations,keystock.positions,keystock.allocations,
  keystock.reservations,keystock.serial_units,keystock.incomplete_units_v105 in share row exclusive mode;
do $retirement_guard$
begin
  if exists (
    select from keystock.configurations c join keystock.positions p
      on (p.company_id,p.configuration_id)=(c.company_id,c.id)
    where c.item_key='CHC_G2:CHCP0316' and (p.quantity>0 or exists (
      select from keystock.allocations a where (a.company_id,a.position_id)=(p.company_id,p.id) and a.remaining>0
    ))
  ) or exists (
    select from keystock.configurations c join keystock.reservations r
      on (r.company_id,r.configuration_id)=(c.company_id,c.id)
    where c.item_key='CHC_G2:CHCP0316' and r.released_at is null and r.quantity>r.fulfilled
  ) or exists (
    select from keystock.configurations c join keystock.positions p
      on (p.company_id,p.configuration_id)=(c.company_id,c.id)
    join keystock.serial_units s on (s.company_id,s.position_id)=(p.company_id,p.id)
    where c.item_key='CHC_G2:CHCP0316' and s.issued_by_event is null
  ) or exists (
    select from keystock.configurations c join keystock.incomplete_units_v105 u
      on (u.company_id,u.configuration_id)=(c.company_id,c.id)
    where c.item_key='CHC_G2:CHCP0316' and u.closed_at is null
  ) then raise exception 'CHC C6 retirement requires approval for active inventory or reservations'; end if;
end $retirement_guard$;

alter table public.ks_horizontal_pump_models drop constraint pump_family_v50226,
  add constraint pump_family_v50227 check (family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BGSH'));
alter table public.ks_horizontal_pump_configurations drop constraint pump_slot_v50226,
  add constraint pump_slot_v50227 check (
    (family in ('BGH','BWO') and phase in (1,3))
    or (family='BSW-G' and phase in (11,1,3))
    or (family in ('BGSH','BGCH','SLJ','SLK','DIVERTRON','DRAINAGE') and phase=1));
alter table public.ks_horizontal_pump_rates drop constraint pump_rate_family_v50226,
  add constraint pump_rate_family_v50227 check (family in ('BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BGSH'));

insert into public.ks_horizontal_pump_models (family,id,model,product_group,kw,hp,max_pressure,outlet)
select 'SLK','slk-'||size,'SLK '||size,'SLK',kw,hp,7,'G¾ • G1 • G1¼'
from (values
  (2000,0.025,0.0335),(2500,0.032,0.04288),
  (4000,0.047,0.06298000000000001),(4500,0.060,0.0804),
  (5000,0.064,0.08576),(6000,0.084,0.11256000000000001),
  (6500,0.095,0.1273),(7000,0.118,0.15812)
) s(size,kw,hp);
insert into public.ks_horizontal_pump_configurations (family,model_id,phase)
select family,id,1 from public.ks_horizontal_pump_models where family='SLK';

create table keystock.v50227_function_baseline (
  signature text primary key, previous_ddl text not null, installed_ddl text not null
);
alter table keystock.v50227_function_baseline enable row level security;
revoke all on keystock.v50227_function_baseline from public,anon,authenticated;

do $patch$
declare target record; body text; before_ddl text; matches integer;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('keysuite_staff.account_price_keys(text,uuid)', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('keysuite_staff.customer_price_access(text,text)', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('keystock.horizontal_pump_in_scope(text)', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('keystock.horizontal_pump_configuration_guard()', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('keystock.horizontal_pump_family_visible(text)', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 2),
    ('keystock.dp_check_commercial(jsonb,text,text)', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)',
      $a$@.product_family == "DRAINAGE"$a$, $b$@.product_family == "DRAINAGE" || @.product_family == "SLK"$b$, 1),
    ('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)',
      $a$when 'DIVERTRON' then 'SS304 (Technopolymer)'$a$,
      $b$when 'DIVERTRON' then 'SS304 (Technopolymer)' when 'SLK' then 'SS304 (Technopolymer)'$b$, 1),
    ('keystock.catalog()', $a$where c.family<>'GWS'$a$,
      $b$where c.family<>'GWS' and c.key<>'CHC_G2:CHCP0316'$b$, 1),
    ('keystock.receipt_configuration_v102(text,text,jsonb,text)',
      $a$if split_part(k,':',1) in ('BGH'$a$,
      $b$if k='CHC_G2:CHCP0316' then
        raise exception 'CHC C6 model is retired' using errcode='23514';
      end if;
      if split_part(k,':',1) in ('BGH'$b$, 1),
    ('public.keysuite_quick_stock_v50210(text[])', $a$,'DRAINAGE'$a$, $b$,'DRAINAGE','SLK'$b$, 1),
    ('public.keysuite_quick_stock_v50210(text[])',
      $a$where company_id=tenant and (p_families is null or family=any(p_families))$a$,
      $b$where company_id=tenant and key<>'CHC_G2:CHCP0316' and (p_families is null or family=any(p_families))$b$, 1)
  ) as patches(signature,anchor,replacement,expected)
  loop
    body:=pg_get_functiondef(to_regprocedure(target.signature));
    matches:=(length(body)-length(replace(body,target.anchor,'')))/length(target.anchor);
    if matches is distinct from target.expected then
      raise exception 'Unexpected V5.02.26 definition for % (matched %, expected %)',target.signature,matches,target.expected;
    end if;
    before_ddl:=body;
    execute replace(body,target.anchor,target.replacement);
    insert into keystock.v50227_function_baseline values (
      target.signature,before_ddl,pg_get_functiondef(to_regprocedure(target.signature))
    ) on conflict (signature) do update set installed_ddl=excluded.installed_ddl;
  end loop;
end $patch$;

do $verify$
begin
  if (select count(*) from keystock.v50227_function_baseline) <> 12
    or exists (select from keystock.v50227_function_baseline
      where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature)))
    or (select count(*) from public.ks_horizontal_pump_configurations where family='SLK' and phase=1) <> 8
    or (select count(*) from keystock.catalog() where family='CHC_G2' and model ~ '^CHC 45-') <> 24
    or not exists (select from keystock.catalog() where key='CHC_G1:G1:CHC 45-10-2')
  then raise exception 'V5.02.27 function or catalogue verification failed'; end if;
end $verify$;
notify pgrst,'reload schema';
commit;
