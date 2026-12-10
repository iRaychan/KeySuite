# KeySuite V5.01.15 — regression test report

**Review candidate only — NOT production-ready.** Test date: 10–11 December 2026 (MYT).

Baseline: V5.01.14.003 FULL. Working reference: V5.01.13 FULL. Target: V5.01.15. No production credentials, real inventory, historical quotes, or externally hosted application were modified. Tests use isolated synthetic fixtures and genuine source code, browser rendering and SQL functions.

## Final subitem acceptance summary

| Status | Count |
|---|---:|
| PASS in local scope stated below | 51 |
| FAIL — known incomplete requirement | 0 |
| NOT TESTED — full required qualification not demonstrated | 7 |
| Approved subitems | 58 |

**11/18 bugs have all their subitems locally passing in this matrix. 7/18 have pending/failed scope.** A local PASS covers only the observed test, not live production entitlement or all combinations. Even bugs with local PASS need the overall authenticated staging gate. No untested requirement is marked fully accepted.

## Expected versus observed, all 58 approved subitems

| ID | Approved expected outcome | Local status | Actual observation or gap | Evidence group |
|---|---|---|---|---|
| 001a | Compare Selection KV in the two supplied archives | PASS | Compared actual selector source; KV reference differs and baseline V1.8 data/core retained. Source verification hashes recorded. | Source |
| 001b | Compare Selection CR in V5.01.13 and V5.01.14.003 | PASS | CR selector HTML is byte-identical between the two originals; restored compact presentation in candidate rather than rolling back. | Source |
| 001c | Compare CHC and BGF shared components | PASS | G1 and BGF selector HTML match between originals; compared CHC layout and first-open behavior. | Source / Browser |
| 001d | Restore working compact Selection KV; preserve V1.8 | PASS | 1220px max layout, chart rendered and no clipped actions; 900px no overflow; six Product curves from old/new KV families, model RPM and invalid model tested. KV hydraulic data/core hashes unchanged. | Browser / Source |
| 001e | Restore working compact Selection CR | PASS | CR 32-3 curve renders, 1220px compact and no overflow/clipping at 1320px or 900px in Chrome and WebKit. | Browser |
| 001f | Repair blank Selection BGF | PASS | Persistent selector lifecycle avoids first-open opacity issue; BGF 350M rendered and no clipping/overflow in both engines. | Browser |
| 001g | Preserve CHC and ES Selection/hydraulics | PASS | G1 unchanged byte-for-byte, G1 curve works; ES curve and data/core unchanged. ES inherited 58px overflow at 900px WebKit is unchanged, not a new regression. G2/full product-family staging not exercised. | Browser / Source |
| 002a | Consistent Display Capacity across applicable routes | NOT TESTED | Shared quotation editor works on System and KV fixture, but complete authenticated Product List/Curve/Selection/Assembly/Pumpset/System and CHC/CR permutations not run. | Browser |
| 002b | Actual flow and head populate selected duty | PASS | Actual selected KV flow/head 30/30 passed through raw calculation fields; no inferred text needed for new item. | Browser |
| 002c | Enabled Capacity in Model/Item and description | PASS | New System -- 30 m³/hr @ 30 Mtr; matching first line, hide/show retains values, saved/reopened fixture retains suffix. | Browser |
| 002d | Independent actual DN and G connection sizes | PASS | DN80 x DN65 and G1½ x G2½ (Oval Flange) verified with standard shared helper. | Commercial |
| 002e | HP without unnecessary zeros | PASS | 5.50HP → 5.5HP; 30.00HP → 30HP; fractional values preserved by numeric formatter. | Commercial |
| 002f | Actual materials, seal and elastomer wording | PASS | Selected SiC v SiC / Viton preserved; ES Brass/selected seal validated; no invented grades. | Commercial / Browser |
| 002g | Normal description weight, no generated Markdown, preserve manual/history | PASS | Generated text no Markdown; ordinary model/description normal weight; intentional custom header remains bold; manual historic text round-trips unchanged; Keylargo and TESK PDF fixtures rendered. | PDF / Browser |
| 003a | Restore Display Capacity on System | PASS | Visible checkbox, default off and value controls disabled in actual editor fixture. | Browser |
| 003b | System capacity toggles and preserves values | PASS | 30 m³/hr @ 30 Mtr in item and description; toggle removes both without clearing raw fields; saved snapshot retains values. | Browser |
| 003c | Complete motor description | PASS | Generated full motor data used; supplied fixture 30HP 4Pole IE3 Motor (415V / 3Ph / 50Hz); system sample motor/manifold preserved. | Commercial |
| 003d | Pressure tank description | PASS | Approved/non-approved/unknown tank status, size and pressure and quantity tested using actual item data. | Commercial |
| 003e | Connection and material formatting | PASS | Shared actual connection, material and seal helpers used; asymmetric and oval cases tested. | Commercial |
| 003f | Global application across every applicable system/product family | NOT TESTED | Shared implementation and representative System, KV, ES materials fixture tested; not every family, brand or authenticated quote route. | Commercial / Browser |
| 003g | Consistent description alignment | PASS | Actual PDF fixtures verify hanging alignment and normal model text; six Keylargo/TESK layout checks. | PDF |
| 004a | Investigate RM788.68 discrepancy; identify actual stage | PASS | Screenshot arithmetic: 14,476.80 / .832 / .962 + 50 then divide .972 and .932 = 20,021.24; second 3.8% rarity stage = 20,809.92. Source stores consolidated fuel comparison but original draft leaves, then recalculates live rarity for audit. Actual historical customer record unavailable; not asserting its current rarity. | Commercial / Source |
| 004b | Reconcile Assembly trail with BOM, individual comparison stays separate | PASS | New Assembly calculation captures exact calculated leaves; old quotes retain stored amount and incomplete trace warning. Shared v50092 harness returned RM26,970 both handoffs, zero difference. | BOM |
| 004c | Shared/non-shared fuel allocation and full precision | PASS | Existing shared engine allocation preserved and tested in v50092 mixed component fixture; exact leaf fuel comparison carried into saved snapshot. | BOM |
| 004d | Per component source, brand (including zero), motor follows brand, qty/rounding | PASS | v50092 tested live motor stages, grouped qty, mixed pumpsets, dynamic and zero/No Brand, identical output and costing trails. | BOM |
| 004e | Global consistency across complete commercial route matrix | NOT TESTED | Direct and builder handoffs and shared pricing engine checked. Full authenticated Selection/Product/Product Curve/Assembly/Pumpset/System/Quotation across families remains untested. | BOM / Commercial |
| 005a | Correct partial description order and alignment | PASS | Six approved partial descriptions and engine example exact generation; hanging alignment fixture verified. | Commercial / PDF |
| 005b | Customer-supplied motor HP and Pole selection for all applicable routes | NOT TESTED | ES Product and Assembly actual browser: 30HP 4Pole to 40HP, frame100→125, no supplied-motor charge. Not all non-ES/ISO geometries or standalone coupling variants qualified. | Engine |
| 005c | Reference-only motor dimensions affect actual baseplate calculation | PASS | Actual ES fixture price 1,050→1,370 by changed geometry, Product and Assembly parity; motor not added/charged. | Engine |
| 005d | Fabrication pricing consistency | PASS | Product/Assembly baseplate price parity; engine fixture tank size change preserves RM1,260 fabrication. Manual override retained in source. | Engine |
| 005e | All six approved partial descriptions | PASS | Exact text assertions for P+B, P+C, P+C+B, P+M, P+M+C, P+M+B and engine/customer pump example. | Commercial |
| 006a | Tank Size dropdown S/M/L/XL/XXL and recalculation | PASS | All five selectable. M tank RM200/baseplate RM1,860/total RM11,230; XL RM400/RM2,110/RM11,480. Override persists upon reopen in fixture. | Engine |
| 006b | Layout spacing | PASS | Browser computed 12px group spacing. | Engine |
| 007 | Engine/Motor exact wording incl. partial pump supply | PASS | 120HP 3000rpm Water Cooled Engine; c/w Flexible Coupling & Baseplate for ES 100-32G Pump; 24V Batteries & Cable; Pump supply by customer. Supplied motor model hidden in generated text, identity retained. | Commercial / PDF |
| 008 | Permission checks against actual supplied components and precise denial | NOT TESTED | Fixture verifies only Engine, Baseplate, Coupling checked when pump customer-supplied; denied actual pump identified. Real user/brand/customer price-preference/RLS staging not accessed. | Commercial |
| 009 | Positive Fixed MYR overrides category source selection exactly | PASS | PEB 24LX RM250; decimal RM253.75×3=RM761.25 unrounded, no adjustments/brand/fuel, no enabled currencies needed. Nonfixed/missing remain unavailable; Product route no manual price prompt. | Commercial |
| 010a | Eligible batch cancellation and exact controlled restriction | PASS | Isolated reproduction using imported opening balances; eligible reversal preserves source records, dependent lot denied, purchase cancellation audit and request replay passed. Actual screenshot batches not touched. | Database |
| 010b | Controlled correction of all applicable fields, revision, serial reconciliation | NOT TESTED | Eligible nonserialized receipt quantity/date and opening correction verified; metadata/supplier audit implemented. Serial-tracked receipt quantity changes remain restricted pending reconciled serial workflow; not all field/role/concurrency permutations run. | Database |
| 010c | Consistency and highest eligible STOCK cost | PASS | Exact matching available complete unreserved 900 cost→800 when reserved or reversed; release→900. No eligible stock returns unavailable. Ledger correction and stock balance verified locally; simultaneous clients remain staging gate. | Database |
| 011a | New exact Brass MS and GP variants in specified position | PASS | Original existing amounts preserved exactly. New entries blank; protected RPC independently saves fixture USD 12.34, RMB 56.78, MYR 90.12 and rarity; GP separate blank. | Database / Source |
| 011b | New exact variant used globally across commercial and inventory routes | NOT TESTED | Exact KeyStock catalogue and ES selector integration tested; authenticated Product/Curve, clone/edit and Assembly/Pumpset/System/Quotation route matrix not completed. | Database / Browser |
| 011c | ES Performance PDF Page 2 Brass; correct seals | PASS | Actual rendered 3-page PDFs for both variants; page 2 Cast Iron, Brass, Stainless Steel, Mechanical Seal/Gland Packing respectively; original hydraulic data unchanged. | ES PDF |
| 012a | Initial default physical component quantity per applicable batch | PASS | New critical component created one per pump, linked part definition, receipt and legacy shortages preserved; one pump missing counted correctly. | Database / Browser |
| 012b | Exact four-column Critical → Impeller → editable CI / SS / BZ suboptions with quantity links | PASS | Actual browser four-column editor independent edit/delete/add, Hold 3s gate and physical Impeller 15 → CI 7 / SS 8 / BZ 0 in Chrome and WebKit. SQL verifies linked attribute, no duplicates, revision, tenant and permission denial; no inventory added by suboption changes. | Database / Browser |
| 012c | Independent physical quantity, complete units, restoration and missing tracking | PASS | Two removals from same affected unit remain one incomplete; present quantities derive total less actual missing. Restoring first component leaves incomplete, final restoration returns exactly one complete pump. Verified spare tracking independent. | Database / Source |
| 013a | Normal prefix and Label column; authorized editing | PASS | Prefix S/R persisted and tenant/revision validated, critical prefix rejected; Label shown, unassigned blank, Hold 3s protection verified, deterministic labels. | Database / Browser |
| 013b | Verified replacement splits 20 into 19+1 without inventory creation | PASS | Actual ledger test: replacement missing spare denied; valid donor consumed, removed housing recorded, same lot/date/location/cost, total 20, positions 19+1. | Database |
| 014 | Remove separate physical panel, functionality preserved | PASS | No Physical Component Availability summary in Stock Check; Critical Group contains actual component breakdown; separate spares and ledger logic retained. | Browser / Database |
| 015a | Compact material and optional label, exact available stock and FIFO | PASS | Configuration label helper compact, actual exact selected batch quantities; selected-batch oversell and held serial denied, no incomplete availability. | Browser / Database |
| 015b | Optional normal Reasons; required controlled reasons | PASS | Ordinary issue no Reason/Reference accepted; write-off without Reason denied; required correction/deletion and UI green reason tested; named normal/RPC validation revised. | Database / Browser |
| 016a | Optional customer/invoice/serial, counts/identity/eligibility | PASS | Customer ID and recorded name and invoice persisted; duplicate/count/unauthorized serial rejected, leading zero preserved, optional nonserial stock remains usable; actual selected reserve issue enforced. | Database / Browser |
| 016b | SN Search all status and history across tenants/brands | PASS | Actual case-insensitive exact and partial search of five fixture serials, including sold, reserved, incomplete, on hand and transfer/cannibalisation history; navigation position and SQL serial identity tested. Real cross-brand and authenticated staging still gate final acceptance. | Browser / Database |
| 017 | Time Frame position and full 15-column single-line log | PASS | 15 columns after Record panel with date range affecting log only; nowrap, synchronized horizontal scroll 80/80 and operator actual fixture name. Legacy missing metadata is blank. | Browser |
| 018a | + R − C mapping, selected batch identity | PASS | All four actual UI actions tested; correct movement form and selected position ID populated. C exposes replacement. | Browser |
| 018b | Auto-filled exact batch, date/available qty and selection method | PASS | Selected batch exact position, qty empty, manual batch selection; FIFO alternatives retained; exact stock never oversells other batch. | Browser / Database |
| 018c | Retain compatible stock fields across movement types | PASS | Actual issue→reserve→write off preserves position, qty, customer, invoice, reason and serial input; write-off reason required. Re-render retains compatible fields. Other combinations need staging check. | Browser |
| 018d | Actual input colors yellow / green / optional light red | PASS | Computed RGB 255,243,191; 223,240,216; 251,226,226 verified on controls. | Browser |
| 018e | C Cannibalise, equal aligned buttons, colors, existing edit protection | PASS | C light blue rgb(204,228,250); actual Hold 3s, editing actions; styling places all on one row, no Modify Stock display label. | Browser |

