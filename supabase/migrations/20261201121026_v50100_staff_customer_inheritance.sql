begin;

-- Existing customers retain their independent settings until explicitly linked.
alter table public.ks_customers
  add column staff_pricing_profile_id uuid references keysuite_staff.profiles(id),
  add column staff_pricing_mode text not null default 'independent',
  add column staff_fuel_charge_rm numeric,
  add constraint staff_pricing_mode_valid check (
    (staff_pricing_profile_id is null and staff_pricing_mode = 'independent')
    or (staff_pricing_profile_id is not null and staff_pricing_mode in ('live','fixed'))
  ),
  add constraint staff_fuel_charge_valid check (staff_fuel_charge_rm >= 0 and staff_fuel_charge_rm < 'Infinity'::numeric);

create index customers_staff_pricing_profile_idx on public.ks_customers(staff_pricing_profile_id)
  where staff_pricing_profile_id is not null;

-- An internal transaction-scoped capability for projection writes. It cannot
-- be set through a client header, JWT claim or session configuration.
create table keysuite_staff.customer_projection_writes (
  customer_id uuid primary key,
  transaction_id xid8 not null
);
alter table keysuite_staff.customer_projection_writes enable row level security;
revoke all on keysuite_staff.customer_projection_writes from public, anon, authenticated;

create function keysuite_staff.project_customer(p_customer uuid, p_profile keysuite_staff.profiles)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into keysuite_staff.customer_projection_writes values (p_customer, pg_current_xact_id());
  update public.ks_customers set pricing_category_id=p_profile.category_id,
    staff_fuel_charge_rm=p_profile.fuel_charge_rm
    where id=p_customer and company_id=p_profile.company_id
      and staff_pricing_profile_id=p_profile.id and staff_pricing_mode='live';
  if not found then raise exception 'Customer pricing link is unavailable'; end if;

  insert into public.ks_customer_pricing_settings(customer_id,commission,set_discount,final_discount,updated_at,updated_by)
    values (p_customer,p_profile.commission,p_profile.set_discount,p_profile.final_discount,now(),public.keysuite_current_email())
    on conflict (customer_id) do update set commission=excluded.commission,set_discount=excluded.set_discount,
      final_discount=excluded.final_discount,updated_at=excluded.updated_at,updated_by=excluded.updated_by;

  insert into public.ks_customer_brand_margins(company_id,customer_id,brand_id,margin,updated_at)
    select b.company_id,p_customer::text,b.id,coalesce((p_profile.brand_margins->>b.id::text)::numeric,0),now()
    from public.ks_oem_brands b where b.company_id=p_profile.company_id
    on conflict (company_id,customer_id,brand_id) do update set margin=excluded.margin,updated_at=excluded.updated_at;

  insert into public.ks_customer_brand_price_preference_v41710 as pref(company_id,customer_id,selection,updated_at,updated_by_email)
    values (p_profile.company_id,p_customer::text,
      jsonb_build_object('keys','[]'::jsonb,'brand_enabled','{}'::jsonb,'price_keys',coalesce(p_profile.price_keys,'[]'::jsonb)),
      now(),public.keysuite_current_email())
    on conflict (company_id,customer_id) do update
      set selection=jsonb_set(pref.selection,'{price_keys}',excluded.selection->'price_keys'),
        updated_at=excluded.updated_at,updated_by_email=excluded.updated_by_email;
  delete from keysuite_staff.customer_projection_writes where customer_id=p_customer;
end;
$$;

create function keysuite_staff.guard_customer_commercial_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  profile keysuite_staff.profiles;
  actor_role text := public.keysuite_current_role();
  internal_write boolean;
begin
  if tg_op='INSERT' then
    if new.staff_pricing_profile_id is not null or new.staff_pricing_mode<>'independent' or new.staff_fuel_charge_rm is not null then
      raise exception 'Staff pricing links are managed by KeySuite' using errcode='42501';
    end if;
    if auth.uid() is not null and new.company_id=public.keysuite_current_company_id() then
      select p.* into profile from keysuite_staff.profiles p
      where p.company_id=new.company_id and p.user_id=auth.uid() for share;
      if found then
        new.created_by_email := public.keysuite_current_email();
        new.staff_pricing_mode := 'live';
        new.staff_pricing_profile_id := profile.id;
        new.pricing_category_id := profile.category_id;
        new.staff_fuel_charge_rm := profile.fuel_charge_rm;
      end if;
    end if;
    return new;
  end if;

  select exists (select 1 from keysuite_staff.customer_projection_writes
    where customer_id=old.id and transaction_id=pg_current_xact_id()) into internal_write;
  if internal_write then return new; end if;
  if new.staff_pricing_profile_id is distinct from old.staff_pricing_profile_id
     or new.staff_pricing_mode is distinct from old.staff_pricing_mode
     or new.staff_fuel_charge_rm is distinct from old.staff_fuel_charge_rm then
    raise exception 'Use the Staff Pricing controls to change inheritance' using errcode='42501';
  end if;
  if old.staff_pricing_profile_id is not null and (
    new.id is distinct from old.id or new.company_id is distinct from old.company_id
    or (new.pricing_category_id is distinct from old.pricing_category_id
      and (old.staff_pricing_mode='live' or actor_role is distinct from 'owner'))
  ) then raise exception 'Staff-derived pricing changes require the Owner’s confirmation' using errcode='42501'; end if;
  return new;
