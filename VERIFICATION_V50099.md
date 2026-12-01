# KeySuite V5.00.99 verification

Browser checks used a temporary Chrome profile with intercepts for local fixture files and mock RPC responses. Database checks replayed the actual SQL against local PostgreSQL fixtures using PGlite. No production messages were sent.

## Private Messages

| Expected | Actual | Status |
|---|---|---|
| Owner employee list | Browser fixture displays Salesperson. SQL returns enabled company members. | PASS |
| Normal User employee list | Browser fixture displays Owner. SQL returns the same eligible company members. | PASS |
| Employee search | Both roles see matches and the no-match state. | PASS |
| Existing conversation history | Existing direct fixture message was readable by sender and recipient after switching sessions. | PASS |
| New private conversation | Browser opens the selected conversation. First message persists in SQL. | PASS |
| Send and receive | The synthetic Owner and User exchanged messages. | PASS |
| New Group employee selection | Both browsers show the employee chooser. Archived invitee rejected by SQL. | PASS |
| Group messaging | Member reads saved group message and inbox returns one unread. | PASS |
| Conversation privacy | Same-company nonparticipant and cross-company account read zero direct and group messages. Anonymous directory read denied. | PASS |
| Loading, retrieval failure, empty directory | All three states exercised in Chrome, including recovery after opening before auth. | PASS |
| Actual Supabase Realtime notification delivery, cross-tab session behavior | Local tests exercised unread counts and UI, without a hosted staging Realtime service. | NOT TESTED |

## Staff form

| Expected | Actual | Status |
|---|---|---|
| Edit Staff one input per row | Baseline occupies several columns. New inputs share one x coordinate and unique y coordinates. | PASS |
| Add Staff layout and dropdowns | Add opened with the same form, linked-account and Category controls, and unconfigured preferences. | PASS |
| Left labels and right-aligned numbers | Inspected the Chrome rendering and asserted numerical alignment. | PASS |
| Consistent widths and heights | Staff profile and margin fields share the same grid and control styles. Visual fixture checked. | PASS |
| Save and reopen, preserve values | Existing migration fixture exercised creation, revisions, margins and fuel. Browser reapplied the staged preference values on reopen. | PASS |

## Hybrid pricing acceptance

Rows marked NOT TESTED below require the pending end-to-end integration unless specified otherwise. Adjacent checks can share evidence, but existing pricing results do not establish inheritance behavior.

| Ref | Expected | Actual | Status |
|---|---|---|---|
| 1, 2 | Create profile linked to an existing account | SQL created it and verified duplicate and foreign-company denial. | PASS |
| 3–4 | Staff registration creates a Live customer | Registration continues through the legacy customer workflow. | NOT TESTED |
| 5–10 | Inherit category, commission, set discount, final discount, fuel and all margins | The Staff values persist in their own profile. Effective customer inheritance is pending. | NOT TESTED |
| 11–14 | Staff section, All Series, individual series and persisted preferences | Chrome checked both B and BCP, select-all/clear-all and mixed state. SQL persisted and retrieved B and BCP. | PASS |
| 15–18 | Customers inherit preferences and display them. Live follows changes and Fixed remains independent. | Customer pages use the legacy preference store. | NOT TESTED |
| 19 | Role and commercial preference intersection across pricing | New configuration is inert for costing. | NOT TESTED |
| 20 | Unconfigured distinct from explicitly empty | SQL preserved null for the pre-existing row and an empty array after explicit save. | PASS |
| 21–22 | Existing and new Live customers follow the latest profile | Live customer linkage is pending. | NOT TESTED |
| 23 | Category change triggers Fixed conversion | Conversion handler pending. | NOT TESTED |
| 24 | Commission change triggers Fixed conversion | Conversion handler pending. | NOT TESTED |
| 25 | Set Discount change triggers Fixed conversion | Conversion handler pending. | NOT TESTED |
| 26 | Final Discount change triggers Fixed conversion | Conversion handler pending. | NOT TESTED |
| 27 | Brand Margin change triggers Fixed conversion | Conversion handler pending. | NOT TESTED |
| 28 | Fuel Charge change triggers Fixed conversion | Conversion handler pending. | NOT TESTED |
| 29 | Brand / Series preference change triggers Fixed conversion | Conversion handler pending. | NOT TESTED |
| 30–33 | Preserve other values and assignment, isolate Fixed profiles and other customers | Customer pricing snapshot and mode handling pending. | NOT TESTED |
| 34–35 | Cancel or save without change leaves Live mode intact | Confirmation and mode handling pending. | NOT TESTED |
| 36–38 | Contact, distance and terms edits leave Live mode intact | Live mode is pending. | NOT TESTED |
| 39–41 | Restore Latest Live settings, cancel restore safely | Restore control and mode handling pending. | NOT TESTED |
| 42–44 | Atomic override, concurrent Staff edits and denied normal-user mode changes | Staff preference SQL rollback and stale revision denial passed. Customer conversion remains pending. | NOT TESTED |
| 45 | Complete all six Customer A/B stages | See scenario below. | NOT TESTED |
| 46–47 | Recover confirmed customers and preserve independently configured customers | A read-only review was feasible. Recovery writes were outside this scope. | NOT TESTED |
| 48 | Exclude ambiguous customers | ABT classified for manual review based on the creator mismatch and an existing preference row. See recovery report. | PASS (dry-run classification) |
| 49–50 | Keep inherited confidential inputs server-side and enforce roles across routes | Anonymous, normal Staff and cross-company profile access checks passed. Effective selling-price enforcement is pending. | NOT TESTED end to end |
| 51 | Audit mode transitions | Staff preference audit verified. Customer mode transitions are pending. | NOT TESTED |
| 52–55 | Individual, Assembly, Curve/BOM, Quotation and manual calculator agree for inherited cases | Legacy regression pricing passed. Inherited scenarios are pending. | NOT TESTED |
| 56–58 | Correct selling prices before/after Live changes, Fixed changes and restore | Customer pricing mode not integrated into costing. | NOT TESTED |
| 59–61 | All price sources, 0% and nonzero brand margins, and fuel verified for inherited cases | Existing pricing and stock fixtures passed. Hybrid scenarios are pending. | NOT TESTED |
| 62 | No historical repricing after any transition | Preference migration left historical fixture values as stored. Mode-transition case pending. | NOT TESTED |
| 63–64 | Existing and Owner-created customer workflows | New end-to-end registration regression was not run. | NOT TESTED |

