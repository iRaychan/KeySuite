begin read only;
do $verify$
begin
  if (select jsonb_object_agg(family,n) from
    (select family,count(*) n from public.ks_horizontal_pump_configurations group by family) totals)
    is distinct from '{"BGH":75,"BGCH":1,"BSW-G":12,"BWO":13,"DIVERTRON":2,"SLJ":2,"DRAINAGE":6}'::jsonb
  then raise exception 'Catalogue counts do not match the V5.02.26 reconciliation'; end if;
  if not keystock.horizontal_pump_valid_variant('BGCH:bgsh-2-5','BGCH:1Ph')
    or keystock.horizontal_pump_valid_variant('BGCH:bgsh-2-5','BGCH:3Ph')
    or keystock.horizontal_pump_valid_variant('BWO:bwo-400','BWO:1Ph')
    or not keystock.horizontal_pump_valid_variant('BSW-G:bsw-40g15','BSW-G:MA')
    or not keystock.horizontal_pump_valid_variant('BSW-G:bsw-40g15','BSW-G:M')
    or not keystock.horizontal_pump_valid_variant('BSW-G:bsw-40g15','BSW-G:T')
  then raise exception 'Catalogue configuration identity mismatch'; end if;
  if exists(select from keystock.v50226_function_baseline
      where installed_ddl is distinct from pg_get_functiondef(to_regprocedure(signature)))
    or has_function_privilege('anon','public.keysuite_receipt_status_v50226(uuid)','execute')
  then raise exception 'Migration function verification failed'; end if;
end $verify$;

select family,count(*) as configurations,
  count(*) filter (where phase in (1,11)) as single_phase,
  count(*) filter (where phase=3) as three_phase
from public.ks_horizontal_pump_configurations group by family order by family;
commit;
