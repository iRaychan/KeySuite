# V5.02.27 local testing and production upgrade

## Local

1. Use the V5.02.26 FULL archive with SHA-256 `c15a8eca3ad7e64d825e7a4e99ebf9fc8e01ad76f879a3d48792abb65c089c83`. Extract it into a clean directory and overlay the UPGRADE ZIP. The FULL ZIP is the same candidate as a standalone archive.
2. Start locally on an isolated database or synthetic fixture. Run `node tests/v50227-browser.cjs` from the extracted root with Playwright and its WebKit installed. The existing `tests/v50226-browser.cjs` and `tests/verify-v50220-quick-stock.cjs --webkit` cover the affected baseline.
3. On a staging copy of the corrected V5.02.26 database, run the read-only preflight, then the exact V5.02.27 migration file and post-migration verification. In the signed-in application, check SLK Product/Pricelist/costing/assembly/quotation/PDF and run synthetic KeyStock receipt-to-return transactions. Repeat visibility and protected-cost checks under a restricted account. Check CHCN filtering in native Safari and confirm the C6 model is absent in each active route while C4 still has its distinct identity.

## Production, after separate approval and staging acceptance

1. Record the previous frontend revision and a verified restorable DB recovery point. Run `supabase/preflight_v50227.sql` read-only. Require the hosted V5.02.26 corrective migration, 13 function definitions with zero drift, the expected catalogue counts, 25 C6 CHC 45 models, and zero active stock, reservations and incomplete stock for `CHC_G2:CHCP0316`. Stop for owner review if active inventory appears.
2. Submit the checked-in `supabase/migrations/20261230100000_v50227_slk_and_c6_retirement.sql` in full. Compare the exact submitted file digest with the manifest and record the actual hosted migration ID. Do not replay the V5.02.26 seed, receipt, or corrective scripts.
3. Run `supabase/verify_v50227.sql`. Inspect all 12 installed function definitions against the stored fingerprints. Verify catalogue counts, variant IDs, ACLs, RLS and receipt status. Publish the matching frontend separately through the owner's GitHub workflow. Repeat the read-only signed-in stock and catalogue checks. Coordinate the existing Telegram Edge Function separately if that standalone engineering route is used, because its bundled C6 catalogue will change only when that function is released.

## Recovery

The migration is transactional. If a guard fails, the database remains at the preflight state. Resolve the specific drift or inventory blocker before retrying. If a problem is found after commit, hold the frontend rollout and prefer a guarded forward correction using the captured `previous_ddl`. Reverting only the frontend can expose stale C6 engineering or Product choices against the repaired database.

For a coordinated release reversal, first determine whether post-migration stock, prices, assignments or quotations reference SLK and whether there were other production writes. Keep such records and history intact. Do not rewind a live database with post-recovery-point writes. A production point-in-time restore is an owner-approved last resort only after proving no intervening writes would be lost and validating the recovery point in isolation.
