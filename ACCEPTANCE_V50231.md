# KeySuite V5.02.31 acceptance

**Local release candidate. Production migration PENDING APPROVAL.**

| Bug | PASS | BLOCKED or NOT TESTED |
|---|---|---|
| 001 Pool | 13 models and 18 exact variants. Workbook pressure, connection and power checks. Pool and XL Pool subgroup UI, shared Pricelist and exact receipt identity. XL Pool 655 displays 5.5 HP. | Authenticated quotation PDF, full stock lifecycle and persisted System/Pumpset acceptance NOT TESTED. Hydraulic selection is deferred by the brief. |
| 002 PM | 12 models and 12 configurations. Exact subgroup order and model names, RPM, three-phase SIL, Common rarity and representative exact receipt identity. | Authenticated quotation PDF, complete stock lifecycle and persisted Assembly acceptance NOT TESTED. Hydraulic selection is deferred by the brief. |
| 003 CHCA | 398 verified models, 1,194 material configurations, all Pricelist cells, side-by-side rarity, sample price save/reload, curve rendering, motor/costing checks, generated PDF report and isolated stock receipt. | Four unmatched engineering masters and unverified dimensions BLOCKED. Full native Safari and authenticated cross-module acceptance NOT TESTED. |
| 004 Movitek | 38 verified models, 114 material configurations, correct independent names, all Pricelist cells, sample price save/reload, curve rendering, motor/costing checks, generated PDF report and isolated stock receipt. | Unverified dimensions BLOCKED. Full native Safari and authenticated cross-module acceptance NOT TESTED. |

## Verification details

- **PASS** read-only production preflight. Prior ledger entry 20270101133137, four HSC models, five BPT configurations, 27 BMB configurations, function fingerprints and authorities, constraints, policies and triggers matched.
- **PASS** isolated PostgreSQL execution of the candidate migration. Checks include a forced late failure, replay rejection, exact receipt configurations in all four new families, Quick Stock, owner/wildcard/partial assignments, independent customer pricing access, a prohibited stock-cost path and protected seal prices. Pre-existing model, configuration, HSC, pricing, rate, Brand Mapping, catalogue policy and trigger snapshots were checked around application.
- **PASS** 1,308 engineering reference calculations across all accepted CHCA and Movitek models. See the engineering report for boundary, reduced impeller and motor sizing checks.
- **PASS** targeted CR, CHCA and Movitek costing test for complete and bare supply, source currency independence, seal adjustment, motor source fallback protections, the approved deduction and source-cost floor, and final rounding in Individual and Assembly pricing.
- **PASS** automated WebKit with fixture transport for product and Pricing UI. Tests opened both Product and both Selection Curves and captured both generated technical PDF reports. This is rendered report and curve coverage, with no native Safari print-dialog test.
- **PASS** carried-forward WebKit regression for BPT, BMB and HSC, alphabetical Add Stock options, JET/Plurijet matching and Series, Supplier and All valuation workbook downloads.
- **PASS** existing seal and commercial identity tests. Prior isolated stock-lifecycle fixture passed reservations, fulfilment, release, FIFO/manual issue, existing serial and audit checks. It does not establish end-to-end coverage of each new series.
- **FAIL** two historical CR test harnesses still exit at their outdated dependencies. The old selector test expects a static navigation attribute on the current generated sidebar. The old pricing harness omits the customer-picker dependency. Both reproduce on the V5.02.30 baseline. The CR calculation assertions preceding the old navigation assertion and the new shared package pricing test passed.

## Release acceptance still required

**NOT TESTED** on the candidate with authenticated Safari accounts and real application routing: all combinations of staff/customer permissions, saving and reloading tenant rate and seal overrides through the live backend, complete transaction sequences for each new family, Stock Card/Stock Code/Stock by Location and Supplier views with real receipts, saved Quotation History and quotation PDF output, and persisted System/Pumpset workflows. Existing CR, CHC C4/C6 and KV live product and pricelist smoke tests are also outstanding.

**PENDING APPROVAL** production application and verification. The candidate is not designated production-ready.
