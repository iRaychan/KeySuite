# V5.01.10 migration and rollback

This release is prepared for review. GitHub, hosted Supabase and production data were untouched. SQL behavior was exercised in an isolated in-memory PostgreSQL-compatible fixture.

## Upgrade

1. Keep the original V5.01.09 archive and a consistent pre-release database backup. Save the ES variant records from `ks_products_es` and the ES and ISO costing books from `ks_app_settings`. These targeted copies help recover individual values after later authorized edits.
2. In an authorized staging release, confirm that the V5.01.09 migration history is current. Apply `supabase/migrations/20261206135128_v50110_es_configuration_rarity.sql` before enabling the V5.01.10 ES editor. Overlay the UPGRADE package on the exact V5.01.09 source or install FULL into a clean folder.
3. Compare ES variant counts and all three currency values before and after migration. Verify positive, zero, and blank entries, and check that previously effective rarities are still used. Open the price editor as a full pricing maintainer and repeat with a restricted account.
4. Inspect each ES and ISO Baseplate book. Review each Motor/Engine fabrication rate difference and choose the intended shared value using the application's save confirmation. Record the values and approval together.
5. In staging, use a representative authorized customer and staff user to check HSC Quick Selection, ES price maintenance, the Engine costing audit, Pumpset and System quotation transfers, and both quotation PDF templates.

## Data impact

The transactional SQL migration adds a rarity key to ES variants where needed. It retains valid variant rarities and uses the previous effective model rarity as the fallback. Product IDs, configuration names and currency prices retain their existing values. The new row-save RPC locks the product before merging an edited currency and configuration rarity. It requires an authenticated session with full `manage_price_list` permission. The HSC, Engine and Baseplate write paths use the existing database schema.

ES and ISO fabrication values are consolidated when an authorized user saves a panel. This operation keeps the other panel's independent fabrication settings. Each legacy rate conflict retains its prior effective values until an authorized save resolves it. The actual production books were outside this local review.

## Rollback

1. Restore the V5.01.09 application archive. Verify the restored release and service worker on a fresh session; a stale cached app can otherwise continue to serve V5.01.10.
2. Keep the ES rarity keys if rolling back only application behavior. V5.01.09 reads model-level rarity and will use that value for all configurations. Individual rarity edits made in V5.01.10 remain stored for a future upgrade.
3. If removing the new database entry point is required, do so through a reviewed follow-up migration after restoring V5.01.09. The SQL is `drop function if exists public.keysuite_save_es_configurations_v50110(text, text, jsonb);` Existing clients do not need the new function.
4. If business approval calls for restoring prior ES variant or fabrication values, compare the saved pre-release records against current values and restore only approved fields in a transaction. Keep later authorized price changes where possible. Restoring the old application alone preserves any subsequently saved shared fabrication rates.
