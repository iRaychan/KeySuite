# V5.02.01 migration and rollback

The database archive is for staging and review. Bug 008 and end-to-end staging acceptance are still open.

1. Check the target project migration history and RPC definitions. Production read-only inspection found `v50200_es_catalogue` applied, and no `v50120_catalogue_order` history entry or matching public RPC. On another target, verify both facts before choosing the scripts.
2. Take and test a restorable database backup. Record keyed rows and counts for ES commercial variants, ISO price overrides, shared sorting, stock positions, lots, reservations, allocations, serials, movements, quotations and BOM. Secure the reconciliation snapshots as production records.
3. On staging, apply `20261212091022_v50120_catalogue_order.sql` if the migration and RPC are absent. Then apply `20261214143000_v50201_es_and_stock.sql`. The latter expects V5.02.00's ES commercial migration and V5.01.18's stock API chain.
4. Run the verification SQL and repeat the staged acceptance flows with representative permissions. Compare the pre/post record snapshots. An SO catalogue on its own should leave the stock ledger and existing commercial values intact. Confirm active ISO choices exclude BR and historic BR records remain accessible.
5. Before a production deployment, obtain separate authorization and repeat staging checks against the exact deployment package.

For an error before a migration commits, use PostgreSQL's transaction rollback and investigate the failing check. If staging fails after commit, restore the pre-upgrade backup to the staging environment and restore the V5.02.00 frontend from its archive.

If production were upgraded but no subsequent transactions, price edits or master-data writes occurred, use the tested pre-upgrade restore point under a maintenance window and restore the associated frontend. Verify that the restored database, deployed function version and frontend correspond to the same release.

After activity on the upgraded version, use a forward repair or reconcile the post-upgrade records on a restored copy before selecting a recovery path. Dropping the new catalogue or editing stock history to simulate a rollback can lose legitimate receipts, serial occurrences, price edits and audit history. Preserve the changed records and their IDs through recovery.
