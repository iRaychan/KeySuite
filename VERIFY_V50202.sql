-- Read-only verification. Execute the SELECT statements individually if the client only returns the last result.
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid='public.ks_selector_display_settings'::regclass
  and conname='ks_selector_display_settings_family_ck';

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname='public' and tablename='ks_selector_display_settings'
order by policyname;

select
  position('selected_parts' in pg_get_functiondef('keystock.cannibalise_v105(text,uuid,jsonb,date)'::regprocedure))>0 as multiple_components,
  position('reservation_after' in pg_get_functiondef('keystock.api(text,jsonb)'::regprocedure))>0 as reservation_edit;
