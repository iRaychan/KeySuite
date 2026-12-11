# KeySuite V5.01.17 — Phase 003 regression report

**Scope:** Exact V5.01.16 baseline, isolated candidate; no production services or real customer inventory used. Browser fixture uses the real Selection shell markup/CSS, real iframe documents, actual generation/viewport scripts and local Cost-button integration. Login and network APIs are replaced with fixture context, never live credentials. Native browser zoom was exercised with browser controls; Playwright viewport equivalents are separately identified. The embedded PostgreSQL fixture executes the real migration and RPCs, not a simulated stock calculation.

## Approved subitems

| Subitem | Status | Evidence / remaining limits |
|---|---|---|
| 001a Investigation | PASS | Actual Safari 27.0.1 at 75% reproduced the original mixed coordinate scale (1600px host, 2133px content, 1973px inner main); browser viewport and lifecycle comparison with baseline. See root-cause report. |
| 001b BGF/CR/KV | PASS | Real Safari 75/85/100/115/125% and actual macOS Chrome native zoom tests in local fixture; full host width, four visible row actions. BGF 350M/350E selection, RPM and payload tests. |
| 001c C4/C6 | PASS | Single navigation per generation, visible stable widths, no late CHC URL rewrite after repeated switches; native local Safari and Chrome. |
| 001d Preservation | PASS | All ten selectors passed local macOS native zoom matrix; Product C4/BGF/KV route/curve/action regression; protected hydraulic data/core and Product template hashes. BFI/ES/ISO shared mount correction only, plus BFI narrow action-row fit; no design replacement. Inherited prior product-data limitations unchanged. |
| 001e Complete browser matrix | NOT TESTED | Native Safari and macOS Chrome matrix PASS; Windows Chrome/Edge unavailable. Authenticated staging / production full suite not tested. |
| 002a System | PASS | Real System builder uses shared row; glyph, labels, input and unit centers align; decimal and unit behavior, model/description and quote transfer regression. |
| 002b Quotation | PASS | Actual generated Quote row glyph center, responsive horizontal row and historical/saved quotation fixture reopened without changed raw values or description. |
| 002c Pumpset | PASS | Same actual builder row and real Pumpset decimal key-entry, independent units, untick/retick, model/description regression. |
| 003a Separate spare stock | PASS | Real isolated DB purchase/sale/repair/cannibalisation, 17-pump scenario, multi-component repair, FIFO/manual, exact specification mismatch rejection, permissions, cost redaction, tenant isolation, idempotency and audit. Chrome UI purchase/remove/repair and payloads. Staging acceptance still required. |
| 004a Permanent batch number | NOT TESTED | Local functional checks PASS: same/day rollover, common pump/spare sequence, historical backfill, rerun, date edit, cancellation non-reuse, overflow, preserved IDs and automatic batch fields. True multi-connection simultaneous receipts and live Supabase qualification NOT TESTED. |

Totals: **PASS 8 · FAIL 0 · NOT TESTED 2 · BLOCKED 0** at complete-subitem level. Earlier exploratory failures were reproduced and corrected; the raw logs retain them for transparency.

## Native macOS browser zoom matrix

The figures below are actual browser zoom; ratio is confirmed from native `devicePixelRatio` relative to 100% on the same screen, and the browser's resulting CSS viewport. Safari browser version 27.0.1; Chrome native installed browser (UA in raw log). Each pass included all ten first opens, the specified navigation sequences, no clip and no delayed CHC URL rewrite. For affected selectors the main width also matched viewport and horizontal overflow was <= 2px (rounding). BFI/BSW/ES/HSC/ISO preserved their existing main sizing; visible actions were checked.

| Selector | Safari 75% | 85% | 100% | 115% | 125% | Chrome 75% | 90% nearest | 100% | 110% nearest | 125% | Windows Chrome | Windows Edge |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BFI | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| BGF | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| BSW | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| CHC C4 | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| CHC C6 | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| CR | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| ES | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| HSC | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| ISO | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| KV | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | NOT TESTED | NOT TESTED |

Native Safari 100% outer 1409px, CSS widths 1878/1657/1409/1225/1127 at 75/85/100/115/125%; Chrome 100% outer 1531px, CSS widths 2041/1701/1531/1392/1225 at 75/90/100/110/125%. Native baseline at Safari 75%: FAIL on BGF, CR, KV, C4/C6 full width, plus hidden-render BFI/ES/ISO. Candidate 75%: PASS across the same ten. Candidate BFI 125% first retest: FAIL due to 13px action clipping; final narrow-row retest: PASS.

Supplemental Playwright macOS Chrome and WebKit with Safari UA: **102 PASS** checks at five equivalent viewport widths/resized pages and repeated series sequences. This test is not labeled as actual Safari or actual browser zoom. Real native run logs are separate.

