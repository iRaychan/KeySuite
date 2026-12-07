# KeySuite V5.01.12 upgrade and rollback

## Upgrade after approval

1. Record the V5.01.11 deployment revision and archive its application and configuration. Take a consistent database backup under the existing release process.
2. Stage FULL in a fresh release directory or overlay UPGRADE onto a clean copy of the supplied V5.01.11 build. Review the [regression report](REGRESSION_V50112.md) and the hydraulic limits in the [workbook comparison](KV_WORKBOOK_COMPARISON_V50112.md).
3. Apply only `supabase/migrations/20261207163322_v50112_kv_catalogue.sql` to the approved staging project first. This migration uses the existing `ks_products_kv` table and its V5.00.63 price and rarity columns. It inserts missing identities and skips conflicts. Verify all 19 target IDs and names; investigate any pre-existing conflict before release. Historic migrations in FULL belong to earlier releases.
4. Verify KV series access with existing authorized and denied users. Confirm the 19 entries in Product, Price List and KeyStock. Test one saved material price and rarity, reload, and verify its Quotation and Assembly behavior in staging. Confirm that KV 100 and the two added KV 20 entries display Curve data pending.
5. After approval, apply the same migration to production and publish the V5.01.12 frontend through the existing hosting workflow. Confirm the site and fresh browser sessions show V5.01.12. Recheck the CHC C6 duty at 32 m³/h and 48 m and both quotation templates.

The release changes no Edge Function behavior and introduces no schema or access-policy change. The database migration does not add stock batches, prices, permission grants or customer preference ticks. See [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations).

## Rollback

Restore the saved V5.01.11 frontend revision and confirm that a fresh session shows the earlier service-worker cache and version. Retain inserted KV catalogue rows and any later linked prices, receipts, mappings or quotations. The previous version can read the existing KV table; its Product catalogue will display the earlier build's model set. There is no automated delete migration. If the catalogue additions must be removed after production use, review dependencies and obtain approval for a separate database rollback.
