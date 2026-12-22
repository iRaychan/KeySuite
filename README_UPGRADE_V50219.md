# Upgrade to KeySuite V5.02.19

The UPGRADE archive overlays the authoritative KeySuite V5.02.18 FULL ZIP. Its SHA-256 is `88dd94acf3cc9862923891412061fa387c952290fdf0f20bdd552545a65dd1e1`.

1. In the download directory, run `shasum -a 256 -c SHA256SUMS.txt`. Extract FULL into a new directory, or extract the V5.02.18 FULL ZIP and overlay the V5.02.19 UPGRADE contents. The package verifier compares every extracted file by content.
2. For local acceptance, serve the extracted files from localhost and use an isolated database. The historical quotation test uses the existing V5.02.18 saved-cost migration and its original permissions.
3. Before any separately authorized production release, capture a recovery point, verify the V5.02.18 saved-cost functions and BHI/BSI baseline, and run the BRH migration against the same installed schema in an isolated database. The release contains one new migration, `supabase/migrations/20261222121626_v50219_brh_catalogue.sql`. The prior migrations carried in FULL are baseline files. Apply only the new migration and then deploy the matching frontend.
4. Configure BRH Category and customer price access under the existing permission workflows. Enter actual BRH source prices and the independent USD and RMB rates where applicable. Blank foreign rates make that source unavailable. MYR uses factor 1. Blank prices are unpriced, and missing rarity defaults to Many.
5. In a fresh browser session verify V5.02.19 in the sidebar and footer, then check the BRH model count, all scoped roles, one stock receipt in isolation, Quick Stock Check, and a saved quotation with Costing and the commercial PDF.

## Database rollback

Prefer rolling back the frontend to the known V5.02.18 deployment once BRH has been used. This preserves BRH pricing, stock and historical documents for recovery.

The supplied `supabase/rollback_v50219_brh_before_use.sql` restores only the functions touched by this release and removes its unused schema. It refuses to run after BRH source prices, rates or stock records exist, or if a patched function changed. First verify that no BRH quotation, customer price preference or pricing category rule has been saved. Rehearse before use in isolation. Coordinate migration-ledger changes with Supabase when rolling back a hosted migration. No older stock or costing migration needs to be rerun.
