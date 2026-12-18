# KeySuite V5.02.10 Phase 01 release review

Local release candidate built from the supplied authoritative V5.02.09 FULL archive. The three uploaded parts reassembled into a valid ZIP with SHA-256 `90160a95eb242a2703135cb18d6c6fcedcb6e806892282b1d01958c89c2cd247`. The FULL package contains the complete application. The UPGRADE package overlays V5.02.09. Production readiness is pending authenticated staging acceptance and native Safari coverage.

## Changelog

- **001. Quick Pump Selection.** Run hydraulic checks in reusable, offscreen frames dedicated to Dashboard requests. Give each selector job a unique request ID and accept replies from its frame and origin. Ignore duplicate Check Pumps clicks during a run, resume a queued request after settings load, and identify unavailable or failed series while retaining successful results.
- **002. Costing.** Use the same ES/ISO material-key logic for Product options, ES/ISO selector payloads, ES lookup and Cost. Resolve ES catalogue IDs or exact engineering models with their suffixes intact. Check the customer’s Brand / Series pricing authorization on the ES Product quote path. Apply the customer category’s allowed sources in the existing shared calculation.
- **003. BFI Pricelist.** The table shows one model per row with independent Phase 1 and Phase 3 price and rarity cells. Save stays at the far right. Both materials and all three currencies use the same layout. Phase model labels and the 3 Phase T suffix remain available to the quotation and stock relationships.
- **004 and 008. Loading.** Run independent approved-session catalogue and profile reads concurrently. Load Brand, mapping, and Brand Series together. Show Dashboard after the essential access and customer initialization. Let quotation history and presence complete afterward. Render the costing dashboard and BFI Pricelist when opened. Reuse the CHC product list on same-generation reopen and the ES price grid for the same loaded data, currency, search, material order, and edit authority.
- **005 and 006. Stock.** Add quantity-only product badges and a shared package-search button before Note. The modal fetches authorized quantities when opened. It searches model, series, and configuration and shows Total, Reserve, Not Complete, and On Hand. Exact configuration lookup uses KeyStock identifiers and active product choices. Ambiguous and unlinked configurations display a dash. The new stock RPC returns quantity and configuration fields and performs reads only.
- **007a. Quotation items.** Add collapsed-header stock badges, automatic delivery defaults, manual overrides, tentative dates, partial quantities and balance delivery, custom text, and independent fabrication. The editor displays generated text at the end of the description. The print renderer uses the same wording generator. Item settings live in existing quotation JSON. Historical commitments load as saved and stock refreshes leave a restored commitment intact.
- **007b. General delivery.** New quotations receive the approved two-line wording in a single editable field. Page 1 uses that line break. Existing delivery values and custom template settings retain their stored text.

## Bug 001 root cause

Dashboard V5.02.09 sent a request through the same iframe used by interactive Selection. That frame could be navigated or reconfigured by page and brand transitions after the parent’s readiness check. Readiness also matched only the pathname, so a loaded document with different query parameters could satisfy it. Every series in a run shared a request ID, including different entries served by the same frame. A late response could therefore be associated with a later entry. The status branch also returned as soon as any result was visible, hiding failures from the completed status.

The V5.02.07 viewport stabilization and V5.02.08 ISO reset work addressed initial layout and hydraulic-state restoration. Those changes left the Dashboard’s shared frame lifecycle, request correlation, and partial failure reporting in place. The most likely shared failure path is a changed frame or an exception while processing its request. The supplied screenshots alone do not identify the live failing family.

The candidate uses separate Dashboard and interactive frame lifecycles and retains the existing 4.5-second frame readiness and 6.5-second response deadlines. On the real ISO and ES selector code with fixture customer authority, first and repeated attempts returned these results in Chromium, Chrome, and Edge.

| Duty point | ISO first model | ES first model |
| --- | --- | --- |
| 2.8 L/s at 20 m | ISO 65-50-160 | ES 32-13 |
| 37 L/s at 554 kPa | ISO 150-125-400 | ES 80-26 |

The fixture exercised a changed duty, an alternate customer, and returns from Quotation and ISO Selection. With a forced ES runtime error, ISO remained visible and the status identified ES and reported incomplete results. The actual Smartech customer and live network session were unavailable.

## Bug 002 root cause

