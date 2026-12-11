# Upgrade V5.01.16 → V5.01.17

Use only the exact submitted V5.01.16 FULL build. Preserve environment-specific configuration and all database data.

1. Verify ZIP SHA-256 and baseline. Keep a complete copy of the installed V5.01.16 assets.
2. Read migration/rollback instructions and obtain separate approval before applying anything to production.
3. In isolated staging, apply the single included Phase 003 database migration and execute the read-only verification script.
4. Overlay the contents of `KeySuite_V5.01.17_UPGRADE.zip` onto a clean copy of the baseline, preserving directory paths. Alternatively extract `KeySuite_V5.01.17_FULL.zip` into a new staging location. Keep deployed environment credentials separately protected.
5. Verify `VERSION.txt`, sidebar/auth label, `RELEASE.json`, manifest and service-worker revision show 5.01.17. Use a clean browser session for the first check; use the native zoom controls normally, without resetting user zoom as a workaround.
6. Run the regression checks, especially Safari native zoom, independent spare inventory, permanent numbering, and existing product/quote flows.
7. Obtain explicit acceptance before GitHub upload or production migration/deployment. If rollback is needed, follow `V50117_MIGRATION_README.md`; do not drop records or reset KeyStock.

The UPGRADE contains every changed/new path; overlay verification compares all files by SHA-256 against FULL. No source files have been deleted.
