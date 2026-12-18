# KeySuite V5.02.10 upgrade and rollback

## Install into staging

1. Confirm the starting application is V5.02.09. Back up its complete file tree, deployment-specific `config.js`, and existing database.
2. With the UPGRADE ZIP, overlay files at the root of that tree and preserve all relative paths. With the FULL ZIP, extract to a separate directory and use the target environment’s approved configuration. The upgrade inventory contains every added or updated file.
3. Make the availability migration available in the staging database using the separate instructions below. The existing quotation JSON stores item delivery and fabrication without new tables or columns.
4. Reload the application and confirm V5.02.10. Allow the service worker to activate the new cache. Confirm the target user’s existing Quote, Product, and KeyStock permissions, then run the acceptance checks in the release review.

## Stock read migration

`supabase/migrations/20261218190000_v50210_stock_check.sql` introduces `public.keysuite_quick_stock_v50210(text[])`. The optional series list narrows the results for Product and Quotation. Without a filter, Quick Stock Check can search all stock series authorized by the existing KeyStock view permission.

The function reads `keystock.catalog()`, items, configurations, groups, options, positions, allocations, and incomplete units. It adds no table fields or indexes and writes no stock, pricing, customer, or quotation records. Execution is granted to authenticated accounts. The function checks the session, tenant, approved account status, and existing KeyStock view permission.

Before applying, record configuration-level Total, Reserve, Not Complete, and On Hand for representative in-stock, reserved, incomplete, zero and unlinked items. Record relevant ledger values and movement counts. Confirm earlier migrations through the V5.02.09 baseline are present. Execute this migration only on the approved staging connection and confirm schema reload.

After applying, compare both stock screens against the recorded quantities and values. Test a denied user, an allowed user, and another tenant. Confirm movement counts and ledger values are unchanged. Test opening the popup during an unsaved quotation and adding or changing delivery without creating a stock movement. Unavailable stock information is displayed until the endpoint becomes available. Production execution requires explicit authorization.

## Roll back

1. Restore the backed-up V5.02.09 application tree and its approved configuration. Reload until the restored version is visible.
2. If the staging migration was applied, run `supabase/rollback_v50210_stock_check.sql` on the same database to remove the read API.
3. Recheck the sampled KeyStock quantities, movement counts, authorization and saved quotations. Keep newer quotation JSON intact. V5.02.09 predates the new item controls and does not render their generated delivery or fabrication in newly generated PDFs. Use the previously issued PDF or V5.02.10 when reproducing a quotation with those commitments.

## Local verification

Use Node.js with Playwright 1.61 or later and `@electric-sql/pglite` 0.3.14. Set `KEYSUITE_CHROMIUM` to the Chrome, Edge or Chromium binary when required. `KEYSUITE_BASELINE` points to a clean extracted V5.02.09 FULL tree. With `KEYSUITE_EVIDENCE` set to a writable directory, the browser test also uses `pdftotext` to check the generated PDF.

```sh
node tests/v50210-browser.cjs
node tests/v50210-loading.cjs
node tests/v50210-stock-reporting.cjs
KEYSUITE_TEST_BROWSER=chromium node tests/v50208-browser.cjs
node tests/v50093-db.cjs
node tests/v50205-stock-reporting.cjs
```

See the release review for verified results, staging dependencies, and the System delivery decision.
