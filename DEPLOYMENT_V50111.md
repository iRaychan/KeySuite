# KeySuite V5.01.11 upgrade and rollback

## Upgrade after approval

1. Keep the exact V5.01.10 application archive, existing configuration and a consistent database backup under your normal release process.
2. Verify that the installation reports V5.01.10 and has its existing Supabase migrations. V5.01.11 adds no migration. The FULL archive retains prior migration history, including the V5.01.10 ES rarity migration. Do not rerun applied migrations when upgrading.
3. Extract FULL into an empty release directory, or overlay UPGRADE at the root of a copy of the exact V5.01.10 installation. The UPGRADE contains changed and new files, with no file removals.
4. Smoke-test using assigned staging customers and accounts. Follow the regression report. Verify the application title, version badge and refreshed service-worker assets report V5.01.11. Review the still-unverified cases before production approval.
5. Deploy to the approved destination only after sign-off. This build does not initialize or backfill customer price preferences.

## Rollback

1. Restore the exact V5.01.10 application from the saved release or switch hosting back to its previous application revision.
2. Reload in a fresh browser session and verify the V5.01.10 version badge. Clear the site cache if the old service worker continues to serve V5.01.11.
3. Keep the existing database, customer / staff assignments, quotations, stock and price books. No V5.01.11 database rollback is required. Saved manifold descriptions and user edits are quotation snapshots.
