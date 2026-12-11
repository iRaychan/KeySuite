# KeySuite V5.01.16 — Phase 002 regression results

Date: 11 December 2026, Malaysia. Actual baseline: V5.01.15 FULL. Local browser fixture: Chromium and WebKit with isolated authenticated-owner simulation, actual application/selector scripts, no production requests; local PostgreSQL-compatible database fixture uses actual migration SQL. Production DB evidence was read-only.

## Individual acceptance results

PASS indicates the stated primary acceptance was exercised successfully. NOT TESTED means acceptance remains incomplete, even if its main implementation and focused checks passed. BLOCKED indicates missing prerequisite. FAIL indicates an observed failure of the requested behavior. No production deployment or destructive stock examples were run.

| Bug | Subitem | Expected result | Actual result | Status |
|---|---|---|---|---|
| 001 | a — CHC C6 master | Consistent compact layout, responsive, all actions | C6 measured 340px panel/54px logo, 0px overflow at 1182px and 766px iframe widths; all four actions tested before/after selecting CHC 64-30; ES unchanged | PASS |
| 001 | b — BGF | C6 layout and drive-specific behavior | Both engines: BGF 350M selected, 350E at 3000 RPM, motor fixed 2900 RPM, correct distinct electrical/drive payload, all actions, generated performance report and no overflow | PASS |
| 001 | c — CHC C4 | C6 layout and preserve advanced configurations | CHC 32-3 selected; identical sizes/no clipping, all four actions and PDF passed; complete material/seal/impeller/motor-stool/motor-cost matrix not exercised | NOT TESTED |
| 001 | d — CR | C6 layout with functional actions | CR 32-3 selected, no overflow, all four actions and report passed in both browsers; series-specific implementation retained | PASS |
| 001 | e — KV | C6 layout and latest V1.8 model behavior | KV 10-50 layout, four actions and performance PDF passed; original V1.8 catalogue/core byte-identical; six further KV V1.8 Product models plotted including KV100 and 20-30-1/20-40-1 at verified RPM; all material/impeller/motor pricing permutations not fully exercised | NOT TESTED |
| 002 | a — C4 master | Compact Product presentation, Plot not Select | Actual product host CHC 1-2: 340px panel, 54px logo, 0 overflow and four actions including Cost dialog, Plot observed | PASS |
| 002 | b — BGF Product | Compact BGF350M Product, preserve engine/motor, ISO and actions | Actual BGF product bridge: 350M and separate 350E at 3000 RPM, correct payload, ISO 9906 Grade 3B, Plot, four actions and performance report passed both engines | PASS |
| 002 | c — KV Product | Compact KV10-70, retain 2P/4P controls, impellers and costing | KV10-70 aligns exactly with C4, Plot and all four actions pass Chromium/WebKit. Existing verified KV data is 2P; no verified KV 4P curve source/control implementation was found in the baseline; separate 4P source/behavior must be confirmed before acceptance. Full impeller matrix pending | BLOCKED |
| 003 | a — actual duty transfer | Actual System values, custom model, tick, caption, toggle, reopen | Real System addItem→toQuotation→addExternalQuoteItem: 30.25 L/s @ 0.125 bar; exact custom model in editor, only one capacity line, untick/retick and reopen pass | PASS |
| 003 | b — JKKP wording | True approval only; false/unknown fallback; size/pressure/quantity from BOM | Actual System and Quotation: 100L/16bar true, 200L/10bar false x2, 300L/16bar undefined; all exact wording/plural, no GWS model; no DB certification writes | PASS |
| 003 | c — global descriptions | Consistent brands/series, manual text retained; clone/copy/paste, both PDFs cover/items | Actual clone/copy/paste/reopen, historical manual fixture, six PDF layouts in Keylargo and TESK passed, separate cover/page2 items; every brand/series/motor/flange combination not exercised | NOT TESTED |
| 004 | a — decimal entry | Keep temporary text, no rounding, valid transfer/save | Sequential key entry in System/Pumpset and Quotation incl 30., 0., empty, 30.25 and 0.125, exact serialization/reopen and transfer | PASS |
| 004 | b — single row | One vertically centered horizontal row, overflow scroll | System measured centers within 3px; shared CSS for System/Pumpset/Quotation; Quotation measured in Chromium local fixture; no unrelated layout change | PASS |
| 004 | c — unit independence | Relabel only, no numeric conversion | System/Pumpset/Quotation change L/s, L/min, m³/hr, Mtr/bar with unchanged entered values and updated captions | PASS |
| 005 | a — Tank Size | S/M/L/XL/XXL select, recalculate once, preserve override | Manual engine/baseplate all five actual fixed catalogue costs; auto-sized ES engine L→M→XL; exact price using existing engine/baseplate pricing, consolidated total and persisted override. Other applicable ISO/HSC/BGJ geometry/cost configurations not each tested | NOT TESTED |
| 005 | b — spacing | Actual 12px vertical gap; retain visual style | DOM rectangles give exactly 12px from select row bottom to fabrication line top, original card green and existing font/dropdown retained | PASS |
| 006 | a — root cause | Actual database investigation and exact condition | Actual read-only production evidence: original 70 receipt, 62/8 sibling subdivisions, real UUID and move history; original whole-lot gate and receipt-quantity validation reproduced and explained | PASS |
| 006 | b — controlled cancellation | Permission, reason, confirmation and accurate balance, no separate correction | Actual UI fixture hold3s, preview, cancel confirmation without mutation, confirm sends one request and refreshes; migration DB fixture reproduces 87→25→17 / 85→23→15; reserve/incomplete unchanged | PASS |
| 006 | c — balance, cost, audit and concurrency | Correct audit/balance exact config, serial/critical/normal/stock screens, atomic, FIFO, simultaneous writes | DB fixture verified highest applicable exact-configuration remaining cost; unavailable when none; stale and duplicate request rejection, active/released reservation, incomplete, unrelated receipt, correction history, permission, rollback/re-apply all pass. Serial reservation and fulfilled delivery were also tested; actual concurrent multi-connection and complete cross-screen stock regression not all tested | NOT TESTED |

