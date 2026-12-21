# V5.02.15 Phase 02 database change and recovery

The production ledger was read before preparing this change. It contains the four Phase 01 migrations under Supabase ledger versions 20261221135957, 20261221140005, 20261221140606 and 20261221140634. This includes the corrected BHI commercial migration. Treat the historical SQL in the FULL archive as retained source history. The UPGRADE contains only one new migration under supabase/migrations.

- Apply supabase/migrations/20261221220000_v50215_independent_stock_out_void.sql once, after separate approval. It checks the installed Phase 01 function source and privileges, replaces the dependency condition inside a transaction, then checks identity, ownership, permissions and security context. The migration does not change stock or quotation records.
- If the migration errors, verify its transaction rolled back and inspect the exact function state and ledger entry before any retry.
- To restore the previous rule after separate approval, use supabase/rollback_v50215_independent_stock_out_void.sql. It verifies the expected Phase 02 function before restoring and verifying the Phase 01 definition. It preserves all stock movements, completed voids, stock balances and audit records. Do not reverse a completed stock correction by deleting its reversal or audit trail.
- Recover the application independently by restoring the Phase 01 site files or deployment. Keep the production ledger intact. If the Phase 02 rule is later reapplied after a rollback, record it as a new approved migration rather than editing the existing ledger.