### Customer A/B scenario

| Stage | Expected Staff / A / B | Actual | Status |
|---|---|---|---|
| Create A | 16.8% / 16.8% Live / absent | Live customer creation pending. | NOT TESTED |
| Set Staff to 20% | 20% / 20% Live / absent | Live effective resolver pending. | NOT TESTED |
| Override A | 20% / 18% Fixed / absent | Conversion pending. | NOT TESTED |
| Create B | 20% / 18% Fixed / 20% Live | Live customer creation pending. | NOT TESTED |
| Set Staff to 25% | 25% / 18% Fixed / 25% Live | Hybrid effective resolver pending. | NOT TESTED |
| Restore A | 25% / 25% Live / 25% Live | Restore pending. | NOT TESTED |

## Baseline checks

| Expected | Actual | Status |
|---|---|---|
| Keep previous duty separator correction | `v40001-selector-brand.js` is identical to the provided archive. | PASS (byte comparison) |
| Motor replacement pricing and fuel | Existing V5.00.98 fixture calculated RM4,730 original, RM4,510 with replacement and RM4,730 after restore for CHC C4, CHC C6 and CR. Assembly and reopened pricing matched RM4,510. The fixture fuel charge was approximately RM3.17. | PASS |
| CHC C6 curve and technical dimensions | The 15-to-10 HP fixture preserved the curve and produced 855/435/1,290 mm and 147 kg. | PASS |
| B/BCP catalogue and phase pricing, stock costs and FIFO | Existing browser and database suites passed, including 190 phase SKUs, eligible stock cost and FIFO issue. | PASS |
| KeyStock V1.05 regression | SQL verified receiving corrections, FIFO, reservations, missing parts and restoration. UI fixtures verified filters, movement, time frame and state. | PASS |
| Commercial brand/model identity, mixed pumpsets and brand margin | V5.00.92 pricing fixture returned matching RM26,970 prices across both quote handoffs and verified dynamic margin, zero margin, brandless and audit reconciliation. | PASS (legacy pricing) |
| Quotation description guide | Existing Chrome fixture passed both guide layouts and resizing. | PASS |
| V5.00.91 pricing audit fixture | Both the supplied baseline and V5.00.99 failed at the same assertion setup because the fixture could not read `rows` from a missing audit object. | FAIL (pre-existing) |
| Live/Fixed customer or conversion screenshots | These screens require the pending integration. | NOT TESTED |
| Full legacy KeyHQ static integration check | The old script expects the V4.29.23 launcher token. It reports the same failure on the untouched baseline. New messaging behavior has direct browser and SQL coverage above. | FAIL (pre-existing test expectation) |
