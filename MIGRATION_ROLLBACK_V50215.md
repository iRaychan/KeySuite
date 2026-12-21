# V5.02.15 database recovery

The four migrations and their matching before-use rollback scripts use transactions. Verify the actual ledger and database state after a failed or interrupted operation. A successful earlier migration in the sequence can remain installed when a later one fails.

For an authorized before-use recovery, execute only the matching scripts for successfully installed components, in reverse order:

1. `supabase/rollback_v50215_stock_movement_void_before_use.sql`
2. `supabase/rollback_v50215_bhi_commercial_before_use.sql`
3. `supabase/rollback_v50215_bhi_catalogue_before_use.sql`
4. `supabase/rollback_v50215_bsi_seal_matrix_before_use.sql`

Stock movement recovery refuses to remove void or reversal history after use. BHI recovery preserves commercial data, staff/customer assignments, quotation evidence, and stock records, and verifies restored Option A function definitions and permissions. BSI seal recovery refuses if a new option has persistent stock, pricing, or quotation references. The original BSI combinations and adjustments are retained.

If persistent records exist, preserve the migrated database. Assess application fallback separately and retain a version capable of displaying and respecting the new records. A V5.02.14 client can lack BHI and void-status UI, so application fallback after use needs explicit compatibility review before reopening staff access. Never delete records or bypass guards to force rollback.
