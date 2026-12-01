begin;

-- Keep in sync with product-family-registry-v50047.js and the master Product tree.
create function keysuite_staff.oem_price_groups()
returns text[] language sql immutable set search_path = '' as $$
  select array['BASEPLATE','BFI','B','BCP','BGF','BGJ','G','BSV','BSW','CHC_G1','CHC_G2',
    'COUPLING','CR','ES','GWS','ISO','KEYPLC','KV','MANIFOLD','MOTOR']::text[]
$$;

do $$
declare definition text;
begin
  definition := pg_get_functiondef('public.keysuite_save_oem_series_mapping_v41503(jsonb)'::regprocedure);
  if position('if v_group not in (' in definition)=0 then
    raise exception 'Unexpected OEM mapping validator. Review the installed version first.';
  end if;
  definition := regexp_replace(definition,'if v_group not in \([^)]*\) then',
    'if not (v_group = any(keysuite_staff.oem_price_groups())) then');
  execute definition;
end
$$;
revoke all on function keysuite_staff.oem_price_groups() from public,anon,authenticated;

-- Resolve the profile's Auth UUID through the existing Role store, whose key
-- is the normalized Auth email plus tenant. Expand only real active series.
create function keysuite_staff.account_price_keys(p_company text,p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with account as (
    select lower(trim(ua.role)) as role,s.selection_scope->'keys' as scope
    from auth.users u
    join public.ks_user_access ua on lower(trim(ua.email))=lower(trim(u.email))
      and ua.company_id=p_company and coalesce(ua.active,true)
    join public.ks_user_selection_scope_v41706 s on s.company_id=ua.company_id
      and s.email=lower(trim(u.email))
    where u.id=p_user and u.deleted_at is null
  ), entries as (
    select 'KEYLARGO'::text as brand,unnest(array['BASEPLATE','COUPLING','KEYPLC','MANIFOLD']) as series
    union all select 'GWS','GWS'
    union all
    select b.id::text,unnest(array['B','BCP','BFI','BGF','BGJ','BSV','BSW',
      'CHC_G1','CHC_G2','CR','ES','G','ISO','KV','MOTOR'])
    from public.ks_oem_brands b
    where b.company_id=p_company and coalesce(b.active,true)
      and (lower(b.brand_type)='master' or lower(b.brand_name)='b.g.reich')
    union
    select b.id::text,case when upper(m.master_family)='CHC' then 'CHC_G2' else upper(m.master_family) end
    from public.ks_oem_brand_family_map m
    join public.ks_oem_brands b on b.id=m.brand_id and b.company_id=m.company_id
    where m.company_id=p_company and coalesce(b.active,true) and coalesce(m.active,true)
      and lower(b.brand_name) not in ('keylargo','gws')
      and (lower(b.brand_type) is distinct from 'master' and lower(b.brand_name)<>'b.g.reich')
      and (upper(m.master_family)='CHC' or upper(m.master_family)=any(keysuite_staff.oem_price_groups()))
  )
  select coalesce(jsonb_agg(brand||'|'||series order by brand,series),'[]'::jsonb)
  from entries cross join account
  where scope ? (brand||'|'||series)
     or (series='GWS' and scope ? 'GWS|TANK')
     or (series in ('CHC_G1','CHC_G2') and scope ? (brand||'|CHC'))
     or (scope ? (brand||'|*') and (series<>'G' or role='owner'));
$$;

-- Change just the price-key input to the existing full pricing projection.
do $$
declare definition text;
begin
  definition := pg_get_functiondef('keysuite_staff.project_customer(uuid,keysuite_staff.profiles)'::regprocedure);
  if position('coalesce(p_profile.price_keys,''[]''::jsonb)' in definition)=0 then
    raise exception 'Unexpected Staff projection. Review the installed version first.';
  end if;
  execute replace(definition,'coalesce(p_profile.price_keys,''[]''::jsonb)',
    'keysuite_staff.account_price_keys(p_profile.company_id,p_profile.user_id)');
end
$$;

create function keysuite_staff.refresh_live_price_keys(p_company text,p_email text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  profile keysuite_staff.profiles;
  linked_customer uuid;
  desired jsonb;
begin
  for profile in
    select p.* from keysuite_staff.profiles p join auth.users u on u.id=p.user_id
    where p.company_id=p_company and (p_email is null or lower(trim(u.email))=p_email)
    order by p.id for no key update of p
  loop
    desired := keysuite_staff.account_price_keys(profile.company_id,profile.user_id);
    for linked_customer in
      select c.id from public.ks_customers c
      left join public.ks_customer_brand_price_preference_v41710 pref
        on pref.company_id=c.company_id and pref.customer_id=c.id::text
      where c.company_id=p_company and c.staff_pricing_profile_id=profile.id
        and c.staff_pricing_mode='live' and pref.selection->'price_keys' is distinct from desired
      order by c.id for update of c
    loop
      insert into keysuite_staff.customer_projection_writes values (linked_customer,pg_current_xact_id());
      insert into public.ks_customer_brand_price_preference_v41710 as pref(company_id,customer_id,selection,updated_at,updated_by_email)
        values (p_company,linked_customer::text,jsonb_build_object('keys','[]'::jsonb,'brand_enabled','{}'::jsonb,'price_keys',desired),
          now(),public.keysuite_current_email())
        on conflict (company_id,customer_id) do update set
          selection=jsonb_set(pref.selection,'{price_keys}',desired),updated_at=excluded.updated_at,
          updated_by_email=excluded.updated_by_email;
      delete from keysuite_staff.customer_projection_writes w where w.customer_id=linked_customer;
    end loop;
  end loop;
end
$$;

create function keysuite_staff.refresh_scope_price_keys()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and to_jsonb(old)-array['updated_at','updated_by_email','display_name']
    = to_jsonb(new)-array['updated_at','updated_by_email','display_name'] then return null; end if;
  if tg_op<>'DELETE' then
    perform keysuite_staff.refresh_live_price_keys(new.company_id::text,new.email);
  end if;
  if tg_op='DELETE' or (tg_op='UPDATE' and (old.company_id,old.email) is distinct from (new.company_id,new.email)) then
    perform keysuite_staff.refresh_live_price_keys(old.company_id::text,old.email);
  end if;
  return null;
end
$$;
create trigger staff_refresh_role_price_scope after insert or update or delete on public.ks_user_selection_scope_v41706
  for each row execute function keysuite_staff.refresh_scope_price_keys();
create trigger staff_refresh_role_price_account after insert or update of email,active,role,company_id or delete on public.ks_user_access
  for each row execute function keysuite_staff.refresh_scope_price_keys();

create function keysuite_staff.refresh_catalogue_price_keys()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and to_jsonb(old)-array['updated_at','logo_data','country_of_origin','quotation_template_id']
    = to_jsonb(new)-array['updated_at','logo_data','country_of_origin','quotation_template_id'] then return null; end if;
  if tg_op<>'DELETE' then perform keysuite_staff.refresh_live_price_keys(new.company_id::text); end if;
  if tg_op='DELETE' or (tg_op='UPDATE' and old.company_id is distinct from new.company_id) then
    perform keysuite_staff.refresh_live_price_keys(old.company_id::text);
  end if;
  return null;
end
$$;
create trigger staff_refresh_oem_price_keys after insert or update of active,master_family,brand_id,company_id or delete
  on public.ks_oem_brand_family_map for each row execute function keysuite_staff.refresh_catalogue_price_keys();
create trigger staff_refresh_brand_price_keys after insert or update of active,brand_type,brand_name,company_id or delete
  on public.ks_oem_brands for each row execute function keysuite_staff.refresh_catalogue_price_keys();

-- Component / quotation entry points use this same database intersection.
create function keysuite_staff.customer_price_access(p_customer text,p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select keysuite_staff.account_price_keys(c.company_id,auth.uid()) ? p_key
       and coalesce(pref.selection->'price_keys' ? p_key,false)
    from public.ks_customers c
    left join public.ks_customer_brand_price_preference_v41710 pref
      on pref.company_id=c.company_id and pref.customer_id=c.id::text
    where c.id::text=p_customer and c.company_id=public.keysuite_current_company_id()
      and c.status='active' and auth.uid() is not null
  ),false)
$$;
revoke all on function keysuite_staff.account_price_keys(text,uuid),
  keysuite_staff.refresh_live_price_keys(text,text),keysuite_staff.refresh_scope_price_keys(),
  keysuite_staff.refresh_catalogue_price_keys(),keysuite_staff.customer_price_access(text,text)
  from public,anon,authenticated;
grant execute on function keysuite_staff.customer_price_access(text,text) to authenticated;
create function public.keysuite_customer_price_access_v50101(p_customer text,p_key text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select keysuite_staff.customer_price_access(p_customer,p_key)
$$;
revoke all on function public.keysuite_customer_price_access_v50101(text,text) from public,anon,authenticated;
grant execute on function public.keysuite_customer_price_access_v50101(text,text) to authenticated;

notify pgrst,'reload schema';
commit;
