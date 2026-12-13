# V5.02.00 migration and rollback

The review build starts from the supplied V5.01.19 FULL archive with SHA-256 `f0e55218883d3c3bb53bc864869c84fdca19eeea45fd941460fa6ee61b9a42ef`. Apply the SQL only after separate production authorization, engineering acceptance and successful recovery rehearsal.

1. Inspect migration history and confirm the target has the complete V5.01.19 chain and the ES table shape shown by `VERIFY_V50200.sql`. Confirm target application and database revisions correspond. Check for conflicts with the new ES IDs and pre-existing work on the two H models.
2. Pause application writes for the maintenance window. Capture the SQL verification output and a database backup with the platform's authorized backup workflow. Verify it by restoring into a disposable project. Keep the original application archive and deployment configuration. Store backup material and connection credentials securely.
3. Rehearse on the restored database. Apply the migrations below in order using the normal migration runner. The catalogue-order migration uses the database migration history for one-time application. The ES migration can be reapplied and leaves previously saved DS prices and rarity intact.
4. Rerun the verification SQL immediately. All old IDs, model names, rarity values and existing configuration digests should match. Expect one DS entry per ES model and only the previously absent H model IDs to be added. Check exact configuration availability and the original stock, BOM, reservation, movement and quotation digests before resuming writes.

## Migration files

- `supabase/migrations/20261212091022_v50120_catalogue_order.sql` introduces shared ordering and catalogue-derived receiving. It reuses the V5.01.19 database catalogue and exact receipt validation.
- `supabase/migrations/20261214100000_v50200_es_catalogue.sql` appends the DS commercial key and creates the two H SKUs only when their exact models are absent. It creates no inventory or BOM rows.

## Rollback

Before any new application writes, restore the verified backup and the V5.01.19 application together, then rerun the baseline verification. The backup includes pre-existing ES and KeyStock contents and migration history. Do not reset individual tables.

After any new application writes, take a fresh backup before recovery. Use the V5.01.19 application assets for incident containment and keep the additive records and catalogue bridges. Do not delete order preferences, new variant rows or DS configurations with dependent pricing, stock, batches, reservations, quotations or BOM data. Rehearse point-in-time restoration and plan how to replay intervening writes before restoring production. Keep the original and incident snapshots until reconciliation is complete.
