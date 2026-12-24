# KeySuite V5.02.23 local release

Use V5.02.22 FULL as the upgrade baseline. Its SHA-256 is recorded in `BASELINE_SHA256_V50223.txt`. Unzip V5.02.22 FULL into a clean release directory and unpack V5.02.23 UPGRADE over it. V5.02.23 FULL can also be unpacked directly into a clean directory. Use `SHA256SUMS.txt` and `PACKAGE_VERIFICATION_V50223.md` to verify the release files.

```sh
unzip -q KeySuite_V5.02.22_FULL.zip -d KeySuite-V5.02.23
unzip -oq KeySuite_V5.02.23_UPGRADE.zip -d KeySuite-V5.02.23
```

For the split FULL archive, keep all three parts in one folder. Run the following commands there. The first verifies the available split parts. The second reconstructs the archive. The third verifies the complete archive against the published digest.

```sh
awk '$2 ~ /\.part0[123]$/ {print}' SHA256SUMS.txt | shasum -a 256 -c -
cat KeySuite_V5.02.23_FULL.zip.part01 KeySuite_V5.02.23_FULL.zip.part02 KeySuite_V5.02.23_FULL.zip.part03 > KeySuite_V5.02.23_FULL.zip
awk '$2 == "KeySuite_V5.02.23_FULL.zip" {print}' SHA256SUMS.txt | shasum -a 256 -c -
unzip -tq KeySuite_V5.02.23_FULL.zip
```

## Supabase

This release requires the V5.02.22 database migration `v50222_dp_and_mapped_stock` (recorded as `20261223123525` on the inspected hosted project). Apply only `supabase/migrations/20261224120000_v50223_dp_stock_and_complete_pumps.sql` on a verified V5.02.22 staging database first. Apply it once and run `supabase/verify_v50223.sql`. The migration adds the two new catalogue rows, corrects the existing active DP identity in place, aligns stock costing with exact mapped availability, and extends the BHI/BSI assembly and quotation guards. It checks the installed function definitions and aborts if old DPVF 6/2B has a physical stock record or configuration.

The workbook price column is empty. Preserve any existing DP price and rarity on the corrected ID. Price settings can be entered through the existing role-gated Pricelist. For HU2, enter a price for the complete system.

Before deploying the frontend, verify signed-in owner, allowed staff, denied staff, cross-company and customer preference behavior in staging. Check HU2 quantities of one and two sets, one-unit stock movement, saved assembly and quotation reopening, copy and revision, and generated PDF alignment. Verify a mapped ES row with both stock-covered and unpriced lots, without changing existing balances. Also verify the BFI comparison route against the unchanged pricing rules.

## Rollback

Retain a backup and the previous frontend package. If no V5.02.23 business records have been created, use `supabase/rollback_v50223_before_use.sql` in a maintenance window and restore the V5.02.22 frontend. The rollback verifies the installed function definitions and refuses to run if it finds new DP stock, prices or commercial records, or BHI/BSI BOMs that require the new guards. After use, retain the migrated schema and correct forward with a reconciled plan. Keep the hosted migration history consistent with the operator’s standard migration workflow.

This is a local candidate. Review the acceptance and regression reports before approving production changes.
