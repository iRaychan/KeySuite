# KeySuite V5.02.13 upgrade and rollback

This candidate upgrades **V5.02.12**. Verify the ZIP checksums and retain the installed version and its hosting configuration. UPGRADE overlays the V5.02.12 application root. FULL includes the application source and its historical SQL for reference. The acceptance report lists open release gates.

## Stock Code migration already applied in production

**Existing production users must not execute the Stock Code migration again.** Production project `skidqdixnnnuhvarekxp` recorded the migration as `20261219064253`. The stored SQL matches the original file and the installed database interface is verified. Both packages carry the same SQL under `supabase/migrations/20261219064253_v50212_stock_codes.sql`.

1. When overlaying UPGRADE on V5.02.12 or on an earlier V5.02.13 package, check the local `supabase/migrations` folder for `20261219110000_v50212_stock_codes.sql`. ZIP extraction leaves that old file in place. Compare it with the renamed file and remove the old local copy only if the files match byte-for-byte. Stop for review if they differ. Keep only the production-numbered file in the active migration folder.
2. For production, use the read-only checks below. The existing V5.02.12 application uses the same Stock Code RPC. Treat an unexpected schema or ledger result as a reconciliation issue.
3. For any separately approved new environment, inspect both migration versions and look for the Stock Code objects before considering application. If the original version is recorded or objects already exist under a different history entry, stop for reconciliation. Historical migration replay is outside this upgrade.
4. After separate application release authorization, use the overlay for the existing application host. Check the V5.02.13 version and refresh clients to acquire the new cache. Verify Quick Stock, Stock Code, pricing routes and historical quotation rendering.

```sql
select to_regprocedure('public.keysuite_quick_stock_v50210(text[])'),
       to_regclass('keystock.model_stock_codes'),
       to_regprocedure('public.keysuite_stock_codes_v50212(jsonb)');
select version, name
from supabase_migrations.schema_migrations
where version in ('20261219064253', '20261219110000')
order by version;
select c.relrowsecurity,
       has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_direct_read
from pg_class c where c.oid = to_regclass('keystock.model_stock_codes');
select has_function_privilege('authenticated', f.oid, 'EXECUTE') as authenticated_rpc,
       has_function_privilege('anon', f.oid, 'EXECUTE') as anonymous_rpc
from pg_proc f where f.oid = to_regprocedure('public.keysuite_stock_codes_v50212(jsonb)');
```

In production, expect a single row for `20261219064253` named `v50212_stock_codes`, RLS enabled, authenticated direct read denied, authenticated RPC allowed and anonymous RPC denied. The RPC enforces tenant and role checks.

## Rollback

Restore V5.02.12 application assets and configuration for an application rollback. The additive Stock Code objects can stay installed. If database removal is separately approved, export assigned codes first. Use the unchanged `supabase/rollback_v50212_stock_codes.sql` under the established change workflow and verify the existing Quick Stock RPC and stock ledger remain usable.
