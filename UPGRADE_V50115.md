# KeySuite V5.01.15 — UPGRADE instructions

**Review candidate only — not approved for production deployment.**

- Exact supported source: the supplied `KeySuite_V5.01.14.003_FULL.zip`, SHA-256 `338f74fc43701bcf48e518ac1a8943ded837a600a80ba76a5538405781224f48`. Do not use an earlier V5.01.14 or V5.01.13 installation. The source archive's old standalone VERSION.txt was stale; its active RELEASE.json and runtime identified 5.01.14.003.
- The UPGRADE ZIP is a path-for-path overlay on that source. No file paths need removing. It includes new migration, tests and documentation; original unchanged assets are deliberately omitted.
- FULL contains the complete same candidate tree; use it when an exact baseline cannot be established. Do not overwrite a live deployment merely by unpacking either ZIP.

## Safe staging sequence

1. Review the release notes, test matrix, known incomplete items, and database instructions. Make a clean staging copy of the verified baseline; keep the original ZIP and source tree unchanged.
2. Take a restorable staging database backup. Verify that schema and all baseline migrations, authenticated access, storage, auth and RPC functions match the baseline. Check that migration is not already applied. Do not seed stock or copy live personal data into an insecure environment.
3. Overlay this UPGRADE ZIP on the staging source (or unpack FULL into a new directory). Preserve relative paths. Compare with FULL using the package verification report.
4. Have an authorized database administrator apply ONLY the supplied new versioned migration to that baseline staging database, once; follow `V50115_MIGRATION_README.md` and `VERIFY_V50115.sql`.
5. Serve the staged app against that isolated schema. Clear stale service-worker/cache assets if necessary; verify release 5.01.15 and asset revision 50115. Keep authenticated staging credentials separate.
6. Run the documented fixture tests and the remaining authenticated acceptance tests in the test report. In particular, validate all roles, actual customer preference/brand access, actual source prices, cross-device Product and Selection routes, and simultaneous ledger requests. Verify the Critical Group suboption workflow on actual staging data, including independent entries, zero-count options and missing-component mappings.
7. Do not publish to GitHub, apply a production migration, or deploy without separate approval and completion of the outstanding acceptance requirements.

No changed Edge Function binaries or hydraulic-data files are required for this overlay. Keep any site-specific secrets and deployment configuration outside the extracted archives.
