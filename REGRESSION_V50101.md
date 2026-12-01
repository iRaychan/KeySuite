# KeySuite V5.01.01 regression report

Status applies to the test scope shown. PostgreSQL tests used PGlite with isolated Auth fixtures. Browser tests used local assets and mocked transport. Production read-only evidence was used to diagnose AAB.

| Ref | Expected | Actual and evidence | Status |
| --- | --- | --- | --- |
| 01 | BGJ passes OEM group validation | Old RPC rejected BGJ. Migrated RPC accepted BGJ and rejected unknown groups. `v50100-staff-db.cjs --phase3` | PASS |
| 02 | OEM mappings persist and support lifecycle | Brandless BGJ create, database reread and edit verified. Existing frontend hold-to-delete path was not exercised end to end. | PASS for create/edit. NOT TESTED for UI deletion and reopening |
| 03 | BGJ keeps selected brand and selling model | Browser verified master automatic quote, O.K. Pump using an SPJ alias, and brandless BGJ with no prefix. | PASS |
| 04 | B and BCP registration remains valid | Brandless OEM save verified for both groups. The previous catalogue test covered 190 phase SKUs, costs and FIFO. Mapped B/BCP quote save, reopen and PDF were not run. | PASS for registration and database regression. NOT TESTED for mapped quote lifecycle |
| 05 | Unpriced items open the shared prompt | BGJ unpriced and STOCK-only with no eligible cost covered by the local browser fixture. | PASS |
| 06 | A valid source retains automatic calculation | BGJ auto quote inserted without the modal. Independent inherited-price fixture matched RM1,430 before the test modified its customer rule for additional cases. | PASS |
| 07 | Manual price survives refresh and reopening | Actual quote row serialized through the app, reloaded and refreshed at RM1,234.56. Remote save and revision was not exercised. | PASS for local reload/refresh. NOT TESTED for remote save and revision |
| 08 | Cancel preserves the current quote | Browser kept the previously inserted line. Actual quote-row fixture retained its existing item and template. | PASS |
| 09 | Product, Curve, Quick Selection, Assembly, Pumpset and System share fallback | Product and BGJ Assembly manual paths passed in Chrome. The pricing fixture passed manual System entry, Pumpset cancel, and two ES automatic handoffs at RM26,970. Full authenticated Curve and Quick Selection routes across all series were not exercised. | PASS for tested routes. NOT TESTED for full Curve and Quick Selection coverage |
| 10 | New Customer inherits MK's exact 23 series | Isolated SQL registration obtained all 23 keys and left non-assigned groups off. | PASS |
| 11 | Existing Live customers resolve from Role | AAB's live data explained the defect. The existing Live fixture adopted all 23 keys with the corrective migration. AAB was not changed. | PASS in fixture |
| 12 | Role edits update Live customers | Role scope edit updated linked Live Price keys in the same transaction. | PASS |
| 13 | Fixed conversion preserves effective settings | Owner commission change kept inherited discounts, margin, fuel and the current Price keys. Later role change left the Fixed snapshot intact. | PASS |
| 14 | Only Owner restores Live | Staff denied in fixture. Owner restore used the latest Role keys. | PASS |
| 15 | Role/customer intersection determines access | Database rejected both a Fixed key removed from the actor's role and an actor's new role key absent from the Fixed customer. Full authenticated Product, Cost, Curve and Quick Selection coverage is outstanding. | PASS for database intersection. NOT TESTED for all operational screens |
| 16 | Existing Staff financial inheritance remains correct | Fixture asserted category, commission, both discounts and margin, including explicit zero, plus automatic and overridden fuel. | PASS |
| 17 | Keylargo and TESK PDF amounts and layout | Six print layouts passed. Both two-page PDFs visually reviewed. Page 1 cover, Page 2 items, quantity 2, RM2,469.12 total, and aligned BGJ description. TESK retained amount-only columns. | PASS |
| 18 | Phase 02 remains intact | BGJ 8 models, 16 price rows, separate material costs and rarity, four drive descriptions and incomplete BOM status. Tested 26 sticky tables across 21 lists and all three cards. Performance curve PDF source remained byte-for-byte identical. | PASS for tested regressions |
| 19 | Full and Upgrade represent the same release | Archive integrity and exact V5.01.00 overlay comparison are recorded with both SHA-256 digests in the release folder. | See package verification |

Commands used from the source folder, with local dependency paths supplied by the test environment

- `node tests/v50100-staff-db.cjs --phase3`
- `node tests/v50100-bgj-db.cjs`
- `node tests/v50098-db.cjs`
- `node tests/v50100-browser.cjs`
- `node tests/v50092-pricing.cjs`
- `node tests/v50092-pdf.cjs --phase3`
