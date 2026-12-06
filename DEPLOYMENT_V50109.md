# KeySuite V5.01.09 migration and deployment

This package is for isolated review. Apply the UPGRADE ZIP over a clean V5.01.08 source tree, or use the FULL ZIP as a complete source snapshot. There are no file removals. The local release includes `supabase/migrations/20261206030453_v50109_shared_baseplate_and_accessory_rarity.sql`.

After separate deployment and migration approval:

1. Snapshot the target database and confirm the previous HSC and accessory schema is present. Compare the saved ES, ISO and HSC C-Channel values in staging or with separately authorized read access. The read-only query below lists competing saved values, including zero. Agree on the intended values with the pricing owner if there are disagreements.
2. Apply the V5.01.09 migration to staging and test the shared save, independent fabrication panels and accessory rarity. Verify authenticated readers can load the master through the existing app-settings read path. Test an authorized owner save and an unauthorized save.
3. Apply the same reviewed migration to production using the existing migration process and ledger. Check for the migration by name before applying it. The migration uses one transaction and aborts on conflict, returning the competing saved amounts. If this happens, pause the rollout and obtain an approved resolution.
4. Deploy the verified V5.01.09 files through the existing KeySuite Pages workflow. Verify the deployed `VERSION.txt`, cache version and live assets, then test an authenticated quote and the selector/BOM flows with a staging customer or an approved non-production test context.

The new accessory rarity columns start blank so each saved amount retains the previous calculation. The migration reads the three legacy books and copies agreed values into the shared master. If there is no saved amount for a field, it uses the existing shipped ES workbook rate for that exact size and field. Existing family books remain available for rollback and audit. Only the shared master is edited by the new C-Channel panel. To revert the frontend, use the previous V5.01.08 build and retain the database additions while deciding how to reconcile any newly saved shared prices or rarity values.

### Read-only price comparison

```sql
with books(family, book) as (
  select 'ES', baseplate_costing from public.ks_app_settings where id = 'default'
  union all
  select 'ISO', iso_baseplate_costing from public.ks_app_settings where id = 'default'
  union all
  select 'HSC', costing from public.ks_hsc_baseplate_costing where id = 'default'
), entries as (
  select family, size, field,
    case when amount ~ '^[0-9]+(\.[0-9]+)?$' then amount::numeric end as saved
  from books
  cross join lateral jsonb_each(coalesce(book->'cChannels',book->'c_channels','{}')) as rows(size,fields)
  cross join lateral (values
    ('pricePerStock',coalesce(fields->>'pricePerStock',fields->>'price_per_stock')),
    ('labour',fields->>'labour'),
    ('misc',fields->>'misc')
  ) as amounts(field,amount)
)
select size, field, jsonb_object_agg(family,saved) filter (where saved is not null) as conflicting_saved_values
from entries group by size,field having count(distinct saved) > 1
order by size,field;
```

Reference: [Supabase database migration documentation](https://supabase.com/docs/guides/deployment/database-migrations).
