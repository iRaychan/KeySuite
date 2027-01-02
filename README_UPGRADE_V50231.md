# KeySuite V5.02.31 local testing and upgrade

The UPGRADE archive overlays the exact V5.02.30 FULL with SHA-256 409dd5ae44891d579d10a5fc894e19ba219ad578d63fa0e32f0dd731fc4740a8. Extract the v30 baseline in a separate directory, apply UPGRADE there and verify the package inventory. A fresh installation can start from the v31 FULL. Preserve the target environment configuration.

## Local tests

From the extracted release root, run these checks with the local dependencies on the Node module path. The database test uses PGlite 0.3.14 in an isolated database.

```sh
node tests/v50231-engineering.cjs
node tests/v50231-package-pricing.cjs
KEYSUITE_TEST_V50231=1 node tests/v50230-db.cjs tests/fixtures/v50230-baseline.json
```

The workbook reconciliation tool reads the six originals and creates a JSON test input. It needs OpenPyXL. With Playwright WebKit installed, use that input to test the packaged UI.

```sh
python3 tools/import_v50231.py /path/to/source-workbooks --output /tmp/keysuite-v50231-workbook-data.json
node tests/v50231-browser.cjs /tmp/keysuite-v50231-workbook-data.json
node tests/v50228-browser.cjs
```

## Production after acceptance and approval

1. Confirm staging acceptance and obtain separate approval for the V5.02.31 hosted migration.
2. Verify SHA256SUMS.txt and run the packaged preflight as a read-only query. Save its digests and confirm target_models is 0, all function/constraint checks pass and the expected V5.02.30 migration is present.
3. Apply the exact SQL through the official Supabase migration endpoint. Record the hosted version it assigns.
4. Run the packaged verification query. Confirm 461 models, 1,338 configurations, six seal size-group defaults and four new groups. Compare every prior-state digest against step 2.
5. Publish the verified frontend through the existing site release process after the backend checks pass. Smoke-test each product family under an Owner, a full B.G.Reich wildcard account and a restricted account.

[Supabase database migration guidance](https://supabase.com/docs/guides/deployment/database-migrations).

## Recovery

A SQL failure rolls back the migration transaction. Run preflight again and check the hosted ledger and zero target records before deciding whether a retry is appropriate.

For a frontend incident after a successful migration, restore the verified V5.02.30 frontend and keep the database records for investigation. Before considering a database reversal, take a fresh backup and inspect dependencies on the new catalogue and seal tables, especially receipts, positions, reservations, stock events, quotes, commercial mappings and source prices. A forward repair preserves the recorded identities. Any database reversal requires separate review, a tested recovery migration or point-in-time recovery plan, and approval before execution.
