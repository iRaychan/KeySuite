# Install V5.02.25 for local acceptance

1. Check `SHA256SUMS.txt`. Extract the FULL ZIP to a new directory, or extract the verified V5.02.24 FULL ZIP first and overlay V5.02.25 UPGRADE in that same clean directory. The two methods produce identical contents.
2. Use an isolated KeySuite database with the V5.02.24 schema. The recorded prerequisite is `v50224_bdx_catalogue` (hosted history used `20261226175725`). Preserve the existing database and frontend baseline before testing.
3. Apply only `supabase/migrations/20261228100000_v50225_horizontal_pumps.sql`. Bug 001 is a render-only change. Bug 002 needs a catalogue, supported phase rows, and tenant- and series-scoped price and currency settings. The migration adds those tables and extends the existing stock and commercial guards in one transaction.
4. Run `supabase/verify_v50225.sql` as the database operator. Expect 39 BGH base models and 75 phase rows plus one BGSH model and phase row.
5. Sign in with controlled test accounts. Assign B.G.Reich BGH, BGSH or wildcard scope where applicable, and use a suitable customer with the applicable price permissions and Category Pricing Rules. Enter authorized test prices or receive test stock before attempting a quote.

This candidate is for local approval. Use the scope and acceptance matrix in `ACCEPTANCE_V50225.md`.

## Recovery before business use

Stop writes to the test environment and restore the V5.02.24 frontend. Run `supabase/rollback_v50225_before_use.sql`. It checks for BGH/BGSH prices, rates, stock, quotations, archives, and Assembly records. It verifies the recorded function definitions and restores the V5.02.24 functions before removing the new schema objects. Reconcile migration history using the environment's established bookkeeping. If the script refuses because business records or later changes exist, retain the schema and correct forward, preserving those records.

## Reconstruct the FULL ZIP from parts

The numbered parts are byte slices in ascending order. Verify their SHA-256 checksums, then concatenate in this exact order:

```sh
cat KeySuite_V5.02.25_FULL.zip.part01 KeySuite_V5.02.25_FULL.zip.part02 KeySuite_V5.02.25_FULL.zip.part03 > KeySuite_V5.02.25_FULL.zip
shasum -a 256 -c SHA256SUMS.txt
unzip -tq KeySuite_V5.02.25_FULL.zip
```

See [Supabase local database migrations](https://supabase.com/docs/guides/local-development/database-migrations) for the local migration workflow.
