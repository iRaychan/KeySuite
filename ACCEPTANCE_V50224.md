# V5.02.24 Bug 001 acceptance

| Scope | Status | Evidence or remaining check |
|---|---|---|
| 001a Catalogue and configurations | PASS | Compared every ID, designation, rating, port and phase against the workbook. 20 base models, 17 M, 20 T. Three T-only identities verified. |
| 001b Product rendering and phase stock separation | PASS | Chrome and automated WebKit fixture verified filtering, search, reserved Curve position, 42 px actions, no Curve button and distinct M/T stock lookups. Navigation order verified in the existing B.G.Reich menu code. |
| 001b Signed-in Product against an actual KeyStock ledger | NOT TESTED | Browser quantity and authority responses were controlled fixtures. |
| 001c Pricelist layout, source conversion and configuration boundaries | PASS | Browser fixture verified separate currency section, phase availability, unset USD excluded and persisted fixture rate used. Isolated DB verified separate phase prices, amount constraints and tenant and staff policies. |
| 001c Real login/logout, authorized editing and persistence | NOT TESTED | Fixture session reset and database RLS passed separately. A complete signed-in save/relogin scenario is still required. |
| 001d Pricing and audit | PASS | Chrome and WebKit exercised the unchanged pricing engine for highest converted source, missing multiplier, Fixed MYR, assembly vs. quote routing and reference/selected Stock Cost. The actual audit modal was checked for blue reference and pink selected cells. |
| 001e Quotation description | PASS | Browser fixture checked exact generated text, leading 2, phase, voltage, motor rating, and line structure. Workbook examples reconciled. |
| 001e Quotation editor and generated PDF | NOT TESTED | Actual saved quotation editing and final PDF alignment require signed-in tests. |
| 001f Assembly and Quotation | PASS | Browser fixture verified one complete-pump line and native Pumpset route; isolated DB accepted its own phased commercial leaf in direct and nested inputs and rejected unsupported configuration or mismatched customer/company. |
| 001f Commercial persistence and System | NOT TESTED | System transfer and duplicate-motor guards checked in source. Save, reopen, edit, copy, revise, PDF, and unchanged historical snapshots require an end-to-end authenticated workflow. |
| 001g Exact KeyStock identity and Stock Check | PASS | SQL fixture guarded phase admission and stock event scope. Browser fixture verified exact quantities by phase and unchanged existing Quick Stock behavior. Shared Add Stock, Stock Card and expandable configuration paths reviewed in source. |
| 001g Stock lifecycle | NOT TESTED | Add Stock, location, Stock Code, full Stock Card and Stock Summary, reservations, out/return, history, serials, missing parts, repair and cannibalisation require real test transactions in the isolated KeySuite stack. |
| 001h Database RLS and series authority | PASS | Isolated SQL verified wildcard and explicit BDX catalogue access, BFI-only exclusion, tenant price isolation, Pricelist view/update distinction, anonymous denial and scoped stock event mutation. Commercial check exercised against a controlled customer policy. |
| 001h Signed-in permissions and evidence | NOT TESTED | Real staff/customer preferences, complete Full/Own/None coverage and audit read/storage on a signed-in stack are outstanding. |
| 001i Engineering restriction | PASS | Browser has no BDX Curve button. No BDX engineering selector, Dashboard Duty Finder source or curve assets were introduced. |
| Native Safari | BLOCKED | SafariDriver 27.0.1 did not respond to the session request within its timeout. Automated WebKit passed separately. |
| Production verification and deployment | PENDING APPROVAL | Read-only V5.02.23 function definitions were used for local migration compatibility. No production migration, inventory writes, or GitHub publication were performed for this release. |

PASS entries refer to the stated verification scope. This local candidate is unsuitable for a production readiness declaration until the outstanding signed-in checks are completed.
