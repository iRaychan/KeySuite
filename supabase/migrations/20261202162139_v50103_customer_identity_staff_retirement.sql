begin;

-- A registered identity is shared across commercial accounts in a tenant.
-- Missing or conflicting identifiers leave each account independently selectable.
alter table public.ks_customers add column if not exists customer_entity_key text
generated always as (
  case when regexp_replace(upper(coalesce(business_registration_no,'')), '[^A-Z0-9]', '', 'g') <> ''
         and regexp_replace(upper(coalesce(tin_number,'')), '[^A-Z0-9]', '', 'g') <> ''
    then 'registered:' || md5(length(company_id)::text || ':' || company_id || ':' ||
      regexp_replace(upper(business_registration_no), '[^A-Z0-9]', '', 'g') || ':' ||
      regexp_replace(upper(tin_number), '[^A-Z0-9]', '', 'g'))
    else 'account:' || id::text
  end
) stored;

create index if not exists ks_customers_entity_accounts_v50103
on public.ks_customers(company_id,customer_entity_key,lower(btrim(assigned_user_email)))
where status='active';

create or replace function keysuite_staff.guard_registered_customer_insert()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  registration text := regexp_replace(upper(coalesce(new.business_registration_no,'')), '[^A-Z0-9]', '', 'g');
  tin text := regexp_replace(upper(coalesce(new.tin_number,'')), '[^A-Z0-9]', '', 'g');
  assignee text := lower(btrim(new.assigned_user_email));
  entity text;
begin
  if new.status is distinct from 'active' or registration='' or tin='' or coalesce(assignee,'')=''
    or new.company_id is null then return new; end if;
  if auth.uid() is not null and new.company_id is distinct from public.keysuite_current_company_id() then
    raise exception 'Customer company access denied' using errcode='42501';
  end if;
  entity := 'registered:' || md5(length(new.company_id)::text || ':' || new.company_id || ':' || registration || ':' || tin);
  perform pg_advisory_xact_lock(hashtextextended(entity || ':' || assignee,0));
  if exists (
    select 1 from public.ks_customers where company_id=new.company_id and customer_entity_key=entity
      and lower(btrim(assigned_user_email))=assignee and status='active'
  ) then
    raise exception 'An active customer account already exists for this registered company and assignment. Open the existing company in Customers.' using errcode='23505';
  end if;
  return new;
end;
$$;
revoke all on function keysuite_staff.guard_registered_customer_insert() from public, anon, authenticated;
drop trigger if exists guard_registered_customer_insert on public.ks_customers;
create trigger guard_registered_customer_insert before insert on public.ks_customers
for each row execute function keysuite_staff.guard_registered_customer_insert();

alter table public.ks_customers drop constraint staff_pricing_mode_valid;
alter table public.ks_customers add constraint staff_pricing_mode_valid check (
  (staff_pricing_mode = 'independent' and staff_pricing_profile_id is null)
  or (staff_pricing_mode = 'live' and staff_pricing_profile_id is not null)
  or staff_pricing_mode = 'fixed'
);

-- The legacy delete actions must also go through the reviewed removal workflow.
create table if not exists keysuite_staff.profile_retirement_writes (
  profile_id uuid primary key,
  transaction_id xid8 not null
);
alter table keysuite_staff.profile_retirement_writes enable row level security;
revoke all on keysuite_staff.profile_retirement_writes from public, anon, authenticated;

create or replace function keysuite_staff.guard_profile_retirement()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from keysuite_staff.profile_retirement_writes
    where profile_id=old.id and transaction_id=pg_current_xact_id()
  ) then
    raise exception 'Use the Staff profile deletion confirmation' using errcode='42501';
  end if;
  return old;
end;
$$;
revoke all on function keysuite_staff.guard_profile_retirement() from public, anon, authenticated;
drop trigger if exists guard_profile_retirement on keysuite_staff.profiles;
create trigger guard_profile_retirement before delete on keysuite_staff.profiles
for each row execute function keysuite_staff.guard_profile_retirement();

