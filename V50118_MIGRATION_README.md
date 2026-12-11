# V5.01.18 database migration — staged upgrade instructions

**DO NOT run on production until separately approved.** Local tests only have been performed. Application requires migration for mixed receiving, reservation PO and grouped restore. The existing V5.01.17 database migration is its prerequisite.

## Deliverables
- `supabase/migrations/20261211113000_v50118_stock_workflows.sql` — single transactional forward migration, ordered after `20261211103000_v50117_spares_and_batch_numbers.sql`.
- `VERIFY_V50118.sql` — read-only verification.
- `ROLLBACK_V50118.sql` — guarded pre-use logical rollback (never a table drop/data reset).

## Preparation
1. Confirm the intended project and that *all* prior migrations, specifically V5.01.17, have already been applied. Do not run the historical catalogue seed/import or reset stock. Review the migration history and resolve any discrepancies before proceeding.
2. Take a verified database backup/point-in-time restore reference and snapshot separate aggregate/key counts for stock lots/positions, reservations, missing components, spare batches, movements, configurations and mapping records. Preserve any present production history. Test the procedure on an isolated staging copy first.
3. Pause stock transaction writes during the upgrade window; the SQL relies on the existing tenant transaction lock for operations. Retain the exact existing app package for fallback. Apply the one new migration using the approved migration mechanism and record version 20261211113000 only on successful commit. No seed required.

## Verify before app deployment
Run VERIFY_V50118.sql using authorized administration (read-only). Expect allocation_table, restore_function and retained_api non-null, po_column=true, all five exception_rows=0; RLS=true and authenticated direct_select/direct_insert=false on the allocation table. Compare captured pre/post aggregates: the migration does not change existing balances, reservations, removal snapshots or catalogue IDs. New PO column is null for prior rows, old invoices remain. The new state API marker is stock_workflows_version=v50118.

Deploy app only after verification and separate approval. Refresh to update cache asset revision 50118. On staged copies exercise exact spec link addition, partial and full spare/external restores, invoice and PO separation, mixed-row receipt, FIFO and highest eligible cost, permissions and history. Do not test by issuing, receiving, cancelling or restoring production stock.

## Rollback
If forward migration fails before commit, SQL's transaction rolls back. Inspect the error and do not mark it as applied. If candidate application verification fails before V5.01.18-specific activity, stop writes, take another snapshot, run the guarded ROLLBACK_V50118.sql and verify prior API behavior, then restore V5.01.17 static app files. Rollback intentionally retains new additive table/column and immutable receipts; it reverts the modified functions and API routing. Reconcile migration tracking with the administrator; a logical rollback is not deleting its applied migration history.

If the guard finds restoration allocations, non-null PO entries or enriched historical specification links, rollback **refuses**. Do not disable that guard, remove data, or restore the database to an old point over real transactions. Keep the new schema, pause affected workflow if needed, and prepare a forward fix. Database backup restoration is a separate disaster recovery decision requiring owner approval, not the normal upgrade procedure.
