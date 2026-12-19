# KeySuite V5.02.12 upgrade and rollback

> This is the historical V5.02.12 guide. In the V5.02.13 distribution, the Stock Code migration is carried under its verified production version `20261219064253`. Existing production users must not execute either version again. See `README_UPGRADE_V50213.md`.

This review candidate targets V5.02.11. Keep a copy of the current application and its deployment configuration. Check the acceptance report before promoting the candidate. Production requires separate approval.

1. Verify the release ZIP checksums. For an existing V5.02.11 installation, overlay UPGRADE at the application root. FULL contains the full source tree, including historical migrations for reference.
2. For Stock Codes, verify the existing KeyStock ledger and `public.keysuite_quick_stock_v50210(text[])`. Use the current guide for the production migration status and checks for any separately approved target.
3. Verify the version and refresh the application to load the V5.02.12 cache. Check model stock, a regular pump sale, a bare-pump calculation and a saved historical quotation in the target environment.

## Migration verification

The migration creates `keystock.model_stock_codes` and `public.keysuite_stock_codes_v50212(jsonb)`. The existing stock ledger, functions, permissions and data remain in place. The table has a tenant/model primary key, RLS enabled, and no direct authenticated or anonymous grants. The endpoint uses the existing tenant context, stock-view and Dropdown Management permissions.

Use these read-only catalogue checks after an approved migration:

```sql
select to_regclass('keystock.model_stock_codes'),
       to_regprocedure('public.keysuite_stock_codes_v50212(jsonb)');
select c.relrowsecurity,
       has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_direct_read
from pg_class c
where c.oid = 'keystock.model_stock_codes'::regclass;
select has_function_privilege('authenticated','public.keysuite_stock_codes_v50212(jsonb)','EXECUTE'),
       has_function_privilege('anon','public.keysuite_stock_codes_v50212(jsonb)','EXECUTE');
```

Expected permission results are RLS true, authenticated direct read false, authenticated RPC true and anonymous RPC false. In an authorized verification environment, test two models sharing a code, clear one, compare stock totals before and after, and confirm restricted accounts cannot write.

## Rollback

Restore the V5.02.11 web assets to roll back the application. The additive code table may be retained during a frontend rollback. If database removal is separately approved, export `keystock.model_stock_codes` first because dropping it removes assigned codes. Run `supabase/rollback_v50212_stock_codes.sql` through the established workflow, record the rollback against the migration ledger, then verify both objects are absent and the existing stock RPC and ledger still work. The local test exercises this rollback and compares the ledger before and after.
