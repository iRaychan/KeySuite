begin;

-- NULL requires an owner review. An empty array is an explicit deny-all preference.
alter table keysuite_staff.profiles add column if not exists price_keys jsonb;

create or replace function keysuite_staff.manage_profile_v50099(
  p_action text, p_id uuid, p_revision bigint, p_profile jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  result jsonb;
  keys jsonb;
  actor_role text;
  tenant text := public.keysuite_current_company_id();
begin
  -- The original function verifies staff access, company, action permissions,
  -- valid account, revision and pricing fields before altering the profile.
  result := keysuite_staff.manage_profile(p_action, p_id, p_revision, p_profile);
  if p_action = 'list' then
    return result || '{"price_preferences_available":true}'::jsonb;
  end if;
  if p_action not in ('add','edit') or not (p_profile ? 'price_keys') then
    return result;
  end if;
  select lower(a.role) into actor_role
  from auth.users u join public.ks_user_access a on lower(a.email)=lower(u.email)
  where u.id=auth.uid() and u.deleted_at is null and a.active and a.company_id=tenant;
  if coalesce(actor_role,'') not in ('owner','admin') then
    raise exception 'Owner or explicitly authorised administrator required for Staff pricing preferences'
      using errcode='42501';
  end if;
  keys := nullif(p_profile->'price_keys','null'::jsonb);
  if keys is not null then
    if jsonb_typeof(keys) <> 'array' then
      raise exception 'Invalid Brand / Series preferences' using errcode='22023';
    end if;
    if jsonb_array_length(keys) > 1000 then
      raise exception 'Invalid Brand / Series preferences' using errcode='22023';
    end if;
    if exists (
      select 1 from jsonb_array_elements(keys) e(key)
      where jsonb_typeof(e.key) <> 'string'
         or (e.key #>> '{}') !~ '^[^|[:space:]]{1,100}[|][A-Z0-9_ -]{1,64}$'
         or (
           split_part(e.key #>> '{}','|',1) not in ('KEYLARGO','GWS')
           and not exists (
             select 1 from public.ks_oem_brands b
             where b.company_id=tenant and b.id::text=split_part(e.key #>> '{}','|',1)
           )
         )
    ) then raise exception 'Invalid company Brand / Series preference' using errcode='22023'; end if;
    select coalesce(jsonb_agg(key order by key),'[]'::jsonb) into keys
    from (select distinct key from jsonb_array_elements_text(keys) e(key)) normalized;
  end if;
  update keysuite_staff.profiles p set price_keys=keys
    where p.id=(result->>'id')::uuid and p.company_id=tenant;
  update keysuite_staff.profile_audit a
  set current_profile=a.current_profile || jsonb_build_object('price_keys',keys)
  where a.company_id=tenant and a.profile_id=(result->>'id')::uuid
    and a.actor_id=auth.uid() and a.action=p_action and a.recorded_at=now()
    and (a.current_profile->>'revision')::bigint=(result->>'revision')::bigint;
  return result;
end
$$;
revoke all on function keysuite_staff.manage_profile_v50099(text,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function keysuite_staff.manage_profile_v50099(text,uuid,bigint,jsonb) to authenticated;

create or replace function public.keysuite_staff_profiles_v50099(
  p_action text, p_id uuid default null, p_revision bigint default null, p_profile jsonb default null
) returns jsonb
language sql security invoker set search_path = ''
as $$ select keysuite_staff.manage_profile_v50099(p_action,p_id,p_revision,p_profile) $$;
revoke all on function public.keysuite_staff_profiles_v50099(text,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.keysuite_staff_profiles_v50099(text,uuid,bigint,jsonb) to authenticated;

commit;
