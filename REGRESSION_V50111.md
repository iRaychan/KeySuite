# KeySuite V5.01.11 local regression report

Browser tests used the application, catalogue and pricing code from the build. Auth, staff preferences and quotation persistence were served by local fixtures. Database tests used an isolated PGlite database. Production quotations RC-2612-0475 and RC-2612-0476 were reference images only. Test fixture prices outside the exact Manifold reproduction are not production price comparisons.

## Bug 001 · Quotation handoff

| Scenario | Expected | Actual | Status |
| --- | --- | --- | --- |
| HSC 250-200-520 at 800 m³/hr @ 85 Mtr, repeated in-flight Quote click | One priced complete set, selected commercial identity and no fallback | One RM 81,210 fixture line, B.G.Reich Horizontal Split Case Pump, 420HP 4Pole IE3, 415V / 3Ph / 50Hz, DN250 × DN200, CI / SS / SS / Mechanical Seal, flexible coupling and baseplate | PASS |
| HSC 250-200-520 at 800 m³/hr @ 92 Mtr | One priced set, correct required duty and no fallback | One RM 81,210 fixture line with 92 Mtr and the correct model, motor, material and connections | PASS |
| Cost genuinely unavailable, authorized customer | HSC manual price prompt; cancel adds none; confirm adds one | Cancel kept zero rows. Confirm inserted one RM 31,000 manual-price HSC row | PASS |
| Unauthorized customer | No quotation row or manual price prompt | Access-denied message, zero rows and no prompt | PASS |
| Product list and Product Curve | Bare shaft from Product; complete HSC configuration from curve | Product produced one bare-shaft item. Product Curve produced the correct motor and selected mounting configuration | PASS |
| Assembly / Pumpset → Quote | Transfer the BOM and reject a denied HSC component | Allowed HSC draft transferred as one line. Denied draft added zero rows | PASS |
| System → Quote with denied HSC in nested BOM | Reject the nested pump even when included in a grouped Pumpset | System contained the transferred pumpset and denied Quote created zero rows | PASS |
| Dashboard Quick Selection → HSC → Quote | Open the right model, apply the same priced-quote behavior | Real Quick Selection returned HSC 250-200-520 and opened its selector. Quote was independently tested in that selector, without chaining the Dashboard click and Quote in the same test | NOT TESTED end to end |
| Authorized System → Quote | Carry the approved BOM price into Quotation | ES engine system fixture carried RM 43,920 from a two-unit RM 21,960 pumpset. Authorized HSC System Quote was not exercised | PASS for ES; NOT TESTED for HSC |
| ES and ISO representative cases | Preserve sizing and driver routes | Browser suite exercised ES/ISO duties, bare-vs-Engine mode and ES driver transfer. ES engine direct, assembly and system quote calculations agreed | PASS |
| Representative CHC, CR and KV quote workflows | Existing independent pricing and routing produce the right items | Full quote workflows were not replayed. Legacy CR and KV checks failed on the exact baseline too (see below) | NOT TESTED end to end |

## Bug 002 · Standalone Baseplate

| Scenario | Expected | Actual | Status |
| --- | --- | --- | --- |
| ES checkbox position | Box immediately left of label, vertically centered | Browser bounds matched within 1 px | PASS |
| ISO checkbox position | Same shared layout | Browser bounds matched within 1 px | PASS |
| ES Motor → Water Engine → Motor → Engine; Air Cooled | Driver controls operate and existing overrides survive | 60 HP engine geometry showed L3 1,706 mm; length quantity 3 and XL tank choice were restored after toggling. Air Cooled hid the tank control | PASS |
| ISO reference, Water Engine, dimensions and cost | ISO book and frame remain independent | Browser fixture returned available ISO geometry and price; ISO and ES rates remained independent. The ISO Motor → Engine → Motor reversal was not replayed for a populated model | PASS for geometry and cost; NOT TESTED for full ISO reversal |

## Bug 003 · Commercial scope

| Scenario | Expected | Actual | Status |
| --- | --- | --- | --- |
| Owner and staff, HSC explicitly enabled | Both role and customer must allow it | Owner scope plus saved HSC allowed pricing. Sales role denied HSC without its role key and allowed it with the key | PASS in browser fixture |
| HSC disabled for the customer | A role grant alone cannot price or quote HSC | Fixture rejected HSC transfer and the manual fallback. Quick Selection continues to resolve price preference through the shared series registry | PASS in browser fixture |
| Save and reopen customer preference | Explicit HSC tick persists | Saved series keys, forced a fresh read and saw HSC still enabled | PASS in browser fixture |
| Partial brand and All Series | Partial stays partial; explicit All Series ticks all listed choices | Partial card with HSC unchecked remained partial. Clicking All Series explicitly selected HSC and set the full indicator | PASS in browser fixture |
| Staff-linked Live and Fixed modes | Live follows inherited access; Fixed retains saved choices | HSC browser fixture resolved Live with HSC on and Fixed with HSC off. Existing PGlite staff suite confirmed inheritance, Fixed snapshots, role restrictions and owner restore | PASS in fixtures |
| Existing intentionally disabled permission | Remain disabled without explicit approval | Fixed profile kept its unticked HSC. No V5.01.11 migration or permission backfill | PASS in fixtures |
| Cross-entry permission enforcement | Product/Selection/Assembly/Pumpset/System/Cost/Quotation honor scope | Tests covered selector denial, allowed Product and Product Curve, allowed/denied Pumpset, and denied nested System. HSC Cost and re-saving a previously permitted HSC quotation after revocation were not exercised with authenticated staging accounts | PARTIAL — NOT TESTED for remaining routes |
| Automatic new-series initialization | Follow an approved policy that preserves intentional exclusions | Existing policy uses explicit customer keys and role-derived Live profiles. An automatic customer backfill rule for full/partial brands was not established | NOT TESTED — policy confirmation required |

