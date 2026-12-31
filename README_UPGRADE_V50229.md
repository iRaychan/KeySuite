# V5.02.29 local testing, migration and rollback

Baseline: corrected V5.02.28 FULL archive, SHA-256 49864cb41d5f962da26a3554f6d3d16e3077a8a29f7b98aff551f875e9b3d627. Extract FULL to a clean directory or overlay UPGRADE onto a copy of this exact baseline. Check SHA256SUMS.txt.

## Local and staging

1. Use a local HTTP server and isolated test accounts. Apply the corrected V5.02.28 catalogue and export-label baseline before this forward migration.
2. Run node tests/v50229-seal-descriptions.cjs and node tests/v50228-browser.cjs (Playwright WebKit). Use an isolated authenticated test environment for OEM Cost, Assembly, Quotation, PDF and stock transactions.
3. The database entry point is node tests/v50228-db.cjs <v28-metadata-fixture.json> <v29-oem-fixture.json> using PGlite 0.3.14. Use function and column metadata only. The first fixture contains the V5.02.28 test harness baseline including the installed horizontal variant validator. The second contains functions (signature, ddl, acl for the OEM registry and save RPC), and constraints (name, detail and definition for the three changed horizontal constraints). Tests compile migrations with function-body validation enabled, use synthetic business rows and test rollback.

## Production after separate approval

1. Confirm the target project and backup. Run supabase/preflight_v50229.sql read-only. Expect all 18 fingerprints to pass and both hosted baseline versions 20261230153059 and 20261230163416 to be present. Retain the original function and constraint definitions and record the configuration and mapping digests. V5.02.28 prerequisite SQL is already applied to this production project.
2. Submit only the exact checksummed supabase/migrations/20261231210000_v50229_brand_mapping_bwd.sql via the official endpoint. Record the assigned hosted version. Direct SQL requires separate approval.
3. Run supabase/verify_v50229.sql. Check 13 function bodies, all three BWD slots, initially zero BWD prices/rates, 41 eligible mapping groups, matching old-data digests, preserved RLS, the valuation report and receipt status. Complete the matching frontend's authenticated acceptance in staging before authorizing production.

## Rollback

- A failed migration is transactional. Before retrying, check the ledger and configuration and mapping digests.
- If the frontend must be rolled back after a successful migration, use the prior V5.02.28 package. Retain BWD identities once stock, prices, assignments, mappings, assemblies or quotations reference them.
- Database rollback requires separate approval and a guarded forward migration prepared from the preserved definitions. Remove the three exact slots/model records only if BWD is unused and dependency checks pass. Restore constraints only after those checks. Preserve migration history and intervening business writes.