Three request builders recognized stainless steel with a pattern matching SS304 or SS306. SS316 fell through to the cast-iron suffix builder, turning the selected SS316 into `SS316 / MS`. The ES price book contained the key `SS316`, so the existing exact configuration search could not return the USD price. Cost also constructed its material independently and could disagree with the Product quote route. The fix uses the catalogue rule and passes the approved material, seal, and elastomer separately. The legacy malformed SS316 key is normalized for a lookup without updating its stored record.

In the test fixture, ES 65-20 SS316 Carbon Ceramic / Viton recognized USD 914.55 at 5.5000 and returned RM 5,030.025 before charges, displayed as RM 5,030.03. Product Quote carried that base amount into the quotation. Selecting a fixture category with USD disabled returned no USD calculation, as expected. Additional fixtures resolved RMB 7,000 at 0.65 to RM 4,550, MYR 6,000 directly, and a permitted Stock source of RM 4,200. ES 65-20G selected its own USD 1,006 entry. Assembly and Quotation source lookup agreed on the USD base.

Customer Brand / Series Price Preference is a separate authorization check from the currency sources ticked in the customer’s pricing category. Live settings for the screenshot’s customer were unavailable. If that customer’s ES permission or USD source is disabled, access remains restricted. The full cost and authority matrix across all series, Stock cost freshness, and every assembly or System route still requires staging.

## Bugs 004 and 008 performance

Measurements below are elapsed milliseconds from the same Linux Cloud workspace. Login ran the real application login initialization with a controlled 80 ms delay for each fixture service call and seeded access data. It included entering a valid fixture account through the sign-in form and waiting for a visible Dashboard. Product and Pricelist timings used the package’s actual renderers with a small fixture catalogue, a 1440 × 1000 viewport, and browser layout forced on each run. The CHC Product rendering timings cover the shared VMS path. The fixture has limited model rows and precedes live stock network round trips.

| Operation | V5.02.09 first | V5.02.10 first | V5.02.09 repeat median | V5.02.10 repeat median |
| --- | ---: | ---: | ---: | ---: |
| Login to usable Dashboard | 1691 | 808 | 1699.0 | 808.5 |
| Product shared VMS path open/reopen | 13.9 | 14.2 | 7.2 | 3.0 |
| CHC Product to ES Product | 8.4 | 8.3 | 6.6 | 3.3 |
| Pricelist landing | 12.4 | 5.5 | 3.7 | 2.1 |
| CHC Pricelist to ES Pricelist | 28.6 | 17.6 | 16.3 | 3.1 |

Raw login attempts were 1691 / 1701 / 1697 ms and 808 / 808 / 809 ms. Product and Pricelist each used an initial attempt and four repeats. First Product opening varied across runs, and the measured warm opening improved materially. The Pricelist switch improvement came from avoiding repeated ES table construction and hidden pricing rendering. Initial login waited behind sequential independent catalogue fetches and nonessential history and presence. Brand mapping and series calls also ran sequentially in the baseline.

These measurements do not establish live 3 s login, 2 s first open, or 1 s reopen and switch targets. Full catalogues, staging RLS evaluation, network latency and auth refreshes, database load, and actual OEM configurations remain external dependencies. Actual first opening of the live brandless VMS account is **NOT TESTED**.

## Verification and reconciliation

