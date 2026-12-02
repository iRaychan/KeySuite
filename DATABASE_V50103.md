# V5.01.03 database validation and rollback

## Apply and validate in shared staging

1. Start with the V5.01.02 frontend and the V5.01.01 commercial-scope schema, including its Live Price-key projection. Verify the existing customer pricing guards, policies and Staff functions are installed. Take a recoverable backup of customer rows, commercial settings, contacts, Staff profiles and quotes before deployment.
2. Apply only [20261202162139_v50103_customer_identity_staff_retirement.sql](supabase/migrations/20261202162139_v50103_customer_identity_staff_retirement.sql). The historical V5.01.01 files are prerequisites, not pending migrations on the existing KeySuite production project. The new migration uses a stored computed column and adds an index. Plan for the associated customer-table lock when choosing an approved migration window.
3. Run [validation SQL](supabase/validate_v50103.sql). Compare row counts and customer/account references against the pre-change snapshot. In an isolated tenant, confirm one company selection with all authorized contacts for Owner and assigned contacts for Staff. Try a same-identity insert with the same assignee and a legitimate different-registration namesake.
4. Test preview and cancel, unauthorized confirmation, a changed confirmation, and mixed Live/Fixed deletion using copies. Compare rates, brand margins, price preference, fuel and price under the same product inputs before and after. Confirm the customer and quotation IDs remain present. Archived customer records should appear in the preview when linked.
5. For Keylargo only, review and separately approve the [contact reconciliation](CUSTOMER_RECONCILIATION_V50103.md). In staging, compare the before and after values and run the guarded contact script again to verify repeatability. Publish the matching V5.01.03 frontend only once the database and acceptance checks pass.

## Rollback

If a linked profile has already been retired, keep the new database constraint and customer pricing snapshots in place during a frontend rollback. The old schema cannot represent detached Fixed pricing. The older frontend does not offer the new deletion flow. Use a verified backup and an approved record-level recovery if deleted profiles or removed links must be restored.

Before retirement, [the schema rollback SQL](supabase/rollback_v50103_before_use.sql) removes the added fields and RPCs and restores the baseline constraint. It refuses if detached Fixed records exist. The optional contact script is separate from schema rollback. If reversal is needed, restore only the two reviewed arrays from the pre-change snapshot after checking for newer edits.

The migration uses an invoker RPC over a privileged function in the existing non-exposed Staff schema. Execution is restricted to authenticated users and the function independently checks Auth identity, tenant, active Owner status and Staff permissions. The existing customer RLS and foreign key remain in force. Run the Supabase security and performance advisors on staging before production approval.
