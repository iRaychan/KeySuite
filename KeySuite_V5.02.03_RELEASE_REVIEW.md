# KeySuite V5.02.03 release review

Baseline: supplied V5.02.02 FULL archive, byte-identical to the packaged V5.02.02 release. This candidate is for local review. The production site and production Supabase require separate approval.

## Changelog

- Selectors: moved Use Velocity Limit to the collapsed configuration row beside Engine. Flow and Head use matching controls. Dashboard keeps its Head-side switch and the existing account preference.
- Selection ranking: run the normal limited selection first, then evaluate hydraulically eligible candidates beyond the envelope. Display the latter under **Least Favourable — Velocity Exceeded**, including when the family has no normal recommendation.
- Selected-pump layout: aligned motor controls, dynamic metadata badges and Summary in ES, ISO and HSC. Applied shared drive-control alignment to selectors that use the CR-style header.
- Stock History: compact, centered Remark control, narrower customer column with the assigned quotation name for accessible linked customers, and in-place edit mode. Added editors for spare transactions and audited component-removal and retained-spare replacement corrections.
- Reservations: separated active reservations and collapsed history with independent case-insensitive searches and a status filter. Standardized the action and creation forms using the existing KeyStock colors and row layout.

## Acceptance

| Item | Status | Evidence and limits |
|---|---|---|
| 001a configuration row | PASS | Chromium verified the collapsed default and equal control dimensions. Expanded ES screenshot shows Engine and Use Velocity Limit in columns one and two. |
| 001b duty fields and saved preference | PASS | Chromium verified equal Flow and Head input and unit widths, removal from the Head row, ES account-scoped preference across Selection and Product, refresh, default-on and account isolation. The Dashboard retains the same shared preference binding. Signed-in production synchronization was not tested. |
| 002 least-favourable ranking | PASS | Chromium exercised ES at 130 m³/h and 40 m, including the warning, separate list and disappearance after switching the limit off. Dashboard DOM tests verified ordering, cold over-limit rows and a family with only over-limit results. ES/ISO/HSC share the selection classification path. |
| 003a model and motor controls | PASS | Chromium checked the ES alignment boundary and existing control arrangement. The other ES-style selectors share the layout. CR-style pages use equivalent shared layout rules for controls they already have. |
| 003b dynamic metadata labels | PASS | Chromium verified the Pole badge follows the BEP badge in ES. Frequency, duty count and impeller follow. Families with a different header retain their applicable values. |
| 003c Summary and KPI cards | PASS | Chromium verified the motor, last badge and Summary share a right edge on desktop. Existing four-curve and report regressions passed. |
| 004a Remark | PASS | Local browser verified expansion from the yellow control and the original Stock In remark remained visible and editable. The outer border and padding are removed by the scoped CSS. |
| 004b spare movement editing | PASS | Local database verified Spare Stock In edits adjust the original receipt and existing batch in one transaction without another movement. Other spare types permit reason/remark corrections. |
| 004c customer column | PASS | Chromium showed Quotation Assigned Save Name in place of the fixture's full company name. CSS caps the column at 9 rem. Unlinked or inaccessible legacy customers use the saved movement name. |
| 004d Cannibalise fields and inventory | PASS | Local database exercised stale revision, failed-component rollback, component and purpose changes, Remove → Replace → Remove, a different batch and revised pump quantity. The original event and audit trail were verified. Posted repairs, downstream dependencies and unavailable stock can block inventory corrections. |
| 004d global inventory correction coverage | FAIL | Existing V5.02.02 edits are preserved, but the broad request to make applicable fields editable across every posted movement type is incomplete. General posted Stock In/Out, transfer and reservation source/model/date reassignment is not implemented. Linked spare sale, adjustment and repair corrections are limited to reason and remark. |
| 004e editing and navigation | PASS | Chromium held the control on Stock History, confirmed the page stayed in place, moved to Reservations with editing active, then switched it off. The Manual Stock Models implementation remains in the source without normal navigation links. |
| 005a active/history and searches | PASS | Browser fixture verified independent searches, case-insensitive partial assigned-name matching, collapsed history and the Cancelled filter. History search includes model, stored customer and assigned name. |
| 005b automatic transfer | PASS | Browser fixture verified a partial Stock Out stays active and returning the balance moves the reservation into History without a refresh. Full fulfilment and zero remainder are covered by local database and classification tests. |
| 005c stock integrity | PASS | Local database verified the requested Total/Reserved/Available sequence 10/0/10 → 10/3/7 → 8/1/7 → 8/0/8. A repeat of the same fulfilment request did not deduct twice. A distinct full fulfilment left 7/0/7. Reservation and audit rows were preserved. |
| 005d existing reservation action form | PASS | Chromium checked field order, matching visible input heights, a single action row and the original stock actions. Screenshot uses a fixture reservation. |
| 005e both reservation forms | PASS | Chromium measured 40 px across visible Create inputs and dropdowns and across the action form fields. Quantity, Date, Invoice, Reference and Serial No. reuse the existing color tokens. The Create form preserves its original fields and contextual batch behavior. |
| Signed-in production and WebKit matrix | NOT TESTED | Local fixture and Chromium results only. Full family-by-family manual coverage, production permissions and browser session checks remain outstanding. |

## Reconciliation

- Commercial: the original ES priced variants and rarity values matched fixture data. ISO/SO price-grid tests and the exact Dynamic Seal Assembly/Quote regression passed. Catalogue, price and BOM configuration files were preserved byte for byte. No pricing migration or seed is included.
- Engineering: the ES engineering suite passed. In Chromium, ES, ISO and HSC retained full plot bounds and four-chart dotted rendering with the switch on. The PDF declaration condition and unchanged ES report content after page 1 passed. The 10.33 m/s constant and approved hydraulic equations were retained.
- Stock: local Postgres fixtures confirmed same-event edits, rejection without partial writes, spare receipt and donor reconciliation, position allocation and movement counts, reservation balances, access checks and the audit snapshots. The rollback test restores the V5.02.02 API and preserves stored movement rows.

## Database scripts

Apply only `supabase/migrations/20261214153000_v50203_stock_history_corrections.sql` after the V5.02.02 migration in an approved environment. Use `VERIFY_V50203.sql` to inspect the installed functions and grants. The rollback script restores the preceding API and intentionally keeps completed corrections, their audit history and the spare revision column.

## Evidence

The release folder includes the supplied before screenshots and local Chromium screenshots of the revised selector, the 130 m³/h least-favourable results and the reservation action form. The 130 m³/h screenshot is from Selection. Dashboard grouping was checked in a DOM fixture.
