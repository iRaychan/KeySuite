# Upgrade V5.02.14 Phase 02 Option A to V5.02.15 Phase 01

Use the final V5.02.14 Phase 02 Option A application as the baseline. Extract the UPGRADE ZIP over a copy at the application root. Alternatively, extract the FULL ZIP into a clean directory. Preserve the repository's existing Pages workflow. The modified-files manifest and checksums identify the candidate used for verification.

This is a local release candidate. A separately authorized database change is required before putting the application live. The four new SQL files are independent of historical replay and run in this order:

1. `supabase/migrations/20261221170000_v50215_bsi_seal_matrix.sql`
2. `supabase/migrations/20261221173000_v50215_bhi_catalogue.sql`
3. `supabase/migrations/20261221174000_v50215_bhi_commercial.sql`
4. `supabase/migrations/20261221175000_v50215_stock_movement_void.sql`

The production baseline already contains Stock Code `20261219064253` and BSI Option A `20261220184047`. The Option A file is named `20261220190000_v50214_bsi_option_a.sql`. **Do not rerun either installed migration or run all migration files from the FULL archive.** The new wrappers check the installed Option A definitions before making changes.

After authorized database and application rollout, check Product, Pricelist, exact stock configuration, a saved quotation and PDF, and a controlled stock reversal. Delete Stock Movement defaults to Owner only. The owner can grant it to staff who also have the original movement authority. New BHI source prices and seal adjustments require authorized entry before source-based quotations.

Use the separate [recovery instructions](MIGRATION_ROLLBACK_V50215.md). The [acceptance report](KeySuite_V5.02.15_ACCEPTANCE.md) identifies local fixture coverage and pending hosted checks.
