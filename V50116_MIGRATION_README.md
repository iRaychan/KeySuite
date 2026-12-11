# KeySuite V5.01.16 — Supabase migration and rollback

**Local review candidate. No production migration has been performed.** This release requires one new migration; no catalogue seed, auth configuration change, Edge Function deployment, data reset, opening balance adjustment or historical quotation rewrite is required.

## Upgrade sequence (only after separate production authorization)

1. Confirm target project and current schema are V5.01.15; take an authorized verified database backup/snapshot, retain the V5.01.15 FULL application archive and identify a maintenance window. Ensure all prerequisite V5.01.15 migrations were actually applied.
2. Run `VERIFY_V50116.sql` read-only and archive its output. Verify operator, tenant, RLS and existing cancellation RPC; the migration-prior routine must not exist on the initial V5.01.15 schema.
3. In an isolated database first, apply `supabase/migrations/20261211030000_v50116_position_cancellation.sql`. It executes a single transaction and reloads the PostgREST schema. Do not apply the entire historical migrations directory indiscriminately.
4. Run the same verification and the included isolated tests on the staging environment. Check role/tenant boundaries, concurrent requests, serials, accurate configuration costing and read-only preflight. No real batch cancellation is necessary for deployment verification.
5. Following approval, apply the same migration once to production, verify grants and read-only state, then install the application upgrade atomically. Refresh browser/service-worker cache and verify V5.01.16. Do not invoke a cancellation against real inventory as a smoke test.

## Function and security changes

- `keystock.cancel_batch_v50115(text,jsonb)`: reconciles selected position ledger and correction history; checks current quantity/revision, expected model balances, active reservations/serial holds, incomplete and legacy component shortages and serial consistency; records remaining quantity as a write-off audit event and retains original rows.
- `keystock.api(text,jsonb)`: new read-only `cancel_batch_preview` action, same role/tenant gate and company advisory transaction lock. Existing implementation renamed to private `keystock.api_v50116_prior`. All other actions delegate, and caller-provided preview flags cannot bypass commit logic.
- `public.keysuite_stock_v100(text,jsonb)`: SQL invoker wrapper recreated to target current API. Existing authenticated API access remains; anon cannot execute and direct helpers remain private.
- No table, column, RLS policy, price-selection formula or FIFO method is changed.

## Rollback

1. Pause stock edits during rollback. Save a verified backup and capture the current migration and application versions. Reinstall the baseline V5.01.15 FULL static application.
2. Execute `ROLLBACK_V50116.sql` as authorized database administrator; this restores the exact original V5.01.15 cancellation and API routine definitions, removes only the newly introduced private wrapper, restores grants and reloads PostgREST. It does **not** reverse stock movements.
3. Verify `VERIFY_V50116.sql` (the V50116 prior is now absent), tenant/role boundaries and read-only stock state. The V5.01.15 cancellation limitation returns by design.
4. If actual stock had been cancelled after upgrading, any authorized stock restoration must be an individually reconciled, recorded compensating transaction. Never delete audit events, increase quantities directly, or restore a database snapshot over later business transactions as a routine rollback.

The rollback/re-application sequence has passed in the isolated PostgreSQL-compatible test fixture with every existing event and stock balance preserved. Multi-connection production/staging qualification remains pending.
