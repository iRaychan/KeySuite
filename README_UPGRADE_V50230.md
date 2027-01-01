# V5.02.30 local testing and upgrade

## Package and local tests

Use the V5.02.29 FULL archive with SHA-256 `0170b632c20e11d2e4ce8899b4fae5c5818075c64e1059befc8ba370506c5fdb`. Unpack it to a clean folder and overlay V5.02.30 UPGRADE with replacement enabled. The FULL archive is a complete alternative. Verify release hashes with `shasum -a 256 -c SHA256SUMS.txt`.

From the unpacked root, run `node tests/v50229-seal-descriptions.cjs`. With Playwright WebKit installed, run `node tests/v50228-browser.cjs`. Despite its historical filename, the WebKit test includes the V5.02.30 Product, Pricelist, KeyStock sorting, and export cases. It uses local synthetic browser data.

For the database suite, use PGlite 0.3.14 and run `node tests/v50230-db.cjs tests/fixtures/v50230-baseline.json`. The fixture includes read-only schema metadata and the installed V5.02.29 public product catalogue. Test tenant, prices, stock and accounts are synthetic. The suite applies the exact migration in memory, deliberately triggers a failure, then verifies successful application and replay rejection.

## Production sequence after separate approval

1. Check the published checksums. Confirm a restorable Supabase backup exists and record the current frontend release.
2. Run `preflight_v50230.sql` read-only and retain the output. The installed V5.02.29 migration should appear as `20261231132719`, with `functions_ok` and `constraints_ok` true, 63 HSC models and zero BPT/BMB models. Review any discrepancy before proceeding.
3. Apply only `20270101210000_v50230_bpt_bmb_hsc.sql` under the name `v50230_bpt_bmb_hsc` via the official Supabase migration endpoint. Keep the hosted ledger version assigned by the endpoint.
4. Run `verify_v50230.sql` read-only. Require a hosted V5.02.30 ledger row, all exact installed function and authority checks, 5 BPT and 27 BMB slots, the four HSC IDs, 43 Brand Mapping groups, and zero new source prices or rates. Compare the returned previous catalogue, mapping, RLS and trigger digests with the fresh preflight.
5. Complete the outstanding signed-in checks against an authorized isolated environment. Publish the release frontend after the database verification and release sign-off. Use the app's version label to verify that the new assets loaded. Run read-only production smoke checks under Owner and representative staff accounts.

For upgrade procedure background, see [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations).

## Rollback and recovery

- If the migration returns an error or times out, first check the hosted ledger and fresh read-only verification. The SQL is transactional. Verify the catalogue and definitions before deciding whether the endpoint should be retried.
- If the frontend must be rolled back after a successful migration, redeploy the verified V5.02.29 frontend as a separate approved action and pause entry against the new series. Retain the installed migration ledger and new data while a corrective forward migration is prepared.
- Before any database rollback, establish whether BPT/BMB or any of the four HSC IDs have prices, brand assignments, quotations, BOMs, serials, batches, transactions or historical references. Where references exist, preserve identities and use a reviewed forward correction. A data-removing rollback requires a separate reviewed plan.
- For an unused migration, prepare a guarded, separately approved compensating migration from the preflight definitions and constraints. Test it on a copy and keep both ledger entries. Never edit the hosted migration ledger to force a replay. Restore from backup only under an approved recovery plan that accounts for intervening transactions.
