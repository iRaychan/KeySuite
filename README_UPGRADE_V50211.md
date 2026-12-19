# Upgrade from KeySuite V5.02.10 to V5.02.11

V5.02.11 is a local corrective candidate for Bugs 001, 003 and 004. Bug 002 remains pending. See the release review before handing the candidate to users.

1. Keep a copy of the existing V5.02.10 files and deployment-specific configuration. Verify that V5.02.10 is the starting version.
2. For the UPGRADE, overlay the files at the root of a copy of V5.02.10. Preserve the relative paths and environment-specific configuration. For the FULL archive, extract separately and use the correct target configuration.
3. **No new migration, database rollback SQL, seed, Edge Function deployment or credential change is required.** The candidate reuses the existing V5.02.10 `keysuite_quick_stock_v50210` function. If a target environment never received that prerequisite, stock will show as unavailable. Verify the prerequisite through the established migration history rather than replaying the historical files in the FULL archive.
4. Load the candidate and verify V5.02.11 after its service worker activates. Check Product stock and all five action positions, BGF motor and engine Assembly routing, Dashboard stock, and the Quick Stock Check summary.
5. To roll back the application, restore the saved V5.02.10 application files and their existing configuration and let its service worker take control. Existing database transactions and the V5.02.10 stock function do not require rollback.