**Result: 13 PASS, 0 FAIL, 5 NOT TESTED, 1 BLOCKED.** All 19 rows have implementation changes or preserved behavior as described, but five still need full acceptance qualification and KV 4P is blocked pending a verified source. Do not treat this as approval for production.

## Actual browser checks and evidence

- Five Selection pages in Chromium and WebKit: 10 successful runs. Outer 1440px viewport / 1182px iframe: all four header actions (Cost, PDF, Assembly, Quote) at identical x coordinates, duty 340px and logo 54px. 1024px viewport / 766px iframe: 0 horizontal document overflow and every action fully visible. Each selection produced model data and each route generated the intended bridge payload; Cost modal opened and PDF HTML report generated. 
- C4, BGF, KV Product in Chromium and WebKit: six successful runs, 1162px iframe, 340px panel, 54px logo, 0 overflow, four actions with identical geometry; genuine product bridge and child-document Plot.
- Existing KV V1.8 curve test: KV 20-30-1, 20-40-1, 28-50, 100-60, 100-100-1, 4-40. Verified 2900 RPM except KV100 at 2950 RPM; negative model acknowledgment for invalid model. Current workbook hashes preserved.
- Quotation entry fixture: capacity toggle and raw KV selection, exact historical body on restore. System → Quotation actual route: raw decimal values, custom name, no duplicate caption, independent unit choices, tank status, clone/copy/paste and save/reopen at synthetic serialized-data level.
- Actual engine/baseplate product/assembly path: price list S500/M800/L1200/XL1500/XXL1800; manual and auto engine driven baseplates; 12px actual measured gap, correct prices, durable choice, no duplicate charge. ES customer-supplied motor 30/40HP reference test passed and no motor added/charged.
- PDF: six layout scenarios using actual quotation generator and template paths; Keylargo and TESK short PDF outputs, cover and subsequent items; generated and manually entered text retained. Real authenticated company templates and every data permutation remain staging work.
- Additional full Chromium commercial baseline regression: Selection KV/CR/BGF/G1/ES, KV V1.8 models, quotation restore, Stock Check/Movement/SN Search input behavior and field colors, Critical suboptions four-column UI and quantity breakdown all passed.
- KeyStock UI: fixture with 46 total, 1 reserve and 2 incomplete: preflight read only, confirmation shows complete fields and reason and 19 removal; dismissal results in no commit, confirmation sends a single commit and refresh. Fixture is separate from ES 32-13 test data.

## Local database fixture

Verified on actual baseline migration chain plus new migration, using synthetic rows (no production operation):
- 70 received, reconfigure 8, 62+8; add separate 2, 4 of which 2 incomplete, 11. Total 87, reserve 0, incomplete 2, on hand 85.
- Preview no events or requests added. Cancel 62 then 8: totals 25 then 17; on hand 23 then 15, reserve 0 and incomplete 2 throughout.
- Original receipt/reconfigure events intact; sibling unchanged after first cancellation; quantity/revision guarded; same request id replay idempotent; new request with stale qty rejected; highest remaining applicable exact-config cost from 999 to 725 and configuration becomes absent when no eligible stock remains.
- Active reservation rejected with reference; release permits cancellation of remaining stock; open cannibalisation/incomplete rejected; unauthorized role rejected; independent receipt cancelled; receiving correction delta reconciled.
- Serialised receipt: active serial reservation blocked cancellation; after fulfillment, the delivered serial retained the original issue event, only the two remaining serials were cancelled with new write-off event, position zero and all three original serial rows intact.
- Routine-only rollback and reapplication retained every balance and event.
- No multi-session concurrent DB test was available; advisory tenant transaction lock and row locks reviewed, stale request simulated. Do not claim concurrency, all serial permutations or production authentication acceptance until tested in staging.

## Reproducible files and raw evidence

Tests in FULL/UPGRADE: `tests/v50116-layout.cjs`, `tests/v50116-product-layout.cjs`, `tests/v50116-commercial-browser.cjs`, `tests/v50116-engine-tank-browser.cjs`, `tests/v50116-pdf.cjs`, `tests/v50116-stock-confirm-browser.cjs`, `tests/v50116-cancel-db.cjs`. Browser tests use Playwright Chromium/WebKit; DB test uses PGlite with the existing fixture/migration chain. Network routes are confined to fake test domains.

Delivery directory contains logs (`commercial-test.log`, `selection-test.log`, `product-test.log`, `engine-system-test.log`, `stock-confirm-test.log`, `pdf-test.log`, `db-test.log`), screenshots Chromium/WebKit Selection C6/C4/BGF/CR/KV and Product C4/BGF/KV, `system-quotation-transfer.png`, `engine-tank-assembly.png`, `stock-cancel-fixture-result.png` and two synthetic PDFs.

Decisions: reuse a shared C6 geometry, actual product-mode class, commercial-only text parser, position-specific ledger cancellation, preview before confirmation. No arbitrary CSS zoom, engineering recalculation changes, alternative 4P hydraulic fabrication, direct inventory deletion, historical quotation edits or production migration. The five incomplete subitems require the explicitly listed further tests; KV Product also requires confirmation of a verified 4P curve source.