## Test execution evidence

The evidence folder accompanying the release contains logs, screenshots and PDFs. All generated values are fixtures except the supplied screenshot arithmetic and checked source hashes.

| Evidence group | Files and observed scope |
|---|---|
| Source | evidence/source-verification.txt — original ZIPs and protected datasets; actual reference/baseline comparisons. |
| Browser | evidence/chrome-final.log, webkit-final.log, browser-results.json, webkit-results.json, stock-final.log, stock-webkit-final.log; selector and stock screenshots; real headless Chrome and WebKit rendering with local data/RPC fixture. WebKit engine is not a signed-in Safari session. |
| Commercial | evidence/commercial-final.log — shared pricing and text logic, exact GWS Fixed route, permissions fixture, six partial descriptions and System tank/motor. |
| BOM | evidence/bom-final.log — v50092 direct and builder, price/trail, historical incompleteness and branding. |
| Engine | evidence/engine-tank-final.log and engine-tank-assembly.png — live browser baseplate reference and tank controls, save/reopen fixture. |
| Database | evidence/database-final.log — PGlite actual migration + real isolated stock RPCs, baseline fixture, linked customers, prices, corrections, reservations, serial eligibility, spare replacement, restoration, tenant denial, read-only verification SQL. |
| PDF | evidence/pdf-template-final.log, V5.01.15-Keylargo-long.pdf, V5.01.15-Keylargo-mixed.pdf, V5.01.15-TESK-short.pdf — six local template layout checks, saved snapshots and changed approved text. |
| ES PDF | evidence/ES-Brass-Performance-fixture.pdf and ES-Brass-Gland-Packing-fixture.pdf — actual 3-page ES performance reports; page 2 inspected with PDFKit text extraction. |

