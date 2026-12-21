begin;

lock table keystock.stock_events,keystock.audit in share row exclusive mode;
do $$
begin
  if exists(select 1 from keystock.stock_events where voided_at is not null or reverses_void_id is not null)
    or exists(select 1 from keystock.audit where action='stock_movement_voided') then
    raise exception 'Stock voids exist. Keep their reconciliation and audit data installed.';
  end if;
end $$;

drop function public.keysuite_void_stock_movement_v50215(uuid,integer,uuid);
drop trigger protect_voided_movement_v50215 on keystock.stock_events;
drop function keystock.protect_voided_movement_v50215();
alter table keystock.stock_events
  drop column voided_at,drop column voided_by,drop column void_reversal_id,drop column reverses_void_id;

notify pgrst,'reload schema';
commit;
