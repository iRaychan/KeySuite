# Upgrade KeySuite V5.02.21 to V5.02.22

Use a clean V5.02.21 FULL package with SHA-256 `3a6cdb7b779a0231e320fe258aeeba88b22f82304cf7b0d192b4c78c3e5df3e4`. Extract the V5.02.22 UPGRADE ZIP on top of that copy, preserving paths and replacing the files listed in `MODIFIED_FILES_V50222.md`. The V5.02.22 FULL ZIP can be extracted directly into an empty directory. There are no intentional baseline file removals.

Verify downloads with `shasum -a 256 -c SHA256SUMS.txt` when all listed files are present. For a split FULL download, verify each part against the manifest and run:

```sh
cat KeySuite_V5.02.22_FULL.zip.part01 KeySuite_V5.02.22_FULL.zip.part02 KeySuite_V5.02.22_FULL.zip.part03 > KeySuite_V5.02.22_FULL.zip
shasum -a 256 KeySuite_V5.02.22_FULL.zip
unzip -t KeySuite_V5.02.22_FULL.zip
```

Serve the application from its normal local HTTP development host. Keep the local test instance pointed at an isolated, authorised V5.02.21 database if you want to test writes.

## Database prerequisites and procedure

1. Use an isolated database whose V5.02.21 schema already includes BFI-A and GWS, saved quotation cost protection, BHI/BSI and BRH migrations. Record a backup and the migration history.
2. Apply only `supabase/migrations/20261223121050_v50222_dp_and_mapped_stock.sql`. The migration verifies the definitions it extends and runs in a transaction. Apply once per target. A failed execution rolls back the transaction.
3. Run `supabase/verify_v50222.sql` as a migration administrator. Expect 14 DPV A, 29 DPV B, 1 DPHM and 1 DRV model. A fresh migration has zero DP prices and zero DP rates. Verify RLS and compare each patched function with its installed definition.
4. In the test tenant, assign DP series in Role Brand Assigned and allow those series in the test customer's Brand / Series Price Preference. Existing B.G.Reich assignments do not grant DP. Existing per-brand wildcard semantics still apply. Independent commercial prices and conversion factors can then be entered in DP Price List. Fixed selling prices use MYR. USD and RMB require their corresponding conversion factor and category source permissions.
5. Verify the exact DP SKU in Add Stock and Product, then compare enabled and disabled Stock source handling in the Costing Audit. Test both authorised and unauthorised accounts before any production decision.

## Rollback

Before business use, `supabase/rollback_v50222_before_use.sql` can restore the prior function definitions and remove the newly introduced empty catalogue and pricing tables. It refuses to run if DP prices, rates, stock, current or archived quotation evidence, or Assembly evidence exist, or if a later migration changed a patched function. The DP Brand ID and assignments are retained so a re-apply can reuse them. After DP business use, revert the application separately if necessary and keep the database records. Any database recovery after business use requires a data-preserving forward plan.

Production database writes and application publishing require separate approval. This package is **NOT READY FOR PRODUCTION**. See `ACCEPTANCE_V50222.md`.
