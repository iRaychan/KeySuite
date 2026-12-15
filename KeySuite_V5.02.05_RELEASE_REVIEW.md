# KeySuite V5.02.05 Phase 01

Local review candidate built from the supplied V5.02.04 FULL archive. Baseline SHA-256 is `aa983f307da3cbbc453cb9715c6d3e49c9ef0ebfd51a8ca8d190e3e74fcc89ba`. Production and remote repositories were outside this release.

## Changelog and acceptance

| Bug | Status | Verified behavior or remaining work |
|---|---|---|
| 001 BFI phase identity | BLOCKED | Chromium verified the 1Ph/3Ph quotation item, description, motor voltage and retained fixture prices for BFI 10-3/10-3T. Before/after Pricelist captures are included. Product/selector/curve labels and inventory configuration display carry the phase without changing stock keys or BFI pricing keys. Exact BFI live save/reopen and BFI-specific export parity remain unverified. |
| 002a Today | PASS | Chromium with a Los Angeles browser clock filtered by the Malaysia date across the UTC+8 midnight boundary. All Time remained selectable and entering History reset to Today. |
| 002b Horizontal scrollbars | PASS | Both controls synchronized in Chromium with overflow. The top scrollbar is hidden when the table fits. |
| 002c Remarks | PASS | Opened an escaped multiline remark from the highlighted Date using the dialog. The old Remark column was removed. |
| 002d Columns | PASS | Chromium verified the requested headers and order. Screenshot captures show the centered controls and quantity columns. |
| 002e Direct Edit | PASS | One click opened the existing movement form. Isolated database regressions verified permission, validation, stale revision and audit behavior. Historical V5.02.02 Bug 004d remains outside scope. |
| 002f In and Out | PASS | Checked positive receipt/issue values in the correct columns and blank reservation quantities, with Location removed from the visible table. |
| 003 Commercial identity | BLOCKED | The shared checker used standalone motor brand fields even after BOM pricing attached `associated_pump_brand_id`. The checker now uses the associated selling brand for BOM motors and retains standalone, coupling and baseplate rules. The same ES coupling selection is passed through Direct Quote and Assembly. Live Cost with a customer checks the shared authorization path. Local tests covered unbranded BOM, accessory identities, a denied motor, and standalone fallback. The complete Protonic example, branded customer permutations and final cross-route totals require authorized staging data. |
| 004 Sign In | BLOCKED | Confirmed unbounded startup waits at approved-user verification, stock costs and presence. The fixture verified duplicate-submission prevention, timeout recovery and retry. The cause of the reported live incident and real owner, management and staff login, refresh and expiry remain unverified. |
| 005 Quick Selection stock | PASS | Chromium verified positive, zero and unavailable display, a right-aligned fixed Stock column, alternatives and exact ES variant separation with fixture results. SQL results reconciled against complete positions less reservation allocations. Materials are summed when no material is selected, as confirmed by the user. Selected exact variants and BFI phase remain distinct. Live full-catalogue identity qualification remains outstanding. |
| 006a Stock Summary | PASS | Isolated database and Chromium verified dynamic series including zero-stock series, totals, landed valuation and series navigation. The report counts paid spare stock, incomplete pumps and retained spare units separately as physical units. Missing cost and unallocated incomplete or retained stock are listed by record and excluded from known MYR value. Live inventory value reconciliation remains outstanding. |
| 006b Authority | PASS | In isolated PostgreSQL, Owner defaulted to Full and Management/Staff to None. A test grant enabled summary even with stock availability denied. Anonymous and cross-tenant access tests passed. Chromium verified the button is hidden with None. The existing owner-controlled role matrix persists Full/None. |
| 006c Placement | PASS | Chromium screenshot shows the gold button below Supplier & Location. |
| 007 Sidebar | PASS | In Chromium the content widened from 751 to 977 px at 1280, 1391 to 1617 px at 1920, and 2031 to 2257 px at 2560. A typed search persisted across collapse and expansion. Collapsing makes the strip inert except for its full-height expand control. The main navigation was unchanged. |

## Reconciliation

- Pricing and rarity source tables, tariff data and arithmetic are unchanged. Local commercial identity tests covered 54 configuration combinations. ISO/SO grid and ES catalogue regression checks passed. The intended price-facing changes are the motor access decision, the exact selected ES coupling reaching both routes and equivalent BFI phase labels. The full Protonic price comparison is still open.
- Engineering tests passed ES hydraulic ranking, independent exponents, velocity handling, motor rules and preserved curves. Chromium verified ES, ISO and HSC plot and PDF chart behavior. BFI hydraulic data is unmodified.
- The reporting migration creates read-only routines and does not update inventory, reservations, cost records or historical quotations. Isolated tests reconciled availability and valuation and compared ledger snapshots before and after migration and rollback. Existing correction and reservation tests passed.
- The older V4.29.18 auth harness calls an unimplemented browser method in its test double. The older corrective commercial fixture expects uppercase JKKP and receives lowercase. Both failures reproduced on V5.02.04. The focused runtime auth check passed independently.
- The Chromium quotation regression passed color/template routing, six PDF layouts, serialized and reopened generated and manual Pumpset descriptions, and preservation of sealed quotation PDFs and snapshots.
- The known value excludes records without a trustworthy landed cost. This is an explicit partial valuation when affected stock exists. No cost allocation was introduced for dismantled pumps or retained parts.

## Upgrade and rollback

1. Use the UPGRADE ZIP only over V5.02.04. Keep the target environment's working configuration. The FULL ZIP provides the complete review build.
2. Back up the staging file tree and confirm the V5.02.04 database baseline. Apply only `supabase/migrations/20261215090000_v50205_stock_reporting.sql` for this release. It adds separate quantity reporting and inventory-summary actions. It requires existing KeyStock ledger, spares and role-matrix objects.
3. Overlay the upgrade files on staging and reload. Confirm the V5.02.05 version and test authorized and restricted roles before considering production.
4. To revert, restore the V5.02.04 application and run `supabase/rollback_v50205_stock_reporting.sql`. It removes the new report functions. The role grant itself is stored in the existing matrix and can be revoked there if desired.

The report is a local candidate acceptance record. Production readiness remains blocked by the open commercial, BFI and login acceptance items. Screenshots are local fixture evidence. The companion archive includes the modified file list and before/after captures.
