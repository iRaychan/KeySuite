# V5.01.13 regression report

PASS refers to the environment named in Evidence. FAIL records a requested result that the supplied data could not produce. NOT TESTED records missing coverage. Production diagnostics were read-only.

| Bug | Scenario and expected behavior | Actual and status | Evidence |
| --- | --- | --- | --- |
| 001a | KV 100 uses the KV 28 compact row and action layout | PASS for shared markup and styling. Browser pixel comparison of every size is NOT TESTED | Same Product renderer, styles and list container. Catalogue fixture exercises all 17 rows. |
| 001b | All 17 KV 100 models and the two added KV 20 models open correct curves | FAIL. All 19 lack verified hydraulic inputs and remain catalogue-only | Each model matched by ID and checked for curve eligibility. V1.7 KV Data row 20 and KV rows 282 and 284. |
| 001c | Only selected KV series is highlighted and its rows appear | PASS. KV 100 shows 17 rows and KV 20 shows 18. A single active button is present | Commercial fixture and shared hover/active CSS. |
| 002a | Import V1.7 tank recommendations with existing data retained | PASS. The 27 values are registered by series. No price or inventory seed | Workbook reconciliation and release diff. |
| 002b | Exact workbook sizes, explain missing values | PASS. KV 20 gives 24 L, KV 28 gives 35 L, and KV 100 gives 100 L. A missing mapping displays a message | Workbook cells and System module fixture. |
| 002c | Automatic priced BOM, one tank, immediate manual change, delete suppression and reopen | PASS for price lookup, BOM, changed description, serialization and suppression in local KV 20 fixture. Full authenticated persistence and quote totals are NOT TESTED | `tests/v50113-commercial.cjs`. Existing browser fixture also covers Engine tank-cost and draft operations. |
| 002d | Existing tank rules across KV series and materials | PASS for shared technical series lookup and KVN fixture. FAIL for automatic SKU selection on KV 100 and the two KV 20 variants because shut-off head is unavailable | System fixture verifies 100 L recommendation and missing pressure input. All configurations share the same lookup. |
| 003a | System tank text uses actual capacity, pressure, quantity and approval | PASS for true and false approval fixtures and for removal of brand/model duplication. Hosted approval lookup is unavailable because the data field is absent | System module fixture and live schema inspection. |
| 003b | Show complete motor specs when available and omit unavailable specs | PASS for KV 100 rated HP without unsupported electrical specs, and ES/ISO/CHC fixture coverage of existing description behavior. Actual KV 100 electrical specs are NOT TESTED | Commercial fixture and existing Chromium suite. |
| 003c | Separate suction and discharge sizes, retain connection markings | PASS for unequal DN125/DN100 input and shared DN100 catalogue connection formatting | Commercial fixture, verified workbook connection value. |
| 003d | Consistent System component text and both PDFs | PASS for generated KV System tank text and existing Manifold/Engine cover and item page fixture templates. End-to-end KV System PDF comparison is NOT TESTED | Existing browser regression exported Keylargo and TESK Manifold and Engine PDFs. Both Manifold templates visually checked. |
| 004a | Hide configuration dropdown, keep read-only price type | PASS. Configuration dropdown absent and calculation returns Common or Mixed | Commercial fixture and product template. |
| 004b | Follow the saved component types and ignore previous input | PASS for all-Common and mixed Many/Common/Rare/Fixed fixtures. Stale Many yields actual Price List outcome | Common case RM 590. Mixed case RM 570 with test component prices. |
| 004c | Same costing mechanism across Product, System and Quotation | PASS for resolver, quoted item and repricing parity. Existing browser Manifold Only flow remains RM 3,310. Live source permutations are NOT TESTED | Commercial fixture and existing Chromium regression. |
| 005a | Profile the baseline and determine why selection stalls | PASS for confirmed duplicate-work paths and early Check Pumps failure. Production device input latency is NOT TESTED | Actual V5.01.12 module with 190 ms delayed permission fixture, plus source trace. |
| 005b | Select customer, keep duty inputs responsive and wait when checked | PASS. UI accepted Flow/Head while access loaded and checked the latest customer after resolution | V5.01.13 Chromium fixture. Failure retained duty and exposed no results. |
| 005c | Deduplicate settings work, avoid stale results | PASS for rapid switch and request count in fixture. Authenticated long-running price changes are NOT TESTED | V5.01.13 scheduled only the final customer request in the rapid switch case. In-flight read sharing uses account generation invalidation. |
| 005d | Capture comparable baseline and corrected timings | PASS for fixture timings and early-check correctness. Production timing and full signed-in Live/Fixed performance are NOT TESTED | Timing table below. Existing fixture tests Owner/Staff authorization and Live/Fixed inherited preference responses. |
| 006a | Match inside category names | PASS. `in` matches Dealer (Inter Tech), among others | Verified the name in production through read-only SQL and exercised the fixture. |
| 006b | Case, trimming, instant filter, sorting, empty and Clear | PASS for `in`, `INTER`, `tech`, `stream`, `dealer`, spaces, Clear and zero results | Chromium fixture using live example category labels. |
| 006c | Compare matches Normal and preserves editor state | PASS for Compare substring and unchanged Normal editor during filter. Full save/cancel regression across every pricing rule is NOT TESTED | Chromium fixture and scoped changes to row rendering. |
| 007a | Left height matches editor | PASS. Both measured 1,487 px with 104 seeded categories | Chromium at 1,536 × 1,120. |
| 007b | List scrolls independently | PASS. Scrolled 300 px inside the list with 0 px movement in the editor | Chromium geometry and scroll measurements. |
| 007c | Layout adjusts as the editor changes | PASS for Clear and filtering. All breakpoint and rule-switch combinations are NOT TESTED | CSS size containment and Chromium results. |
| 008a | Diagnose secure deletion timeout | PASS for baseline stats, indexes, triggers, inbound FKs, summary completeness, sampled lock and logs review. Exact cause of the reported server timeout remains unconfirmed | Read-only Supabase metadata and PGlite fixture. |
| 008b | Delete by internal ID, scope securely, preserve revisions and reuse | PASS in PGlite on real history projection trigger. Owner and permitted Staff succeeded, denied Staff failed, revision and separate company survived | Indexed plan, unchanged legacy RPC and local rollback execution. |
| 008c | Immediate feedback, one request, retain on failure, reconcile | PASS in isolated frontend logic for pending state, repeated click, timeout, failed network read and reconciliation on retry | `tests/v50113-delete-ui.cjs`. |
| 008d | Measure and verify deletion under load | PASS locally, 79.6 ms legacy and 1.6 ms targeted for two comparable documents in a 9,005-row fixture. Live completion under two seconds is NOT TESTED | PGlite index plan. Existing production completed-call statistics are baseline evidence only. |

