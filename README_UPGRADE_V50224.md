# Install KeySuite V5.02.24 locally

Verify the release and baseline files against `SHA256SUMS.txt` and `BASELINE_SHA256_V50224.txt`. Extract FULL into a new directory, or extract the V5.02.23 FULL archive first and overlay the V5.02.24 UPGRADE archive into that same clean directory. Both methods reproduce the same file contents. The three numbered FULL parts can be concatenated in numeric order. See `PACKAGE_VERIFICATION_V50224.md`.

## Isolated database

Use an isolated Supabase or PostgreSQL test environment with the KeySuite V5.02.23 schema and controlled test accounts. The required V5.02.23 migration is `v50223_dp_stock_and_complete_pumps`; the hosted KeySuite history records that baseline as `20261224124356`. The V5.02.24 SQL checks for the expected installed function definitions inside a single transaction.

1. Back up the test environment and retain the V5.02.23 frontend.
2. Apply only `supabase/migrations/20261227100000_v50224_bdx_catalogue.sql`. Preserve the migration record using the environment's existing workflow.
3. Run `supabase/verify_v50224.sql` as the database operator. Confirm 20 base models, 17 single-phase and 20 three-phase configurations and the expected RLS settings.
4. Use a B.G.Reich BDX or B.G.Reich wildcard test account and assign BDX to the test customer’s price preferences. Configure BDX Category Pricing Rules, then enter authorised test prices/rates or receive test stock before attempting to quote. USD/RMB require configured rates. Check unrestricted, explicitly restricted, and other-company test users before approval.

V5.02.24 is for local acceptance. Complete signed-in commercial and stock workflow testing before deciding whether to deploy.

## Rollback

Before BDX business use, put the test environment in maintenance mode, restore the V5.02.23 frontend, and run `supabase/rollback_v50224_before_use.sql`. It restores the recorded V5.02.23 function definitions, then drops only the BDX objects. It refuses when it detects BDX business records or altered function definitions. It does not reconcile the hosted migration record; use the project's normal bookkeeping procedure. If BDX business records exist, retain the migration and plan a forward correction that preserves evidence and historical prices.