| Scope | Acceptance status | Evidence and limits |
| --- | --- | --- |
| 001. First attempt, repeat, changed duties, alternate customer, return from Quotation and ISO Selection | PASS | Both supplied duty points ran through packaged ISO and ES engines in the three browser fixtures. |
| 001. One selector fails | PASS | An injected ES runtime failure preserved valid ISO results and named ES in the incomplete status. |
| 001. All brands, live Smartech context, production timeout frequency, Velocity Limit and Cold Item combinations | NOT TESTED | These live permutations were unavailable. |
| 002. ES SS316, exact 65-20/G identity, USD/RMB/MYR/Stock, disabled USD | PASS | Quote and direct pricing tests used the seeded prices and authorization described above. The Stock candidate was fixture data. |
| 002. Full live category, assigned staff, OEM, margins, every source and route | NOT TESTED | Requires an authorized staging database and accounts. |
| 003. BFI price and rarity columns for both materials and MYR/USD/RMB | PASS | Browser fixtures checked six columns, independent phase values and a distinct 3 Phase rarity across all six combinations. |
| 003. Live BFI writes, stock mapping, and all quotations | NOT TESTED | Save uses the existing RPCs. Live pricing records were unavailable. |
| 004/008. Login and warm Product/Pricelist execution | PASS | Measured in controlled fixtures with original and candidate packages. |
| 004/008. Live network performance targets | NOT TESTED | Complete catalogue and live authenticated timing remain outstanding. |
| 005. Exact stock badge, available and zero, distinct ES variants | PASS | ES 65-20 fixture changed from 12 for SS316 to 0 for SS304. ES 65-20G had separate stock. The SQL test preserved separate lot counts with reserve and incomplete units. |
| 005. Every KeyStock-linked Product series, options, device width, and production quantity | NOT TESTED | Other series and tenant-specific configurations need staging. An unresolved configuration shows a dash. |
| 006. Modal, search, quantity fields, and current-page state | PASS | Model/material search returned Total 17, Reserve 3, Not Complete 2, On Hand 12. Closing retained the Product search value. The migration fixture checked authorized, unauthorized, anonymous and cross-tenant requests and excluded cost and supplier fields. |
| 006. All working screens and real stock refresh timing | NOT TESTED | Fixture exercised Product; modal uses the shared Note header anchors. |
| 007a. Partial delivery, balance tentative, fabrication, toggle, paste, restored manual selection, and independent stock display | PASS | A 15-set item against 12 available generated balance quantity 3. A restored manual Ex-stock override survived stock changing to 0. Disabling Display Delivery retained settings and removed its wording while retaining fabrication. |
| 007a. Assembly pump-only identity, separate Motor, multi-pump System unknown | PASS | Fixture verified pump reference for a pump-plus-motor assembly, direct Motor identity, and unavailable for a System containing two distinct pumps. |
| 007a. Live full/zero/unknown permutations, manual overrides through live Save/Seal/Revision, all configurations and quoting workflows | NOT TESTED | Fixture exercised key controls, copied settings and restored item payloads. Complete authenticated persistence and all PDF templates still require staging. |
| 007a. Stock reference and automatic commitment for multiple distinct pumps in one System | PENDING APPROVAL | See the outstanding System decision below. |
| 007b. Two-line editable general delivery and printed cover, fabrication, internal stock omission | PASS | Chrome/Chromium generated PDF text preserved the explicit cover separation, included item fabrication, and omitted the stock badge. |
| 007b. Full set of historical sealed quotations and customer-specific templates | NOT TESTED | Saved text and settings remain sourced from those quotation records. Staging history was unavailable. |
| Commercial regression | PASS | Fixture covered four costing source types, exact ES identity and disabled-source handling. No price or rarity seed, multiplier, margin, commission, discount, or fuel data changes were included. |
| Commercial live reconciliation | NOT TESTED | Requires tenant price, category, stock cost and customer authority snapshots. |
| Engineering regression | PASS | Existing V5.02.08 test ran ISO 37 L/s at 554 kPa, 3BM60-4 to 3BM50-4, shaft power 30.4658 kW, FCL 224, three repeat selections, and save retry. Engineering data and calculations were byte-compared against the baseline. |
| Engineering full regression | NOT TESTED | All curve outputs, ES variants, Grade 3B display and every assembly/pumpset combination were outside the exercised data. |
| Stock regression | PASS | Local V5.00.93 ledger and V5.02.05 reporting regressions passed. The new read API passed reserve and incomplete reconciliation, read-only behavior, authority, and rollback. |
| Stock live reconciliation | NOT TESTED | No staging quantities, value history, repairs, or live tenant audit records were available. |
| Browser layout | PASS | Chrome for Testing 159 and Edge 159 exercised the specified fixture screens. The tentative balance controls fitted at 1440 × 1000. Chromium PDF output was text-checked. |
| Native Safari, browser zoom and supported-width matrix | NOT TESTED | Linux had no native Safari. Playwright WebKit also lacked required runtime libraries. The browser tests used their default zoom. |
| Production migration and release | PENDING APPROVAL | The read-only migration ran in a local PostgreSQL-compatible fixture. There was no production migration or GitHub deployment. |

## Outstanding System decision

System and grouped assembly items carry nested `pricingSource.assembly_items` or a Pumpset BOM. A combined item with one unambiguous pump uses that pump’s stock. A System containing distinct pumps needs an approved rule for the stock badge and automatic delivery, including how each pump’s required quantity is considered. Those items display unavailable stock and allow manual delivery while that decision is pending.

## Reproduction and files

Use the V5.02.10 sources and the commands in the upgrade guide. The modified-file list inventories the exact UPGRADE payload. The only new SQL changes add or remove the read-only availability function. Per-item quotation settings do not require a database schema migration.