## Navigation / initialization scenario coverage

| Scenario | Status | Scope |
|---|---|---|
| First fixture load and refresh at each zoom | PASS | Actual macOS Safari and Chrome, local fixture |
| KV → BGF → C6; BGF → C4; BGF → C6; CR → C6; repeated switching affected/unaffected | PASS | Native and Playwright, all matrix levels |
| Zoom in/out without refresh | PASS | Native Safari 125→115 and Chrome 125→110; reran all 26 checks in the existing document |
| Close and reopen KeySuite fixture tab | PASS | Safari reopened with its existing native 125% website zoom, all 26 checks |
| Window-responsive widths | PASS | Actual Chrome + WebKit resized viewport test; native Chrome window resized 1531×919→1920×973 (DPR 2.2); Safari native window resized 1409×923→1409×973 (DPR 2.3), all 26 checks without refresh |
| CHC delayed rewrite check | PASS | Source-change count remained unchanged after 2.4s post-navigation |
| Full production auth session, deployment and browser/app process restart | NOT TESTED | No production access; local fresh fixture and tab reopen are not a full production restart |
| Windows browser zoom and resizing | NOT TESTED | Windows unavailable |

## KeyStock isolated DB

| Scenario | Status |
|---|---|
| Historical backfill deterministic by date/time/ID including identical creation-timestamp UUID tie; positions and events remain byte-equal | PASS |
| Purchase 5 casings while pumps remain 17 total / 2 incomplete / 15 on hand | PASS |
| Sell 1; spares 4; pump totals unchanged | PASS |
| Restore 2 casings; loose spares 2. One pump has another missing component and remains incomplete until it is restored | PASS |
| Repaired physical quantity conservation; exact model and component/spec mismatch, excessive quantity rejected (no debit) | PASS |
| Older matching spare FIFO enforced; explicit selected-batch adjustment allowed | PASS |
| Retained-spare disposal blocks legacy donor overspending; donor repaired using purchased spare | PASS |
| Duplicate request ID returns same saved result without second debit; role controls, tenant isolation and cost visibility | PASS |
| Pump/spare daily sequence, independent dates, corrected receipt date immutable number, cancellation non-reuse, rerun no renumbering, overflow rejected | PASS |
| Actual selected batch dropdown text matches YYMMDD-XXX; original position UUID value, date and quantity update | PASS |
| Verification SQL reconciles batches, balances, sequence and RLS; rollback before activity retains numbers/reapplies; rejects rollback after new movements | PASS |
| True concurrency with two Postgres connections | NOT TESTED (embedded PGlite processes transactions serially; SQL uses atomic conflict update/tenant lock) |
| Production schema/data and historical real quotations | NOT TESTED (explicit restriction) |

## Commercial and preservation regression

* PASS — glyph Range center, @ box, four fields and both labels at exactly the same y-coordinate in macOS Chrome and Playwright WebKit; all 13px, flex nowrap. Narrow Quotation row keeps existing horizontal scrolling.
* PASS — V5.01.16 quote capacity editor fixture: raw decimal typing (including trailing decimal), separate units with no numeric conversion, untick/retick, model/description, saved and historical description exact.
* PASS — V5.01.16 real System/Pumpset fixture: decimal handling, independent units, exact reopen and retick, tank statuses, customer-supplied motor geometry and engine/baseplate pricing persisted.
* PASS — selected C4/C6/BGF/CR/KV hydraulic results, assembly/quotation messages, PDF content generation and Cost dialog; BGF 350M fixed 2900 RPM and 350E 3000 RPM with distinct payloads, actual Chrome and WebKit fixture.
* PASS — prior actual Product C4/BGF/KV representative Curve tests in Chrome and WebKit. No Product template or hydraulic dataset/core changed. Inherited KV Product 4P lack of verified source from V5.01.16 remains BLOCKED in prior scope; this build does not reopen it.
* NOT TESTED — exhaustive all-model hydraulic outputs, all staff/customer pricing permission permutations, every historical quotation / sealing/PDF template in authenticated staging, and live production. Protected file hash verification is not a claim that every behavior was executed.

## Evidence files

The release folder provides raw `NATIVE_BROWSER_TEST_LOG.jsonl`, `SELECTOR_LAYOUT_TEST_LOG.txt`, `SELECTOR_ACTION_TEST_LOG.txt`, `CAPACITY_ALIGNMENT_TEST_LOG.txt`, `COMMERCIAL_TEST_LOG.txt`, `ASSEMBLY_TEST_LOG.txt`, `PRODUCT_TEST_LOG.txt`, `DB_TEST_LOG.txt`, `STOCK_UI_TEST_LOG.txt` and package-integrity manifest. Reproducible test programs are under `tests/` in the archives. Production approval is intentionally pending.
