# KeySuite V5.02.21 acceptance

**GO for isolated local acceptance. NO-GO for production.** No production migration or publication was performed. The V5.02.20 FULL ZIP was the authoritative development baseline.

| Bug | Status | Evidence |
| --- | --- | --- |
| 001 · GWS Add Stock | PASS | Chrome and Playwright WebKit fixtures selected the GWS series and separate PWB 8LX 10 Bar and MXB 8LX 16 Bar models, applied the exact SKU configuration, and respected the purchase-cost field permission. Local SQL accepted an exact receipt and rejected the wrong configuration. |
| 002a · Generic GWS catalogue entries | PASS | The receiving eligibility excluded GWS, and the legacy stock catalogue read the older generic sizing rows from the same table as the complete pressure tanks. The new shared SQL catalogue selects only identified tanks. SQL rejected a receipt against a generic key, the browser picker showed only complete names, and Quick Stock Check returned the scoped exact SKU. |
| 002b · Preserve valid GWS models and records | PASS | Read-only hosted reconciliation found 31 complete models. The projection uses their original keys. A local fixture retained a fully specified PEB SKU with inactive commercial status and accepted a valid stock receipt. Legacy database rows and price fields are outside the migration writes. |
| 003a · Independent BFI-A catalogue | PASS | Verified all five model specifications against the workbook. Local SQL produced five BFI-A catalogue entries and rejected a three-phase receipt. Browser Product and receiving fixtures showed single phase only. |
| 003b · Product | PASS | Chrome and Playwright WebKit showed five models, working search, disabled Curve, exact positive/zero/unknown stock indicators, quotation handoff, and complete-pumpset Assembly handoff. |
| 003c · Price List and factors | PASS | Browser fixtures verified blank price defaults, Many, a saved MYR Fixed price, and separate USD/RMB factors through a simulated account-context reload. Local SQL checked empty initial price and rate tables, rejected foreign-currency Fixed pricing, and verified scope restrictions. Real sign-out and sign-in against hosted authentication remain untested. |
| 003d · Quotation lifecycle | NOT TESTED | The BFI 2-3A direct quotation handoff rendered 0.5 HP, G1 x G1, SS304 and the pressure switch. The complete-pumpset payload was tested. New-series save/reopen, copy/paste, clone, revision, sealing, delivery, historical Costing Audit and commercial PDF remain open end-to-end. The baseline saved-quotation audit and revision regression passed. |
| 003e · KeyStock lifecycle | NOT TESTED | Local SQL and browsers verified exact receiving, stock identities, lookup, On Hand and valuation. BFI-A-specific movement, reservation, missing parts, history, SN Search, Stock Code and correction/reconfiguration still need a full staging cycle. The baseline BHI/BSI regression covered those areas where applicable, including Stock Codes. |
| 003f · Commercial integration and permission matrix | NOT TESTED | Local price/rate policy, exact receipt, wildcard and partial-series scope, Summary scope, Customer gate and redaction of protected BFI-A costs through Assembly RPCs passed in fixtures. The full role matrix, real System quotation persistence and live Customer Price Preference assignment remain open. |
| 003g · Navigation and ordering | NOT TESTED | BFI-A is registered immediately after BFI for Product and Price List and is placed after BFI by shared catalogue ordering. Direct Product and Price List screens ran in browser fixtures. Signed-in Brand/Series settings, customer assignment and actual menu navigation remain open. |

## Catalogue and reconciliation

| BFI-A model | kW | HP | Stages | Maximum pressure |
| --- | ---: | ---: | ---: | ---: |
| BFI 2-2A | 0.25 | 0.34 | 2 | 8 Bar |
| BFI 2-3A | 0.37 | 0.50 | 3 | 8 Bar |
| BFI 2-4A | 0.55 | 0.75 | 4 | 8 Bar |
| BFI 2-5A | 0.55 | 0.75 | 5 | 8 Bar |
| BFI 2-6A | 0.75 | 1.00 | 6 | 8 Bar |

The BFI-A workbook model sheet B4:J8 supplies the catalogue and G1 connections. Pricelist C4:E8 supplies Many and blank prices. Description B4:C8 supplies the commercial template. Description C5 says 1 HP for BFI 2-3A, while model cell D5 says 0.50 HP. The application uses D5 for this model. The workbook has no populated performance curves or dimension measurements. The release does not add engineering curves, seal alternatives or motor IE specifications.

The installed GWS source contained 43 rows. Twelve generic rows had no complete series or pressure metadata. No matching configuration, position, item, opening balance, acquisition cost, reservation, serial link, Stock Code, mapping or stock event was found for the 12 legacy keys. One retained a legacy price field. The shared projection keeps the 31 physically identified models, of which 27 are active commercially and four PEB models are inactive commercially. The Product catalogue and Pricelist keep their existing commercial status and pricing. Any future ambiguous stock reference uses its original key and requires separate reconciliation for reassignment.

The migration creates three BFI-A tables, patches the existing catalogue, receipt, role and reporting functions, and adds an exact configuration guard. It does not seed prices or factors or rewrite existing stock, rarity or commercial records. Synthetic GWS and BFI-A receipts of two units at RM90 reconciled independently to two units and RM180 per family. Baseline BHI/BSI acquisition-cost and valuation, BRH Product and pricing, V5.02.20 Quick Stock Check, and ES/ISO/HSC selector and saved-audit browser regressions passed.

All 14 migration anchors matched the installed hosted function definitions during read-only preflight. The isolated SQL fixture applied, rolled back and reapplied the migration, then verified that rollback refused after business records existed.

## Release limits

The browser tests used macOS Chrome and Playwright WebKit. Native Safari and Windows were not tested. PGlite used synthetic data and selected prerequisite functions. It is not an acceptance test of the full deployed Supabase schema. Before production approval, complete the open quotation and KeyStock workflow tests, confirm the complete-pump System route and commercial approval in a staging account, and test the actual staff/customer permission matrix. There is no outstanding workbook decision.

The FULL and UPGRADE packaging script verifies per-file digests, ZIP integrity, overlay reproduction, and reconstruction of the split FULL download.
