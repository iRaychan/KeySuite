# V5.01.04 acceptance and regression

PASS denotes a locally executed check. Fixture prices, customers and template settings in test PDFs are illustrative. Production writes, hosted sign-in and hosted deployment were excluded.

| Ref. | Expected behaviour | Observed and status | Evidence and limits |
| --- | --- | --- | --- |
| A | Independent Engine list with imported data, positive and unavailable price states | **PASS** 37 models, 31 priced USD rows, Air Cooled filter returns six models, USD edit reloads, all price blanks remain unavailable | Typed workbook comparison, browser test and PGlite. Stock and currency checks below. |
| B1 | Independent Engine entry in alphabetical B.G.Reich Product list | **NOT TESTED** menu entry and role routing implemented | Brand menu receiving real hosted scope was not exercised. Written alphabetical ordering governs the supplied placement screenshot. |
| B2 | Engine Product page, applicable model selectors and Cost / Assembly / Quote | **NOT TESTED** page implemented; individual methods executed in the quotation and assembly fixtures | Live Product permissions and all three button clicks were not tested end to end. |
| B3 | Approved Engine descriptions and intact commercial layout | **PASS** standalone Air and Water text, model identifier, JSON round-trip, two-item Keylargo and TESK fixtures | Browser test and representative PDFs. Engine-driven set quote, clone/revise and cross-user reopen **NOT TESTED**. |
| B4 | Shared Engine Category, highest enabled conversion or stock, full commercial pricing | **PASS** independent Engine lookup, three-currency comparison, zero Brand Margin, staff Role key, independent saved price, highest exact remaining Engine batch and FIFO | Browser and PGlite. Existing commission, discounts, shared fuel, non-zero margins and Live/Fixed fixtures passed their baseline tests. Engine-specific combined price parity, authenticated Compare and quote-only roles are **NOT TESTED**. |
| B5 | One driver in the Motor position and guarded replacement | **PASS** add into empty draft, cancel, Engine → Motor → Engine → another Engine, one driver and saved Engine metadata | Browser fixture. Hosted reload, live System transfer and complete set replacement with verified components **NOT TESTED**. |
| B6 | Compatible Flexible Coupling based on actual shaft, HP and RPM | **PARTIAL / NOT TESTED** Engine context is passed to existing coupling validation; missing supplier shaft dimensions block automatic coupling | Compatible physical coupling for supplied Engine models **NOT TESTED**. |
| B7 | Workbook-based geometry and exactly one tank charge | **PASS** ES frame and dimensional fixture, zero shaft-height difference, null weight, all five tank writes, RM350 fixture difference exactly once, no charge when using regular Motor base cost, missing Air Cooled mapping blocked | Browser test and import report. Verified finished weights and full ISO/BGJ fabrication quantities **NOT TESTED**. |
| B8 | Engine mode uses actual RPM and survives in the shared selector | **PASS** default Motor, mutual exclusion, 2900 and 3000 rpm ES, 1500 rpm ES, ISO one-page Engine selection, 25 HP water priority, unsupported poles, undersized warning, different calculated head at 3000 rpm | Browser and catalogue tests. Full Cost → Assembly → Quote navigation and Product/Quick Selection shell actions **NOT TESTED**. |
| B9 | One-page Engine curve with matching RPM and four curves, separate commercial cover | **PASS** all three Engine speeds, correct HP/RPM header, four curves, one printed page each, Motor and Bare Shaft three-page regression, both commercial fixtures two pages | Chromium PDF output, Poppler page count and rendered layout review. Safari print and all display options **NOT TESTED**. |

## Reproducible checks

- `tests/v50104-engine-browser.cjs` runs the ES and ISO frames with the real hydraulic solver, exercises price persistence and driver replacement with a mock REST backend, and renders QA PDFs when `KEYSUITE_TEST_OUTPUT` is set.
- `tests/v50104-engine-db.cjs` applies the Engine migration to a PGlite fixture with existing KeyStock/BGJ writers and the Staff scope functions. Checks migration schema, Owner and restricted roles, Engine exact configuration, empty tanks, and FIFO with the highest remaining landed cost.
- `tests/v50102-browser.cjs` passed existing Dashboard/Quotation routing, verified identity, Staff confirmation, VMS and ES component costing.
- `tests/v50092-pricing.cjs` passed existing commercial assembly, dynamic margin, carried prices and incomplete quotation handling.
- `tests/v50100-staff-db.cjs --v50103` passed the existing Live/Fixed, permission, retirement, quotation reference, and customer pricing tests.

Remaining release acceptance: verify real credentials and an owner-maintained Engine Category in staging, obtain supplier shaft dimensions, weights and missing tank data, verify compatible complete quotes through all entry points, and validate any unverified Staff/KeyStock/account permission paths. The packet is a local QA build and its PDF prices are test values.