The intermediate Chrome ES report print conflicted with the report's automatic print script; retained log shows this test-harness race. The final harness removes only print scripts in isolated PDF rendering and both ES PDFs passed. Earlier PDF fixture expected obsolete bold model styling and tyre-coupling wording, in conflict with approved Bugs 002/005. Its failed pre-adjustment log is retained as evidence, and updated regression harness tests approved wording/style instead. An obsolete v50091 pricing harness did not establish compatible customer-selection state; the current successor v50092 passed. Neither old run is counted as a final passing requirement.

## Reproduction

In the extracted project, with Node dependencies jsdom, @electric-sql/pglite and playwright available (and Chrome/WebKit installed), run:

```sh
node tests/v50115-corrective-commercial.cjs
node tests/v50092-pricing.cjs
node tests/v50115-corrective-db.cjs
# Optional: regenerate synthetic browser state after the database suite
WRITE_STOCK_FIXTURE=1 node tests/v50115-corrective-db.cjs
KEYSUITE_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/v50115-corrective-browser.cjs
node tests/v50115-corrective-browser.cjs --webkit
node tests/v50115-engine-tank-browser.cjs
node tests/v50115-pdf.cjs
```

Use the environment appropriate to your test system; the actual run used local Node dependencies and browser executables. The browser harness blocks outbound requests and uses local source/assets/stubs, the PGlite database exists only in memory. The generated browser-state JSON contains synthetic fixture records, not production data. Do not run any receipt, cancellation or reversal examples against a live database.

