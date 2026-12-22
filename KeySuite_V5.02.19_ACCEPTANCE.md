# KeySuite V5.02.19 acceptance

Local release candidate, based on the exact V5.02.18 FULL ZIP. Production Supabase was queried read-only to confirm the migration prerequisites and existing configuration types. The release SQL has been exercised against isolated Postgres fixtures. Production acceptance is pending.

| Acceptance item | Status | Evidence |
|---|---|---|
| Bug 001 Add Stock model choices | PASS | Chrome fixture uses the approved BHI layout. BFI 1-3 and 1-3T are separate choices. T offers only the two applicable 3-phase material configurations. A three-phase-only model has no single-phase entry. Submission keeps the original BFI ID. |
| Bug 002 flat Stock Check | PASS | BHI and BSI/BSIN show physical models as regular rows. Fixture verifies separate BFI phase counts and a historical phase-unrecorded row. All five requested columns remain. |
| BHI/BSI legacy data | PASS | Production schema inspection found three BHI 3-phase and one BSI 1-phase configuration. The release performs no stock identity conversion. Existing isolated BHI/BSI receiving, reservation, issue, history, correction, incomplete stock, valuation and Stock Code tests pass. |
| Bug 003 Audit stages and colors | PASS | Isolated Chrome and WebKit show the recorded Individual route without inventing the Assembly route, reconcile final discount, fuel and rounding, and check the yellow and green totals. Existing shared BOM colors and stored prices remain correct. |
| Historical quotes and audit access | PASS | Isolated Postgres checks redaction, cost permission, stock-cost permission, tenant isolation, scoped costing and revision preservation. Synthetic BOM tests check historical snapshots when captured. |
| Historical evidence coverage | NOT TESTED | The fixture does not reproduce every saved Pumpset, System and legacy quotation format. Missing route/stage evidence is disclosed in the audit. |
| Bug 004 first and cached series loads | PASS | Chrome and WebKit local results are below the specified budgets. Chrome fixture also verified Retry after a failed preparation and superseding a pending Series change. See the performance report. |
| Native Safari, Windows Chrome and Windows Edge | BLOCKED | Safari WebDriver did not start a test session. A Windows host was unavailable. WebKit automation is separately identified. |
| Hosted performance | NOT TESTED | No authenticated hosted initial load, network timings or production writes were exercised. |
| Bug 005 BRH catalogue and Product | PASS | Five workbook models, corrected sidebar order, independent stock references, All BRH / BRH 2 / BRH 4 filters, confirmed material and supply. Curve and Assembly show disabled in their existing positions. |
| BRH Price List | PASS | Chrome fixture verified blank initialization, Many, one-phase editing and save, fixed MYR and selected-customer gating. Postgres fixture verified independent rates, tenant isolation and Fixed disallowed in foreign currency. |
| BRH KeyStock receiving and quick checks | PASS | Isolated Postgres migration fixture verified five rows, receiving with BRH:1Ph, rejected 3-phase receipt, received quantity, assigned catalogue, tenant isolation and rollback guard. |
| BRH remaining KeyStock workflows | NOT TESTED | BRH uses existing generic stock IDs, groups and ledger; BRH-specific reservations, movement void, serial search, repairs, stock corrections, Stock Summary and valuation still require end-to-end acceptance. |
| BRH commercial quotation | PASS | Chrome fixture checked approved pressure switch, G1 and 240 V / 1Ph / 50 Hz motor text, preserved BRH ID, fixed MYR and allowed/denied customer handoff. |
| BRH saved/reopened/sealed quotation, print and manual copy/revise | NOT TESTED | Generic saved Costing and print layout passed. The full BRH document lifecycle and a BRH PDF for an authenticated account were not exercised. |
| BRH permissions | PASS | Isolated Postgres verified master-brand wildcard, explicit BRH scope, exclusion with a BHI-only assignment, price isolation and rejection of cross-tenant rate writes. |
| Authenticated hosted staff and customer roles | NOT TESTED | Local fixtures do not validate all hosted Product, Price List, Quote History, customer preference, private stock-cost and staff-policy permutations. Existing isolated BOM association authorization and sign-in protections pass. |
| Existing Assembly/Pumpset calculations | PASS | Assembly/System pricing regression and Stock Movement Void fixture passed. No commercial formula was edited for the audit. |
| Other series and OEM regression | FAIL | Two legacy harnesses also fail on V5.02.18. The CR harness lacks its Customer Selection test dependency and the older registry harness expects a superseded fixed list of series. Full OEM browser acceptance remains pending. |
| Existing selector and quotation print layout | PASS | Chrome and WebKit checked ES, ISO and HSC shared controls and the four quotation-name wrapping cases. Selector engineering coefficients were preserved. |
| Release archive and Pages build | PASS | SHA-256 and CRC checks passed. The UPGRADE overlay reproduces the FULL archive byte for byte at the file level. The local Pages build stages 477 files and reports V5.02.19. |
| Production readiness | BLOCKED | Native browser, hosted role matrix, and end-to-end BRH lifecycle coverage remain open. |

BRH source was workbook tabs `BRH!B4:I8`, `Pricelist!C4:E8`, and `Description!B3:C8`. The product-wide description fields were subsequently confirmed by the user. No engineering curves, unsupported material variants, initial prices, currency factors, or stock transactions were generated.
