# V5.01.13 upgrade and rollback

This build is for local review. Review the known missing hydraulic and catalogue approval inputs in the release notes.

## Upgrade

1. Preserve the existing V5.01.12 frontend and environment configuration. Confirm that the destination runs V5.01.12 and has the V5.00.87 quotation-history summary projection and the V5.01.12 KV catalogue data.
2. On an isolated staging database, apply `supabase/migrations/20261208091108_v50113_quotation_delete_by_id.sql`. The migration creates two quotation history indexes and two RPCs. It has no catalogue seed or data reset. Use only the V5.01.13 migration against an existing database. Earlier SQL files are bundled for source history.
3. Verify projection coverage and exercise Owner, delegated Staff and denied Staff on disposable quotations. Check an original together with multiple revisions. Confirm the exact row is removed and an occupied running number stays occupied.
4. Overlay the UPGRADE ZIP at the root of an intact, matching V5.01.12 release, or use the FULL ZIP for a clean checkout with the existing environment restored. The application uses the new delete RPC once the frontend is updated. Validate the new release in staging before any production approval.

## Rollback

1. Restore the exact prior frontend and force a reload of the earlier asset version.
2. Run `ROLLBACK_V50113_QUOTATION_DELETE.sql` against the environment that received the new migration if the new RPCs and indexes need removal. The historical V5.01.12 endpoint was left in place.
3. The rollback removes only the new database objects. Any deletion authorized and completed through the workflow is permanent subject to your existing backup and recovery process. Do not reset migration history or overwrite business data.
