do $verify$
begin
  if (select count(*) from public.ks_horizontal_pump_models where family='BGH')<>39
     or (select count(*) from public.ks_horizontal_pump_models where family='BGSH')<>1
     or (select count(*) from public.ks_horizontal_pump_configurations where family='BGH' and phase=1)<>36
     or (select count(*) from public.ks_horizontal_pump_configurations where family='BGH' and phase=3)<>39
     or (select count(*) from public.ks_horizontal_pump_configurations where family='BGSH' and phase=1)<>1
     or exists(select 1 from public.ks_horizontal_pump_configurations where family='BGSH' and phase=3)
     or not exists(select 1 from public.ks_horizontal_pump_models where id='bgh-8-50'
       and (kw,hp,max_pressure,inlet_pressure,inlet,outlet,stages,weight_kg)=(2.2,3,10,5,'G2','G2',5,29))
     or (select count(*) from public.ks_horizontal_pump_configurations where family='BGH' and model_id='bgh-8-50')<>2
  then raise exception 'BGH or BGSH catalogue reconciliation failed'; end if;
  if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname in ('ks_horizontal_pump_models','ks_horizontal_pump_configurations',
        'ks_horizontal_pump_prices','ks_horizontal_pump_rates') and c.relrowsecurity)<>4
     or exists(select 1 from information_schema.role_table_grants where table_schema='public'
       and table_name like 'ks_horizontal_pump_%' and grantee in ('PUBLIC','anon'))
  then raise exception 'Horizontal pump RLS or grants are incorrect'; end if;
  if (select count(*) from keystock.v50225_function_baseline)<>12
     or exists(select 1 from keystock.v50225_function_baseline
       where pg_get_functiondef(to_regprocedure(signature)) is distinct from installed_ddl)
  then raise exception 'Horizontal pump integration differs from its recorded installation'; end if;
end $verify$;

select m.family,m.product_group,count(distinct m.id) as models,
  count(*) filter(where c.phase=1) as single_phase,count(*) filter(where c.phase=3) as three_phase
from public.ks_horizontal_pump_models m join public.ks_horizontal_pump_configurations c
  on (c.family,c.model_id)=(m.family,m.id)
group by m.family,m.product_group order by m.family,min(nullif(split_part(m.product_group,' ',2),'')::int)
  nulls last;
