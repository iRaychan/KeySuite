# V5.02.14 Phase 02 migration and rollback

## Before an approved staging migration

1. Use an isolated database with the approved V5.02.13 database objects and Stock Code interface installed. Confirm the project, ledger and exact prior function signatures. Verify backup and recovery separately for the target environment.
2. Confirm that Phase 01 BSI SQL was never applied. The target must have no BSI catalogue or commercial history from an earlier candidate. Stop if either exists.
3. Apply only `supabase/migrations/20261220190000_v50214_bsi_option_a.sql`. Its transaction checks the exact replacement anchors in the installed functions and stops on a mismatch. Keep a copy of the resulting migration record.
4. Verify the 53 models, 198 SKUs, initially unset source prices, role matrix and baseline quotation and Stock Code workflows before commercial use. Use test accounts and test records in the isolated environment. Confirm the existing app mirrors the cleaned BSI commercial document without exposing source fields.
5. Check the version and Phase 02 asset revision with a fresh browser session. Recheck BSI Stock, Product, Price List, Quotations, History and the recorded Costing Audit.

## Recovery

For an unused isolated installation, the transactional script `supabase/rollback_v50214_bsi_before_use.sql` verifies the absence of persistent BSI references, verifies installed function definitions and permissions, reverses the changes, and checks restoration. A refusal requires review. Keep the recorded migration history intact pending that review. Never clear references or disable safeguards to force the script through.

After receiving stock, assigning BSI authority or using any BSI commercial records, roll back the application to the approved V5.02.13 build and keep the BSI database objects and data. Before an application-only rollback, verify in staging that the older client can read the sanitized commercial lines and use its existing history and document functions. Keep the exact Phase 02 migration and backups for a future update.

Existing production users must not execute Stock Code migration `20261219064253` again.
