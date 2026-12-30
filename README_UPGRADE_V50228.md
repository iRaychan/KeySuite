# V5.02.28 upgrade and rollback

Baseline: V5.02.27 FULL, SHA-256 `bd5fc0365af1206884be7e71739bc1d1dd1269171850d564fb378dc85d096a89`, and hosted migration `20261229170541_v50227_slk_and_c6_retirement` over the corrected V5.02.26 migrations.

## Already applied to production

Production already has the corrected V5.02.28 base migration (`20261230153059_v50228_complete_pumps_and_valuation`) and the Bug 001 export-label migration (`20261230163416_stock_valuation_export_model`). Do not replay either migration on that project. The updated frontend consumes the new export label and retains the existing workbook format.

## Local and staging

1. Check `SHA256SUMS.txt`. Extract the FULL archive into a clean folder, or overlay UPGRADE on a copy of the matching V5.02.27 FULL. Use `python3 -m http.server` bound to localhost for a static preview. Keep staging configuration and credentials separate.
2. Use `tests/v50228-browser.cjs` with Playwright WebKit and a writable sample output directory. Use `tests/v50228-safari-export.html` in native Safari to repeat the filename check.
3. On an isolated V5.02.27 database, apply the base migration first and `supabase/migrations/20261230233000_stock_valuation_export_model.sql` second. Use synthetic stock and authorised test accounts. Exercise each Product and Pricelist family, a BSS MA and T cost/quote, and the receipt-to-return lifecycle. Check both the wildcard and a restricted account and compare Series, Supplier and All exports under the same session scope.
4. `tests/v50228-db.cjs` uses PGlite 0.3.14 and a read-only metadata fixture as its first argument. The fixture has a `functions` list with `signature,ddl,acl` and a `columns` list with `nspname,relname,attname,typ`; obtain these from `pg_proc`, `pg_get_functiondef`, and `pg_attribute` for the objects described in the database change inventory and the report's ledger inputs. It requires no production business rows.

## Base migration sequence for an environment still on V5.02.27

1. Capture a production backup and retain the V5.02.27 site package. Schedule the database change and the user-managed frontend publication together. Run `preflight_v50228.sql` read-only and confirm all guarded signatures, the correction ledger, the receipt status and the existing configuration counts.
2. On separate approval, submit the entire packaged `20261230210000_v50228_complete_pumps_and_valuation.sql` as one migration to the KeySuite project. Compare its SHA-256 to the manifest before submission. A failed check aborts the transaction. Keep the migration version assigned by Supabase.
3. Run `verify_v50228.sql`. Confirm 14 installed definitions and unchanged owners and ACLs, all 41 variants, correct RLS, and zero initial source prices and rates. Compare the actual published frontend version. Verify an authenticated Owner/wildcard sees all 41 in Product, Pricelist, KeyStock and Quick Stock. Repeat scope checks with an existing authorised restricted test account and compare live Series/Supplier export totals read-only.
4. Run the Bug 001 forward migration only with separate approval. It deliberately changes the reporting function body relative to the base snapshot, so `verify_v50228.sql` will subsequently report a body mismatch for `keystock.reporting_v50205(text)`. Its grants and owner remain unchanged. Verify all three Excel export modes with the matching frontend.

## Safe rollback

- If the migration refuses a prerequisite, resolve the drift before any frontend publication. The transaction is atomic.
- If a finished rollout must be interrupted, publish the archived V5.02.27 frontend and stop use of the newly introduced series. The V5.02.28 database still serves the older `summary` report, with cost gated by permission. Preserve inventory and commercial history.
- A database rollback requires separate approval and a new guarded forward migration. Assess stock events and configurations, receipts, pricing, reservations, saved quotation and assembly sources, and any downstream references first. Keep the new catalogue and identity helpers in place when these records exist so older transaction history stays resolvable.
- If no new series have been used and a full return is authorised, restore the audited `previous_ddl` definitions from the private snapshot, verify ACLs and owners, remove only the 41 new configuration seeds and 23 model seeds after locking and checking for dependencies, then restore the checked V5.02.27 constraints. Verify the original receipt-status and C6 guard again. Retain the migration ledger and the audit snapshot. Avoid restoring the entire database over intervening business writes.
