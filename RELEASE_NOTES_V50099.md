# KeySuite V5.00.99 staging preview

This build is based on the V5.00.98 Duty Spacing Fix archive. KeyStock stays at V1.05. The duty spacing source file is byte-for-byte identical to the supplied baseline.

## Private Messages

The dashboard requested the messenger context as soon as its script loaded. If Supabase authentication was still starting, the launcher returned an empty context and retained its resolved promise. Later openings could keep using the empty employee list even after the messaging transport authenticated. Directory RPC failures also became empty arrays on the cached campus context path.

The messenger now requests the directory for the authenticated session on open and retries when an open panel receives the authentication-ready event. The app shows loading, retrieval failure, empty company directory and empty search results separately. Direct and group selection share the same eligible employee list. The browser panel keeps the employee ID and display name for each result. Existing membership and conversation policies continue to control message access.

## Staff Management

Add and Edit Staff now place one left-aligned label and one aligned control on each row. Numeric amounts align right. Staff Brand / Series preferences use the existing Customer preference cards and catalogue. Configuration requires an Owner or an Admin with the existing Staff edit or add permission. A previously unconfigured profile keeps a null preference. Saving an empty configured selection explicitly selects zero series.

## Hybrid pricing status

V5.00.98 Staff profiles are stored in `keysuite_staff.profiles`. Customer creation writes the customer record and the legacy pricing flow independently reads the customer category, pricing settings, brand margins and commercial preferences. No Staff relationship is resolved there. Browser costing also consumes internal inputs and builds detailed cost snapshots. Passing Staff values through that path would expose the protected inputs to Staff users.

This preview implements Staff preference configuration and persistence. The secure shared selling-price service, customer linkage, Live and Fixed modes, conversion and restoration, and end-to-end inheritance remain pending. Staff preferences recorded in this preview are configuration only. The Staff Management staging notice still describes the current customer and quotation behavior.

Existing profiles require Owner review because the prior Staff schema contains no reliable commercial series selection. The role's assignment is a maximum permission and does not establish commercial intent. Apply the same distinction during customer recovery.

## Staging migration and rollback

1. Restore a disposable V5.00.98 test database that includes the V5.00.95 Staff profile migration. Verify the linked project is the isolated environment before running any migration.
2. Apply only `supabase/migrations/20261201071354_v50099_pricing_profile_foundation.sql` to that test database. It adds the nullable Staff preference column and a versioned RPC. Existing customer records, quotation history and messaging data are outside this migration.
3. Open the V5.00.99 preview. With a test Owner, configure a Staff profile, save, and reopen it. Verify that a test User is denied access to the Staff management RPC and private profile table.
4. For rollback, restore the V5.00.98 Duty Spacing Fix frontend, then run `supabase/rollback_v50099_staff_preferences.sql` on that staging database. The rollback removes the preview RPC and retains saved preferences and historical Staff audit entries for a later release.

The customer recovery SQL under `supabase/verification/` runs in a read-only transaction. Supply an explicit company ID via psql. Its output is for review. A separate write migration would require verified evidence for each customer and a completed secure pricing flow.

## Modified files

- Release shell and version: `RELEASE.json`, `release-version.js`, `manifest.json`, `index.html`, `sw.js`
- Messaging: `keyhq-launcher.js`, `keyhq-social.js`, `keyhq-messenger.js`, `keyhq/campus/chat.js`
- Staff: `staff-v50095.js`, `release-v50089.css`, `v40001-customer-brand-settings.js`
- Database: the Staff preference migration, the rollback script and the read-only recovery query listed above
- Verification: `tests/v50095-staff.cjs`, `tests/v50099-browser.cjs`, `tests/v50099-messaging-db.cjs`, `VERIFICATION_V50099.md`

The internal recovery report is delivered separately from the application archives.
