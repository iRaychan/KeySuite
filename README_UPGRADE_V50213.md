# KeySuite V5.02.13 upgrade and rollback

This candidate upgrades **V5.02.12**. Verify the ZIP checksums and retain the installed version and its hosting configuration. UPGRADE overlays the V5.02.12 application root. FULL includes the application source and its historical SQL for reference. The acceptance report lists open release gates.

## Stock Code migration for a future approved release

The code and migration were introduced in V5.02.12. Read-only checks against production project `skidqdixnnnuhvarekxp` found the existing Quick Stock RPC and no Stock Code table, RPC, or migration history entry. Repeat those checks immediately before any future authorized execution. Resolve an authenticated tracked migration channel and confirm backup and recovery availability before execution.

1. Confirm the target and its existing Quick Stock and KeyStock dependencies. Confirm no Stock Code objects or migration history entry already exist. If schema and history disagree, stop for reconciliation.
2. Through the authorized migration channel, apply **only** `supabase/migrations/20261219110000_v50212_stock_codes.sql`. Historical migrations are excluded from the upgrade path. Preserve the existing migration ledger.
3. Verify the table, RLS, grants and RPC before publishing V5.02.13. The additive schema also supports the V5.02.12 application. Use a safe authorized test workflow for staff roles and tenant isolation.
4. After separate release authorization, use the overlay for the existing application host. Check the V5.02.13 version and refresh clients to acquire the new cache. Verify Quick Stock, Stock Code, pricing routes and historical quotation rendering.

```sql
select to_regprocedure('public.keysuite_quick_stock_v50210(text[])'),
       to_regclass('keystock.model_stock_codes'),
       to_regprocedure('public.keysuite_stock_codes_v50212(jsonb)');
select exists(select 1 from supabase_migrations.schema_migrations
              where version = '20261219110000') as stock_code_migration_recorded;
select c.relrowsecurity,
       has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_direct_read
from pg_class c where c.oid = to_regclass('keystock.model_stock_codes');
select has_function_privilege('authenticated', f.oid, 'EXECUTE') as authenticated_rpc,
       has_function_privilege('anon', f.oid, 'EXECUTE') as anonymous_rpc
from pg_proc f where f.oid = to_regprocedure('public.keysuite_stock_codes_v50212(jsonb)');
```

After migration, expect RLS enabled, authenticated direct read denied, authenticated RPC allowed and anonymous RPC denied. The RPC enforces tenant and role checks.

## Rollback

Restore V5.02.12 application assets and configuration for an application rollback. The additive Stock Code objects can stay installed. If database removal is separately approved, export assigned codes first. Use the unchanged `supabase/rollback_v50212_stock_codes.sql` under the established change workflow and verify the existing Quick Stock RPC and stock ledger remain usable.
