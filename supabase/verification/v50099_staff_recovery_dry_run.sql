-- Review only. Run as a database administrator in psql with -v company_id=...
-- Output contains customer IDs and staff names. Keep the result internal.
begin read only;
with evidence as (
  select c.id as customer_id, p.staff_name, p.id as staff_profile_id,
    coalesce(lower(c.created_by_email)=lower(c.assigned_user_email),false) as creator_matches_assignee,
    c.pricing_category_id is not null as has_category,
    s.updated_by is not null as has_pricing_editor,
    exists (
      select 1 from public.ks_customer_brand_margins m
      where m.company_id=c.company_id and m.customer_id=c.id::text
    ) as has_margin_rows,
    exists (
      select 1 from public.ks_customer_brand_price_preference_v41710 pr
      where pr.company_id=c.company_id and pr.customer_id=c.id::text
    ) as has_saved_preferences
  from public.ks_customers c
  join auth.users u on lower(u.email)=lower(c.assigned_user_email) and u.deleted_at is null
  join keysuite_staff.profiles p on p.company_id=c.company_id and p.user_id=u.id
  left join public.ks_customer_pricing_settings s on s.customer_id=c.id
  where c.company_id=:'company_id' and c.status='active'
)
select *,
  case when has_category or has_pricing_editor or has_margin_rows or has_saved_preferences
    then 'Existing customer pricing evidence'
    else 'Reviewable legacy record'
  end as current_status,
  'Manual review; retain current configuration' as proposed_status,
  case
    when not creator_matches_assignee then 'Recorded creator differs or is unknown'
    when has_category or has_pricing_editor or has_margin_rows or has_saved_preferences
      then 'Existing independent pricing activity or preference may be intentional'
    else 'Creation and assignment agree; explicit inheritance intent is unrecorded'
  end as reason
from evidence
order by staff_name, customer_id;
rollback;
