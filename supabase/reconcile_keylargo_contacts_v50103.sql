-- Optional, data-specific reconciliation. Review in a staging copy first.
-- Run only after the owner verifies both account names are intended quote contacts.
begin;

do $reconcile$
declare
  target record;
  entry record;
begin
  for target in
    select * from (values
      ('c2aac315-36c0-4027-a22e-eb98c9145823'::uuid,'Mee Kwan'),
      ('83c793e3-b933-4b50-8654-90d6e44dddc4'::uuid,'Karen')
    ) as expected(id,contact_name)
  loop
    select c.id,c.contacts,a.display_name into entry
    from public.ks_customers c
    join public.ks_customers original on original.id='d84e5b1d-b62d-4322-8daf-8ad7a9b69d1f'
      and original.company_id=c.company_id
      and original.customer_entity_key=c.customer_entity_key
    join public.ks_user_access a on a.company_id=c.company_id
      and lower(a.email)=lower(c.assigned_user_email) and a.active
    where c.id=target.id and c.company_id='COID00001' and c.status='active'
      and c.customer_entity_key like 'registered:%'
      and lower(btrim(c.company_name))='keylargo industrial sdn bhd'
      and lower(btrim(original.company_name))='keylargo industrial sdn bhd'
      and left(md5(regexp_replace(upper(c.business_registration_no),'[^A-Z0-9]','','g')),10)='9624d9c827'
      and left(md5(regexp_replace(upper(c.tin_number),'[^A-Z0-9]','','g')),10)='1229206f6c'
    for update of c;
    if not found or entry.display_name is distinct from target.contact_name then
      raise exception 'Keylargo account evidence changed for %. Reconcile manually.',target.id;
    end if;
    if entry.contacts='[]'::jsonb then
      update public.ks_customers set contacts=jsonb_build_array(jsonb_build_object('name',target.contact_name))
      where id=target.id;
    elsif not entry.contacts @> jsonb_build_array(jsonb_build_object('name',target.contact_name)) then
      raise exception 'Keylargo contacts changed for %. Reconcile manually.',target.id;
    end if;
  end loop;
end
$reconcile$;

commit;