end;
$$;

create function keysuite_staff.project_new_customer()
returns trigger language plpgsql security definer set search_path = '' as $$
declare profile keysuite_staff.profiles;
begin
  select * into strict profile from keysuite_staff.profiles where id=new.staff_pricing_profile_id;
  perform keysuite_staff.project_customer(new.id,profile);
  return new;
end;
$$;

create function keysuite_staff.project_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare customer uuid;
begin
  if new.user_id is distinct from old.user_id and exists (
    select 1 from public.ks_customers where staff_pricing_profile_id=old.id
  ) then raise exception 'This profile is linked to customers. Create a separate staff profile for the new account.'; end if;
  for customer in select id from public.ks_customers where staff_pricing_profile_id=new.id
    and company_id=new.company_id and staff_pricing_mode='live' order by id for update
  loop
    perform keysuite_staff.project_customer(customer,new);
  end loop;
  return new;
end;
$$;

create function keysuite_staff.guard_customer_projection()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb := to_jsonb(old);
  new_row jsonb := to_jsonb(new);
  customer record;
begin
  for customer in select c.id,c.staff_pricing_mode
    from public.ks_customers c
    where c.id::text in (old_row->>'customer_id',new_row->>'customer_id')
      and c.staff_pricing_profile_id is not null
  loop
    if exists (select 1 from keysuite_staff.customer_projection_writes
      where customer_id=customer.id and transaction_id=pg_current_xact_id()) then continue; end if;
    -- The legacy V222 read pre-inserts a default row with ON CONFLICT DO NOTHING.
    if tg_op='INSERT' and tg_table_name='ks_customer_pricing_settings'
       and exists (select 1 from public.ks_customer_pricing_settings where customer_id=customer.id)
    then continue; end if;
    -- Curve and Quick Selection preferences are still filtered by their
    -- effective Price keys and the user's role on the consuming paths.
    if tg_op='UPDATE' and tg_table_name='ks_customer_brand_price_preference_v41710'
       and old_row->'company_id'=new_row->'company_id' and old_row->'customer_id'=new_row->'customer_id'
       and old_row#>'{selection,price_keys}' is not distinct from new_row#>'{selection,price_keys}'
    then continue; end if;
    if customer.staff_pricing_mode='live' or public.keysuite_current_role() is distinct from 'owner' then
      raise exception 'Staff-derived pricing changes require the Owner’s confirmation' using errcode='42501';
    end if;
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

create trigger staff_guard_customer_fields before insert or update on public.ks_customers
  for each row execute function keysuite_staff.guard_customer_commercial_fields();
create trigger staff_project_new_customer after insert on public.ks_customers
  for each row when (new.staff_pricing_mode='live') execute function keysuite_staff.project_new_customer();
create trigger staff_project_profile_update after update on keysuite_staff.profiles
  for each row when ((old.category_id,old.commission,old.set_discount,old.final_discount,old.fuel_charge_rm,old.brand_margins,old.price_keys,old.user_id)
    is distinct from (new.category_id,new.commission,new.set_discount,new.final_discount,new.fuel_charge_rm,new.brand_margins,new.price_keys,new.user_id))
  execute function keysuite_staff.project_profile_update();
create trigger staff_guard_customer_rates before insert or update or delete on public.ks_customer_pricing_settings
  for each row execute function keysuite_staff.guard_customer_projection();
create trigger staff_guard_customer_margins before insert or update or delete on public.ks_customer_brand_margins
  for each row execute function keysuite_staff.guard_customer_projection();
create trigger staff_guard_customer_preferences before insert or update or delete on public.ks_customer_brand_price_preference_v41710
  for each row execute function keysuite_staff.guard_customer_projection();