create or replace function keysuite_staff.retire_profile(
  p_id uuid, p_revision bigint, p_confirmation text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  tenant text := public.keysuite_current_company_id();
  actor uuid := auth.uid();
  profile keysuite_staff.profiles;
  linked record;
  customers jsonb;
  confirmation text;
begin
  if actor is null or tenant is null or not exists (
    select 1 from auth.users u join public.ks_user_access a on lower(a.email)=lower(u.email)
    where u.id=actor and u.deleted_at is null and lower(u.email)=lower(auth.jwt()->>'email')
      and a.active and a.company_id=tenant and lower(a.role)='owner'
  ) or public.keysuite_role_permission_v40407('view_staff') is distinct from 'full'
    or public.keysuite_role_permission_v40407('delete_staff') is distinct from 'full'
  then raise exception 'Only the authorized Owner can delete Staff pricing profiles' using errcode='42501'; end if;

  select * into profile from keysuite_staff.profiles
  where id=p_id and company_id=tenant for update;
  if not found then raise exception 'Staff profile unavailable' using errcode='42501'; end if;
  if profile.revision is distinct from p_revision then
    raise exception 'Staff profile changed. Reopen the confirmation.' using errcode='40001';
  end if;

  -- Profile-first locking also serializes with the existing update and restore paths.
  perform id from public.ks_customers where staff_pricing_profile_id=p_id order by id for update;
  if exists (select 1 from public.ks_customers where staff_pricing_profile_id=p_id and company_id is distinct from tenant) then
    raise exception 'The Staff profile has an inconsistent company link. No pricing was changed.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'name',c.company_name,'mode',c.staff_pricing_mode,'status',c.status
  ) order by c.company_name,c.id),'[]'::jsonb) into customers
  from public.ks_customers c where c.staff_pricing_profile_id=p_id and c.company_id=tenant;
  confirmation := md5(jsonb_build_array(p_id,p_revision,customers)::text);
  if p_confirmation is null then
    return jsonb_build_object('name',profile.staff_name,'customers',customers,'count',jsonb_array_length(customers),'confirmation',confirmation);
  end if;
  if p_confirmation is distinct from confirmation then
    raise exception 'Linked customers changed. Reopen the confirmation.' using errcode='40001';
  end if;

  for linked in select id,staff_pricing_mode from public.ks_customers
    where staff_pricing_profile_id=p_id and company_id=tenant order by id
  loop
    if linked.staff_pricing_mode='live' then
      -- Uses the V5.01.01 effective Role keys and live Staff financial settings.
      perform keysuite_staff.project_customer(linked.id,profile);
    end if;
    insert into keysuite_staff.customer_projection_writes values (linked.id,pg_current_xact_id());
    update public.ks_customers set staff_pricing_mode='fixed',staff_pricing_profile_id=null
      where id=linked.id and company_id=tenant and staff_pricing_profile_id=p_id;
    if not found then raise exception 'A linked customer could not be detached'; end if;
    delete from keysuite_staff.customer_projection_writes where customer_id=linked.id;
  end loop;

  insert into keysuite_staff.profile_retirement_writes values (p_id,pg_current_xact_id());
  delete from keysuite_staff.profiles where id=p_id and company_id=tenant;
  if not found then raise exception 'The Staff profile could not be deleted'; end if;
  delete from keysuite_staff.profile_retirement_writes where profile_id=p_id;
  insert into keysuite_staff.profile_audit(company_id,profile_id,actor_id,action,previous_profile,current_profile)
    values (tenant,p_id,actor,'delete',to_jsonb(profile),null);
  return jsonb_build_object('deleted',true,'count',jsonb_array_length(customers));
end;
$$;
revoke all on function keysuite_staff.retire_profile(uuid,bigint,text) from public, anon, authenticated;
grant execute on function keysuite_staff.retire_profile(uuid,bigint,text) to authenticated;

create or replace function public.keysuite_retire_staff_profile_v50103(
  p_id uuid, p_revision bigint, p_confirmation text default null
) returns jsonb language sql security invoker set search_path = '' as $$
  select keysuite_staff.retire_profile(p_id,p_revision,p_confirmation);
$$;
revoke all on function public.keysuite_retire_staff_profile_v50103(uuid,bigint,text) from public, anon, authenticated;
grant execute on function public.keysuite_retire_staff_profile_v50103(uuid,bigint,text) to authenticated;

commit;