## Dashboard measurements

Local Chromium, one representative run per version with the same 190 ms settings delay. Selection feedback is the first paint after the fixture publishes the two rapid selection events. Input timing measures processing Flow and Head input events from the same start. The fixture isolates the Quick Selection module and does not model the time for production authentication or customer network requests.

| Measure | V5.01.12 | V5.01.13 |
| --- | ---: | ---: |
| First paint after selection events | 13.5 ms | 13.6 ms |
| Flow and Head events processed | 13.9 ms | 13.7 ms |
| Settings observed ready | 216.4 ms | 222.3 ms |
| Mocked permission requests for the rapid switch | 1 | 1 |
| Check Pumps pressed during load | Immediate “Select at least one Brand / Series”, no results after settings finished | Waited with a loading message, result in 208.6 ms |

## Additional regression coverage

- Existing Chromium suite passed ES and ISO hydraulic selection, CHC C6 Cold Item with USD-only customer and RMB catalogue prices, HSC commercial identity and permissions, ES/HSC rarity, Baseplate/Engine and Fixed accessories, and the Manifold Only description, clone, clipboard, save/reopen and revision fixtures.
- Keylargo and TESK Manifold PDF exports each show the cover letter on page 1 and items on page 2. The existing fixture total is RM 3,310. Production TESK branding/signature content was outside the fixture.
- Local browser and database tests do not establish authenticated production behavior. Full KV 100 and suffix-model performance workflows and PDFs await verified manufacturer data.