create function keysuite_staff.manage_customer_pricing(
  p_customer uuid, p_action text, p_edit jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  tenant text := public.keysuite_current_company_id();
  profile keysuite_staff.profiles;
  customer public.ks_customers;
  current_rates public.ks_customer_pricing_settings;
  staff_link uuid;
  rate numeric;
begin
  if auth.uid() is null or tenant is null or public.keysuite_current_role() is distinct from 'owner' then
    raise exception 'Only the Owner may change staff-derived customer pricing' using errcode='42501';
  end if;
  select staff_pricing_profile_id into staff_link
    from public.ks_customers where id=p_customer and company_id=tenant and status='active';
  if staff_link is null then raise exception 'Customer has no responsible staff profile'; end if;
  select * into profile from keysuite_staff.profiles where id=staff_link and company_id=tenant for share;
  if not found then raise exception 'Staff profile is unavailable'; end if;
  select * into customer from public.ks_customers where id=p_customer and company_id=tenant and status='active' for update;
  if not found or customer.staff_pricing_profile_id is distinct from staff_link then
    raise exception 'Customer pricing changed. Reopen the customer before saving.' using errcode='40001';
  end if;
  if p_action='restore' and customer.staff_pricing_profile_id is not null then
    insert into keysuite_staff.customer_projection_writes values (p_customer,pg_current_xact_id());
    update public.ks_customers set staff_pricing_mode='live' where id=p_customer;
    delete from keysuite_staff.customer_projection_writes where customer_id=p_customer;
    perform keysuite_staff.project_customer(p_customer,profile);
  elsif p_action='edit' and customer.staff_pricing_profile_id is not null and jsonb_typeof(p_edit)='object' then
    if p_edit='{}'::jsonb or p_edit - array['category','rates','margins','preferences','fuel_charge_rm'] <> '{}'::jsonb then
      raise exception 'Provide a supported customer pricing change' using errcode='22023';
    end if;
    insert into keysuite_staff.customer_projection_writes values (p_customer,pg_current_xact_id());
    -- Live settings have already been projected in the same transaction as
    -- each staff edit. Switching modes leaves this complete snapshot in place.
    update public.ks_customers set staff_pricing_mode='fixed' where id=p_customer;
    if p_edit ? 'category' then
      perform public.keysuite_assign_customer_pricing_category_v124(p_customer::text,p_edit->>'category');
    end if;
    if p_edit ? 'rates' then
      select * into strict current_rates from public.ks_customer_pricing_settings where customer_id=p_customer;
      perform public.keysuite_save_customer_pricing_v222(p_customer,
        coalesce((p_edit#>>'{rates,commission}')::numeric,current_rates.commission),
        coalesce((p_edit#>>'{rates,set_discount}')::numeric,current_rates.set_discount),
        coalesce((p_edit#>>'{rates,final_discount}')::numeric,current_rates.final_discount));
    end if;
    if p_edit ? 'margins' then
      if jsonb_typeof(p_edit->'margins') is distinct from 'object' then raise exception 'Invalid customer brand margin'; end if;
      if exists (
        select 1 from jsonb_each(p_edit->'margins') m where
          case when jsonb_typeof(m.value)='number' then (m.value::text)::numeric<0 or (m.value::text)::numeric>=1 else true end
          or not exists(select 1 from public.ks_oem_brands b where b.company_id=tenant and b.id::text=m.key)
      ) then raise exception 'Invalid customer brand margin'; end if;
      insert into public.ks_customer_brand_margins(company_id,customer_id,brand_id,margin,updated_at)
        select tenant,p_customer::text,key::uuid,value::numeric,now() from jsonb_each_text(p_edit->'margins')
        on conflict (company_id,customer_id,brand_id) do update set margin=excluded.margin,updated_at=excluded.updated_at;
    end if;
    if p_edit ? 'preferences' then
      perform public.keysuite_save_customer_price_preference_v41710(p_customer::text,p_edit->'preferences');
    end if;
    if p_edit ? 'fuel_charge_rm' then
      rate := (p_edit->>'fuel_charge_rm')::numeric;
      update public.ks_customers set staff_fuel_charge_rm=rate where id=p_customer;
    end if;
    delete from keysuite_staff.customer_projection_writes where customer_id=p_customer;
  else
    raise exception 'Invalid inheritance operation';
  end if;
  return (select jsonb_build_object('mode',staff_pricing_mode,'category',pricing_category_id,'fuel_charge_rm',staff_fuel_charge_rm)
    from public.ks_customers where id=p_customer);
end;
$$;

revoke all on function keysuite_staff.project_customer(uuid,keysuite_staff.profiles),
  keysuite_staff.guard_customer_commercial_fields(), keysuite_staff.project_new_customer(),
  keysuite_staff.project_profile_update(), keysuite_staff.guard_customer_projection(),
  keysuite_staff.manage_customer_pricing(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function keysuite_staff.manage_customer_pricing(uuid,text,jsonb) to authenticated;

create function public.keysuite_manage_staff_customer_pricing_v50100(
  p_customer uuid,p_action text,p_edit jsonb default '{}'::jsonb
) returns jsonb language sql security invoker set search_path = '' as $$
  select keysuite_staff.manage_customer_pricing(p_customer,p_action,p_edit)
$$;
revoke all on function public.keysuite_manage_staff_customer_pricing_v50100(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.keysuite_manage_staff_customer_pricing_v50100(uuid,text,jsonb) to authenticated;

commit;
