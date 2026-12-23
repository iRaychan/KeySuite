# V5.02.22 local acceptance

**NOT READY FOR PRODUCTION.** PASS below means the described evidence was observed, within the named fixture. Production release approval and signed-in staging acceptance are separate.

## Bug 001. Manifold

| Requirement | Result | Evidence |
| --- | --- | --- |
| Source Cost in MYR, single display, correct label | PASS | Chrome and automated WebKit rendered a local GI thread example with Source Cost RM 800.00 and no duplicate source row. |
| Preserve Pricing Type, Quoted Value, formulas and MYR factor 1 | PASS | Same fixture ran the V5.02.21 and V5.02.22 calculators. Selling price was identical and the multiplier was 1. |
| Cost permission | PASS | The Manifold fixture hid Source Cost when Costing permission was removed. |
| Cost, Assembly and Quote end-to-end. Other Product panels unaffected by the Manifold label change | NOT TESTED | The Manifold fixture tests display and calculation. Existing action handlers were retained. BFI-A, BRH, BHI and BSI were exercised by separate browser checks. |

## Bug 002. Mapped Stock Cost

| Requirement | Result | Evidence |
| --- | --- | --- |
| Higher stock, checked and unchecked | PASS | The browser fixture compared RM 3,600.00 stock with USD 628.27 × 5.5. Stock won only when enabled. The unchecked case retained the RM 3,600.00 audit cell. |
| Lower stock, checked. MYR, USD and RMB comparison | PASS | With RM 3,300.00 stock, USD remained the selected source when all four were enabled. |
| Multiple applicable acquisition costs | PASS | PostgreSQL fixture received two lots for the same model and returned the maximum eligible cost of RM 3,600.00. |
| Missing cost, wrong Pricelist Link and different configuration | PASS | Browser and SQL fixtures excluded unrelated model/configuration keys and denied a wrong receipt variant. The saved quotation regression rendered the absent evidence as dashes. |
| Pink denotes the chosen source | PASS | Chrome and automated WebKit DOM checks showed pink on the recorded USD source and no selected class on the captured ineligible STOCK cell. |
| Individual and Assembly pricing | PASS | Called both modes of the shared pricing engine with the same mapped-stock fixture. Both selected the correct eligible source. Existing BOM fuel and rounding visuals passed in the V5.02.18 browser regression. |
| Full Pumpset and System costing | NOT TESTED | Shared leaf calculation is wired. The complete signed-in workflows still need staging acceptance. |
| Historical snapshots and selling prices | PASS | Browser fixture showed the captured stock value after live stock changed. Existing saved-quotation PostgreSQL regression verified sealed source and billing price preservation, revision evidence and redacted open/save. |
| Stock Cost authorization through UI, RPC and browser backup | PASS | Local browser denial and backup filtering plus PostgreSQL fixture denial. Saved-quotation security regression denied historical Stock Cost without the required permission. |
| Full exports, all client payloads and live role permutations | NOT TESTED | No end-to-end security certification was performed. |

## Bug 003. DP

