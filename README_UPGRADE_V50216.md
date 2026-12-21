# KeySuite V5.02.17 package — Phase 003 Bugs 002 and 003

The UPGRADE ZIP is an exact overlay for the V5.02.16 package, deployed as Bug 001 commit `ff882d12de774728f094503c783bb123d75e1547`. FULL contains the complete tree. Application version stays V5.02.15.

## Local testing

1. Use an isolated database or use the synthetic SQL fixture. The SQL fixture uses the existing `development-v50201/tests` ledger harness. Set `KEYSTOCK_TEST_FIXTURES` to that directory and `NODE_PATH` to its installed modules, then run `node tests/verify-bhi-bsi-pump-stock.cjs` from this candidate.
2. With local Playwright WebKit and PGlite available, run `tests/verify-v50216-pricelist-links.cjs` and `tests/verify-bhi-browser.cjs` with Node. The tests accept `BHI_PLAYWRIGHT` and `BHI_PGLITE` module paths.
3. For owner testing, serve the candidate against a migrated local database with synthetic records. Receive 10 units of BSI 10-3T at a known unit cost, try the approved commercial selections, then issue one unit. Each selection should show 9. Verify a distinct BSIN SKU and BHI in the same way. See the verification report for cases still pending.

## Production upgrade after separate approval

1. Verify the current Pages commit and Supabase project `skidqdixnnnuhvarekxp`. Confirm a maintenance window and recovery point. Recheck that BHI and BSI have no stock configurations or legacy linked groups and mappings. If records have appeared, stop for a separate data review.
2. Export the definitions, OIDs, owners, ACLs and configuration settings for `keystock.catalog()`, `keystock.catalogue_before_v50215_bhi()`, `keystock.bhi_configuration_guard()` and `keystock.bsi_configuration_guard()`. Use `pg_get_functiondef(oid)` for each definition. Retain the export securely with the preflight reconciliation.
3. Apply only `20261221230000_v50215_bhi_bsi_pump_stock_identity.sql`. It checks the installed function bodies and privileges, locks the affected configuration tables while checking for legacy records and replaces four functions in place. Verify the ledger and catalogue counts of 35/41 BHI and 46/53 per BSI material.
4. Overlay the UPGRADE ZIP and deploy the application during the same window. The old receiving UI submits seal codes; the new database expects material and phase. Reload the site and verify Dropdown Management, Add Stock and stock-based pricing before reopening receiving.
5. The retained optional `20261221223000_v50215_nonserialised_stock_out_void.sql` is separate. Apply it only with explicit authorization for that stock-void fix. It is outside this release's migration list.

## Rollback

If the migration fails, stop and confirm its transaction rolled back. Before any BHI or BSI stock configurations exist under the new rules, an approved rollback can restore the four exported definitions in one transaction under the same table locks and empty-configuration checks. Check the restored function bodies, owners, ACLs and catalogue counts, then redeploy the baseline UI. The full rollback procedure has not been rehearsed. If any BHI or BSI stock has been received, preserve all configurations and events. Keep the compatible application and database pair until an approved forward correction is ready.
