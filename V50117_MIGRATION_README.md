# V5.01.17 — database migration and rollback

**Review only. Do not execute against production until separate explicit authorization.** The candidate requires an additive migration after the V5.01.16 cancellation migration. No production DB was accessed or altered for this build.

## Migration files

* `supabase/migrations/20261211103000_v50117_spares_and_batch_numbers.sql`
* `VERIFY_V50117.sql` — read-only reconciliation
* `ROLLBACK_V50117.sql` — optional guarded API-only rollback, retaining records and numbering

## Preflight in staging

1. Confirm the exact V5.01.16 schema is installed, including `20261211030000_v50116_position_cancellation.sql`, and that `keystock.api(text,jsonb)`, `parts_v105`, `missing_components_v105`, `incomplete_units_v105`, `lots`, `positions`, `stock_events` and `stock_requests` exist.
2. Take and verify a recoverable PostgreSQL backup or snapshot; capture counts and balances by tenant, lot and position (including reservations and incomplete units), existing receipt costs/suppliers/locations and audit event counts. Do not export business data into a public place.
3. Check the historical dates and per-company/day count before migration:

```sql
with d as (
  select company_id,coalesce(received_on,(fifo_at at time zone 'Asia/Kuala_Lumpur')::date) batch_date
  from keystock.lots
)
select company_id,batch_date,count(*) from d
group by company_id,batch_date
having count(*)>999 or batch_date<date '2000-01-01' or batch_date>=date '2100-01-01';
```

Expected: zero rows. If not, pause and request a business decision about numbering; do not renumber or truncate historical dates. The new migration deliberately refuses overflow or out-of-range dates.

4. Pause inventory writes during the maintenance window to avoid establishing a snapshot while ongoing receipts change counts. Confirm that you're connected to the intended **staging** database.

## Apply

Use the project's normal Supabase migration process against staging, selecting only the new dated migration (apply baseline migrations first if absent). The file uses a single transaction, locks lot insertion during deterministic backfill, and calls schema reload at commit. If any dependency, overflow, or validation fails, abort and investigate; do not force completion. It is rerunnable for the same schema and does not renumber existing assigned lots.

Then execute `VERIFY_V50117.sql` as the database operator:

* Schema objects exist; duplicate, invalid, unreconciled or sequence-gap exception queries return zero rows.
* All three new tables have RLS enabled and authenticated direct table SELECT/INSERT privileges false.
* Compare preflight sums and identities; migration itself cannot change pump quantities/costs/suppliers/locations or stock events; only `lots.batch_no` is populated. New spare tables initially empty.

Deploy matching staging frontend assets only after schema verification. Open KeyStock with an authorized test user: check numbers, automatic batch fields, purchase/sale/repair, incompatible specification rejection and nonnegative counts. Test valid and unauthorized roles; test simultaneous receipts with two genuinely independent database connections. Verify representative historical quotations unchanged. Recheck all stock totals, price visibility, reservations and cannibalisation.

## Rollback

**Preferred:** pause stock writes, revert just the frontend assets to the exact V5.01.16 release and keep the additive V5.01.17 database schema and RPC active. This preserves permanent numbers, sequence high-water marks, and retained-donor checks. V5.01.16 cannot display/manage independent spare stock; suspend spare management and use a forward fix or the reviewed V5.01.17 frontend to reconcile. Do not reverse movements with manual SQL. Normal pump transactions continue through the delegated baseline API.

**Optional database API rollback, only BEFORE any new spare movements:** with stock writes paused, execute `ROLLBACK_V50117.sql`. It intentionally aborts if any loose receipt or spare movement exists, even if balance is now zero. It restores delegation to the earlier API without dropping tables, columns, permanent numbers, or sequence history. Reapply the migration to re-enable the feature; the verified backfill skips assigned rows.

If spare activity exists, keep the new API; using the old API directly could make independently disposed retained donor stock appear available again. Reconcile by a reviewed forward migration. Never delete or decrement the numbering sequence or remove historical receipt numbers. A full database restore could lose later movements; use it only under separately approved disaster recovery with a reconciled point-in-time plan.

## Isolated verification

The migration, verification SQL, guarded rollback and reapplication were run against an embedded PostgreSQL-compatible PGlite test fixture only. Actual Supabase instance privileges, migration history/grants and simultaneous independent connections require staging qualification; production remains untouched.
