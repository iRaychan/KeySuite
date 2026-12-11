# V5.01.19 implementation and verification report

| Bug | Implementation | Verification |
|---|---|---|
| 001 | Shared configuration table nowrap and widened column | PASS (ES summary and expansion, Chrome/Safari); all-series CSS shared, other series visual NOT TESTED |
| 002 | Hide duplicate legacy critical identity where actual linked spec known; preserve original spec JSON; remove checkbox; compulsory green cost when costing permitted | PASS (fixture spare payload, blank cost rejected); production-specific duplicated group and restricted-cost role NOT TESTED |
| 003 | Actual customer entity grouping and account-ID deduplication, distinct identity labels and explicit account selection | PASS (synthetic duplicate ID, same entity multi-account, same-name distinct entity; exact ID retained); live customer rows NOT TESTED |
| 004 | Remove duplicate Label; FIFO default, manual batch override; preserve config and source | PASS (origin context and FIFO form; baseline database regression FIFO/manual); all action permutations NOT TESTED |
| 005, 006a | Single transient context across pages, independent clear | PASS (ABC/17890 through two models and Reservations; clear without resurrection) |
| 006b | Selected batch reservation, available complete-unreserved quantity, identity and customer | PASS (fixture selection and exact submitted position, database over-reservation rejection) |
| 006c | Unified cyan Customer input with search/manual and independent optional PO | PASS (inherit/manual path, optional PO, customer identity search); live permission matrix NOT TESTED |
| 007a | Same customer and invoice controls in movement, independent from shared defaults | PASS (inheritance and no duplicate Label); full action permutations NOT TESTED |
| 008a | Shared searchable ES/CHC picker, clear, series reset, valid catalogue selection | PASS (partial ES, lowercase full CHC, no-stock CHC Add Stock, inherited reservation); CHC movement/reservation with live inventory NOT TESTED |

## Root causes

The V5.01.18 CSS narrowed the configuration column and explicitly allowed wrapping. The spare form rendered all linked groups, including the legacy critical identity as a second field, and the cost was optional. The customer search selected individual customer rows without using the existing entity grouping helper; it was not sourced from quotation history. The distinct account records are preserved. The navigation logic explicitly reset the context for direct sidebar navigation and the two action forms used different customer controls. The movement action defaulted to manual on an initial batch. Model selectors used native dropdowns or datalists.

## Test evidence

- Actual installed macOS Chrome 158 headless: six groups PASS at 1440×913 and 1024×713; no page errors. Actual Safari 27.0.1 at 1409×883: six groups PASS; no page errors. Visual native Safari inspection caught and corrected a receipt popup clipping and oversized clear button issue. Windows Chrome and Edge: NOT TESTED (unavailable).
- Isolated PGlite V5.01.18 database regression: 12 groups PASS, including immutable historical snapshot, compatible spare receipts/restoration, grouped partial/full and replay safeguards, FIFO/selected allocation, independent receiving, cost calculation, customer identity/invoice, optional PO, mandatory customer and over-reservation guards, reference management, role/tenant isolation and rollback guards. No new SQL is supplied.
- The browser fixture is synthetic (2,587 fixture catalogue rows); the actual shipped baseline catalogue and all hydraulic/pricing/PDF/database files are preserved byte for byte. The production catalogue count was not independently queried for this build. The isolated fixture uses mocked RPC responses; balance assertions come from separate isolated DB regression, not production transactions.
- Existing cost permission: roles without cost visibility cannot enter costing. Their legacy receipt access is intentionally not silently revoked, and the existing database allows cost omission. The new mandatory cost form applies to costing-authorized users. Enforcing a compulsory cost for restricted receivers would need a separate permission/workflow decision.
- No production/staging authenticated writes, deployment or migration. Not a production approval. No claim of exhaustive Windows, staff role, or unrelated module browser regression.

Raw browser test output in sibling release directory: `NATIVE_BROWSER_TEST_LOG.jsonl`. Reproduce with `node tests/v50119-browser-fixture.cjs`, on loopback port 8767; run the isolated DB regression with `node tests/v50118-db.cjs` and the existing PGlite dependency available.
