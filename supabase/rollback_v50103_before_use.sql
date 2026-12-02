-- Use only before a linked Staff profile is retired. See DATABASE_V50103.md.
begin;
lock table keysuite_staff.profiles in access exclusive mode;
lock table public.ks_customers in access exclusive mode;
do $rollback$
begin
  if exists (
    select 1 from public.ks_customers where staff_pricing_mode='fixed' and staff_pricing_profile_id is null
  ) then
    raise exception 'Detached Fixed pricing exists. Keep the current database schema and use a frontend rollback or an approved data recovery plan.';
  end if;
end
$rollback$;

drop function if exists public.keysuite_retire_staff_profile_v50103(uuid,bigint,text);
drop function if exists keysuite_staff.retire_profile(uuid,bigint,text);
drop trigger if exists guard_profile_retirement on keysuite_staff.profiles;
drop function if exists keysuite_staff.guard_profile_retirement();
drop table if exists keysuite_staff.profile_retirement_writes;
drop trigger if exists guard_registered_customer_insert on public.ks_customers;
drop function if exists keysuite_staff.guard_registered_customer_insert();
drop index if exists public.ks_customers_entity_accounts_v50103;
alter table public.ks_customers drop column if exists customer_entity_key;
alter table public.ks_customers drop constraint staff_pricing_mode_valid;
alter table public.ks_customers add constraint staff_pricing_mode_valid check (
  (staff_pricing_profile_id is null and staff_pricing_mode='independent')
  or (staff_pricing_profile_id is not null and staff_pricing_mode in ('live','fixed'))
);
commit;
