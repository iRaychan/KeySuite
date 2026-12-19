# KeySuite V5.02.13 upgrade and rollback

The final corrective UPGRADE overlays the existing **V5.02.13-testing** branch. FULL includes the complete application source and its historical SQL for reference. Follow `TESTING_BRANCH_V50213.md` and `MODIFIED_FILES_V50213.txt` for the existing PR #3 workflow. Retain a copy of the current deployment and configuration.

## Stock Code migration already applied in production

**Existing production users must not execute the Stock Code migration again.** Production project `skidqdixnnnuhvarekxp` recorded the migration as `20261219064253`. The stored SQL matches the original file and the installed database interface is verified. The existing testing branch and FULL carry the same SQL under `supabase/migrations/20261219064253_v50212_stock_codes.sql`. The final corrective UPGRADE contains no migration files.

1. Confirm the testing branch migration folder retains `20261219064253_v50212_stock_codes.sql` and excludes `20261219110000_v50212_stock_codes.sql`. This was verified at the branch head recorded in the testing guide.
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

For a rollback of the corrective package, restore the pre-update V5.02.13 application files and documents listed in the modified-file list, and remove its two added documents. Restore the matching `index.html` and `sw.js` together, then confirm the browser loads the restored asset revision. If rolling back a later public deployment, restore the last accepted application artifact and hosting configuration. The installed Stock Code database objects continue to support V5.02.12 and V5.02.13. The database rollback script is retained separately from application rollback.