## Bug 004 · Manifold Only

| Scenario | Expected | Actual | Status |
| --- | --- | --- | --- |
| GI 2.5-inch, two pumps, threaded 10 Bar, 24L 10 Bar tank × 1 | Model stays independent; description matches reference | Model remained `Manifold 2.5" · 2 Pumps · Thread @ 10 Bar`. Description showed 2.½-inch inlet/outlet, valve and gauge lot labels, and `24L 10Bar Pressure Tank @ 1 no`. Fixture total RM 3,310 before and after tank description selection | PASS |
| SS 3-inch, three pumps, flanged 25 Bar, 60L 16 Bar × 2 | Dynamic size, material, pump count, rating and quantity | Model showed three pumps and 25 Bar. Description gave SS 3-inch manifold and `60L 16Bar Pressure Tank @ 2 nos` | PASS |
| No pressure tank | No pressure-tank description; same manifold price | Tank line absent and price matched the prior manifold configuration | PASS |
| Keylargo and TESK PDFs | Cover on Page 1, item begins Page 2, correct description | Both fixtures printed two pages with the five description lines on Page 2. Both rendered PDFs were visually inspected | PASS |
| Clone, Copy/Paste and item reload | Preserve model, price and description | App clone, clipboard and row reconstruction produced identical description values | PASS |
| Save, reopen, seal and revise | Preserve the description and sealed original | Mock persistence returned the same description. Revision received its own number; the original remained sealed and unchanged | PASS in browser fixture |
| Hosted historical sealed quotations | Preserve originals | No production records were accessed or changed. The local sealed original passed the revision test | NOT TESTED in production |

## Previous functionality

| Scenario | Expected | Actual | Status |
| --- | --- | --- | --- |
| HSC workbook-derived zero-flow power | Keep the second-point × curve-factor calculation and units | WebKit passed zero-flow screen and PDF traces in kW and HP, another workbook factor, and a missing-factor case | PASS |
| HSC curves, impeller and motor / engine sizing | Preserve hydraulic values and layout | At 800 m³/hr @ 85 Mtr, 515 mm impeller, 420 HP motor and 400.42 HP required Engine; chart bounds fit and Engine switching preserved the hydraulic metrics | PASS |
| Fixed Battery & Cable and Baseplate Tank, fuel and customer brand margin | Preserve fixed deltas, audit display and margin staging | Chromium checks passed individual and assembly pricing, carried quote prices, fuel comparison and 0% / 10% brand-margin cases | PASS |
| Source currencies and stock | Preserve per-currency source costs and FIFO | PGlite verified Engine USD/RMB records, independent ES USD/RMB/MYR configurations, Engine FIFO and HSC variant-specific highest remaining stock price | PASS |
| Shared ES/ISO rates, ES rarity and HSC display settings | Preserve prior migrations and role isolation | PGlite passed shared costing and conflict rollback, ES rarity persistence and HSC independent display-setting rows | PASS |
| Legacy V4.28.58 CR test and V5.00.91 fuel fixture | Fixture should initialize a current price book | Both crashed before assertions, because the old harness omits the Customer Selection module. Same errors on V5.01.10 | FAIL — existing harness |
| Legacy V5.00.17 KV fixture | Fixture catalogue count matches assertions | Expected obsolete 39-row catalogue, got 297 on both builds | FAIL — existing harness |
| Legacy V5.00.60 KV/CHC browser harness | Starts a selector fixture on a configured origin | Harness hard-codes a local server and old model count. Static assertions ran before browser navigation; no selector run was recorded | NOT TESTED via that harness |

Chromium entry point: `node tests/v50104-engine-browser.cjs --v50111` with local Playwright and Chrome. WebKit hydraulic entry point: `node tests/v50104-engine-browser.cjs --hsc --webkit`. Database entry points: `node tests/v50104-engine-db.cjs` and `node tests/v50100-staff-db.cjs` with PGlite. No staging sign-off or production deployment is recorded.
