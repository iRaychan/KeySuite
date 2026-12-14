# V5.02.02 database migration and rollback

Prerequisite: the V5.01.20 catalogue order and V5.02.01 ES and stock migrations are already applied.

1. Apply `20261214150000_v50202_preferences_and_components.sql` in the approved environment as one transaction.
2. Run `VERIFY_V50202.sql` and test the existing stock and preference workflows using isolated records.
3. Upload the V5.02.02 web build after migration verification.

The migration extends the existing display-settings check constraint. Ownership policies continue to govern preference rows. Existing movements and inventory rows are not rewritten. The single-component payload is accepted for V5.02.01 clients.

For a web rollback, restore the V5.02.01 frontend first. To reverse the database behavior, replace only `keystock.cannibalise_v105(text,uuid,jsonb,date)` from migration `20261210144500_v50115_corrective_candidate.sql` and the `keystock.api(text,jsonb)` function body from `20261214143000_v50201_es_and_stock.sql`, using `CREATE OR REPLACE FUNCTION` inside a single transaction. Preserve the current owners, function grants and schema settings. Do not rerun either old migration. Keep the widened preferences constraint so saved ISO and Velocity preferences remain valid. Keep all recorded movements, parts, reservation updates and preferences. Any incorrect inventory movement requires a separate audited correction.