## Remaining acceptance work

1. Finish serial-tracked receipt correction reconciliation (010b). Test all authorized correction fields, locked legacy lots, same-company and cross-company staff permission permutations; run real parallel request conflicts/idempotency against isolated PostgreSQL/Supabase staging.
2. Run all commercial routes against authorized staging for KV/CR/CHC/BGF/ES and other applicable families; customer price preferences and role/brand gates; real Product Curve and Selection to Assembly/Pumpset/System/Quotation, existing saved quotes, and cloning/editing. Non-ES/ISO reference geometries and complete PDF-template permutations need qualification.
3. Verify SN Search and log filtering on full staging data, real cross-brand coverage and actual user access.
4. Confirm staging migration pre-/post-snapshots, backup recovery drill and actual Safari/device testing. No production migration, data correction, GitHub push or deployment is authorized or performed.

## Scope accounting by bug

| Bug | Approved | Local PASS | FAIL | NOT TESTED |
|---|---:|---:|---:|---:|
| 001 | 7 | 7 | 0 | 0 |
| 002 | 7 | 6 | 0 | 1 |
| 003 | 7 | 6 | 0 | 1 |
| 004 | 5 | 4 | 0 | 1 |
| 005 | 5 | 4 | 0 | 1 |
| 006 | 2 | 2 | 0 | 0 |
| 007 | 1 | 1 | 0 | 0 |
| 008 | 1 | 0 | 0 | 1 |
| 009 | 1 | 1 | 0 | 0 |
| 010 | 3 | 2 | 0 | 1 |
| 011 | 3 | 2 | 0 | 1 |
| 012 | 3 | 3 | 0 | 0 |
| 013 | 2 | 2 | 0 | 0 |
| 014 | 1 | 1 | 0 | 0 |
| 015 | 2 | 2 | 0 | 0 |
| 016 | 2 | 2 | 0 | 0 |
| 017 | 1 | 1 | 0 | 0 |
| 018 | 5 | 5 | 0 | 0 |
| TOTAL | 58 | 51 | 0 | 7 |
