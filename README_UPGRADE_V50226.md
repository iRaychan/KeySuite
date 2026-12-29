# KeySuite V5.02.26 local candidate

The upgrade is based on the exact V5.02.25 FULL archive, SHA-256
`ab48483be2ae5d32950b9bd4bfce4eb262c5e3243416f7692e51bd733c0d7185`.

1. Verify the archive with `shasum -a 256 -c SHA256SUMS.txt` and check the ZIP with `unzip -t`.
2. Extract the V5.02.25 FULL into a new directory. Overlay the V5.02.26 UPGRADE ZIP with replacement enabled. The modified file inventory lists the changed paths. The overlay requires no file removal.
3. For a separately authorised deployment, take a restorable backup and rehearse both migrations against a staging database with the installed V5.02.25 schema. Run `supabase/preflight_v50226.sql`. The production migration history observed during investigation recorded V5.02.25 as `20261228152218`. Use its name and installed function definitions to verify that prerequisite.
4. Stop if the preflight shows legacy BGSH items, configurations, or movements. Verify the physical material with the inventory owner before any reclassification. Capture the pricing, multiplier, code, and assignment counts for comparison.
5. Apply `20261229100000_v50226_pump_catalogue.sql` followed by `20261229100100_v50226_receipt_status.sql` in the existing migration workflow. Run `supabase/verify_v50226.sql` and complete the authenticated checks in the acceptance report before publishing the application.

To reconstruct a split FULL ZIP, concatenate the parts in numeric order using
`cat KeySuite_V5.02.26_FULL.zip.part01 KeySuite_V5.02.26_FULL.zip.part02 KeySuite_V5.02.26_FULL.zip.part03 > KeySuite_V5.02.26_FULL.zip`.
Verify the resulting FULL checksum and run `unzip -t KeySuite_V5.02.26_FULL.zip`.

## Rollback

Before applying either migration, preserve the V5.02.25 build and take a database backup. Keep new-series activity disabled until migration verification is complete. If a migration fails, its surrounding transaction rolls back. If the catalogue migration has committed and the receipt-status migration fails, keep the application on the baseline while resolving the second migration.

Before any V5.02.26 commercial or stock use, restore the verified pre-release database backup in a controlled recovery window if a full rollback is necessary. Verify tenant assignments, stock, and receipts against the preflight before resuming. If any post-backup transaction has been written, a snapshot rewind would discard it. Retain the database, freeze affected write paths during incident handling, and prepare a forward correction that preserves both new and existing records. A V5.02.25 frontend alone cannot operate the amended BGCH or five new catalogue series against the V5.02.26 schema.
