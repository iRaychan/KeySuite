# V5.02.21 upgrade and rollback

## Local acceptance sequence

1. Verify `SHA256SUMS.txt`. The authoritative V5.02.20 FULL ZIP has SHA-256 `b484dd244fa7002bd3118073f2704d74a0eaf6e419143cafee668926a1fc69ef`.
2. Extract the V5.02.20 FULL ZIP into a clean test directory. Overlay the V5.02.21 UPGRADE ZIP at the same root, or extract V5.02.21 FULL into a separate directory. Preserve environment-specific configuration.
3. In an isolated database with the V5.02.20 prerequisites, apply only `20261222225820_v50221_gws_bfia_catalogue.sql`. Required installed functions include the V5.01.20 stock catalogue order, V5.02.05 Stock Summary, V5.02.10 Quick Stock Check, V5.02.15 BHI/BSI stock identity, V5.02.18 saved quotation cost protection and V5.02.19 BRH. Production ledger anchors checked locally against the hosted definitions include BRH at `20261222140832`, saved quotation cost at `20261222113432` and BHI/BSI identity at `20261221170256`. The migration checks the installed function signatures and bodies inside a transaction. A changed anchor aborts the migration. Investigate any drift before retrying.
4. Serve the app against the isolated database. Confirm V5.02.21 in the sidebar and footer. Check GWS models across receiving and Stock Check, then test BFI-A with a permitted staff account and customer. Source prices and foreign currency factors start blank. Use synthetic entries for testing.
5. If you later approve production rollout, back up the live database, rerun the GWS reference checks, apply the single new migration, then publish the approved application through the existing Pages workflow. Check read-only catalogue counts, role access and selling-price evidence before allowing receiving or selling with the new release.

## Rollback

Restore the retained V5.02.20 application tree into a clean directory and refresh the local test-origin cache. New BFI-A commercial and stock records require an application-only rollback with the database retained pending reconciliation. The included SQL is a pre-use rollback. It checks for BFI-A dependencies in prices, rates, catalogue settings, stock and commercial documents and checks that the functions still match the installed definitions. It refuses rollback after those business records are present or when schema drift is detected. It does not remove GWS source rows or transactions. If GWS has been received, retain the database and use application-only rollback until the operational effect of restoring the old receiving rules is reviewed.

## Reconstructing the FULL ZIP

The FULL download also has three byte-for-byte parts of at most 30 MiB. Keep all three in the same directory. Verify each part against `SHA256SUMS.txt`, then concatenate `KeySuite_V5.02.21_FULL.zip.part01`, `.part02` and `.part03`, in that order, to a new file named `KeySuite_V5.02.21_FULL.zip`. On macOS or Linux, use:

```sh
cat KeySuite_V5.02.21_FULL.zip.part01 KeySuite_V5.02.21_FULL.zip.part02 KeySuite_V5.02.21_FULL.zip.part03 > KeySuite_V5.02.21_FULL.zip
shasum -a 256 KeySuite_V5.02.21_FULL.zip
```

Compare the resulting digest with the FULL ZIP entry in `SHA256SUMS.txt` before extracting.