| Requirement | Result | Evidence |
| --- | --- | --- |
| 45 models, 14 / 29 / 1 / 1, exact workbook fields and stable identifiers | PASS | Reconciled all four worksheets. Local SQL counted the four series and enforced unique IDs and names. See DP_RECONCILIATION_V50222.md. |
| Model search, kW / HP, connections, aligned five slots and compact scrolling | PASS | Product fixture covered all four row counts, filtered DPV A to DPVF 32-40, and checked representative DPV A, DPHM and DRV details. The narrow 560 px fixture stayed on one row and scrolled horizontally. |
| Independent Product navigation and staff/customer assignment editor | NOT TESTED | Routes and assignment entries are implemented. Full signed-in navigation and assignment save still need staging. |
| Actual BFI button sizing and existing action states | PASS | Chrome measured the baseline BFI and candidate shared styles identically. Existing BRH and BHI/BSI browser checks passed. Full distribution across every brand remains NOT TESTED. |
| Independent Pricelist, blank initial rows, Fixed MYR and currency persistence | PASS | Database started with empty DP prices and rates. Browser tested default Fixed and blank MYR fields, persisted a fixed MYR row, and reloaded USD price and rate after a simulated session restart. |
| RMB persistence and unpriced commercial transfer | NOT TESTED | RMB uses the same persisted currency path. The default blank price was verified in the UI. |
| DP costing audit, exact stock mapping and independent receiving | PASS | Mapped-stock engine used the DP SKU. Local SQL rejected the wrong phase, recorded an exact receipt, returned quantity 4 in Quick Stock Check, and authorised browser fixtures showed the correct Product badge. |
| Stock by Location, Stock Code, Summary, reservation, Stock Out, Return, Movement, History, SN Search, Missing Parts, repairs and cannibalisation | NOT TESTED | DP uses the shared catalogue and ledger paths. Complete DP-specific workflow acceptance remains open. |
| Product to Quotation and complete pump to Assembly | PASS | Browser fixtures captured the DP price, brand and DPHMC description, and checked that the Assembly payload identified a complete pump without a separate motor. |
| Assembly/Pumpset/System handoffs, automatic component suppression, save, reopen, edit, copy, revise and PDF | NOT TESTED | Individual transfer was observed. Full persisted editor, PDF, mixed-BOM and Revision acceptance remains open. |
| Independently restricted access | PASS | Local SQL denied catalogue and stock to a role scoped exclusively to the B.G.Reich wildcard, and denied price reads to the fixture viewer. Browser fixture rejected the DP quote when customer authority was denied. |
| Full signed-in backend authority, including new quotation and Assembly write guards across roles | NOT TESTED | The isolated quotation trigger accepted an exact DP SKU with an allow verdict and rejected customer denial and a wrong phase. The hosted authority matrix and Assembly writes on a full schema remain open. |
| Curve disabled and no engineering output | PASS | Chrome and automated WebKit confirmed disabled DP Curve buttons. |

## Existing system and platform

| Requirement | Result | Evidence |
| --- | --- | --- |
| BFI-A and GWS | PASS | V5.02.21 Chrome regression checked temporary receiving, GWS exact pressure/SKU, BFI-A price and rate persistence, Stock badges and transfers. |
| BHI, BSI, BRH and Quick Stock Check | PASS | Existing browser regression fixtures checked BHI/BSI stock acquisition and commercial top-ups, BRH Product, and four Quick Stock Check page surfaces. |
| ES, ISO and HSC selection and quotation cover name | PASS | Existing Chrome fixture exercised shared selector controls, velocity preference reload and four cover name lengths. |
| BFI, SO, CHC C4/C6, CR and KV complete workflows, Partial Pumpset, Delivery/Fabrication, PDF, reservations, incomplete stock, Stock Code and full OEM navigation | NOT TESTED | Commercial identity unit regression passed 54 configurations. Full cross-module scenarios listed here still need staging. |
| Existing GWS tank-description regression | FAIL | The legacy commercial test expects uppercase JKKP. Both V5.02.21 and V5.02.22 produce lowercase jkkp for the fixture. |
| Chrome and automated WebKit | PASS | The targeted Manifold/DP/mapped-cost browser fixture passed in both. Automated WebKit is the Playwright build. |
| Native Safari on macOS | BLOCKED | A local Safari WebDriver session did not complete within its timeout. Native Safari results are unavailable. |
| Database apply, verification and guarded rollback | PASS | Isolated PostgreSQL fixture applied, rolled back before use, reapplied and refused rollback after a DP stock receipt. Fourteen baseline SQL anchors matched the installed V5.02.21 definitions in a read-only preflight. |
| Production publishing, migration and production smoke tests | PENDING APPROVAL | Application and SQL prepared for local review. |
