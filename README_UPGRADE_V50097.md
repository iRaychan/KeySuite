# KeySuite V5.00.97 staging upgrade

Use the FULL archive for a fresh staging copy. Use the UPGRADE archive over a verified V5.00.96 installation. The upgrade manifest lists the files to overlay and their SHA-256 hashes.

1. Back up the existing staging files and verify the ZIP against the accompanying checksum.
2. Extract the archive with its directory structure intact. For an overlay, keep all other V5.00.96 files.
3. Reload KeySuite and confirm V5.00.97, KeyStock V1.05, CHC C4 database 261129-V1.5 and CR database 261129-V1.1. If the installed web app still shows its previous version, close its old tabs and reopen it so the new service worker can activate.
4. In staging, check Stock History Filter, a CHC C4 custom-motor datasheet, and CR 32-6 with 10 HP selected.

This release requires no SQL migration, data seed or Edge Function deployment. Both engineering workbooks are included under source. Fourteen CR models retain catalogue-only motor selection because the workbook does not supply a compatible original HP/kW/stool entry.
