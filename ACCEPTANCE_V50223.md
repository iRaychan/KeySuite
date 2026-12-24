# KeySuite V5.02.23 acceptance

This is a local release candidate. PASS below applies to the stated checks. Critical authenticated production acceptance is still outstanding.

| Bug | Status | Evidence and remaining acceptance |
| --- | --- | --- |
| 001 Mapped Stock Cost | PASS for targeted regression | Read-only production inspection identified two exact ES configurations and two valid priced positions. Chrome and WebKit covered eligible, excluded, lower-cost, higher-cost, missing-cost, nonmatching, no-stock and denied cases. The signed-in ES Costing Audit and all downstream surfaces still require staging acceptance. |
| 002 GWS Cost and actions | PASS for targeted regression | Chrome and WebKit opened Costing Audit for the exact tank SKU and routed Assembly to the tank section. GWS quote save and reopening were not tested with a real account. |
| 003 DP Pricelist card | PASS | Standard card structure, icon, title, description and gold action verified in the browser fixture. Its desktop grid and access checks use the existing shared implementation. |
| 004 Stock Cost blue | PASS | BFI-format historical source fixture shows the nonselected Stock amount and converted value in blue. Selected Stock uses pink and green. Invalid or denied cost is unavailable to the calculation. |
| 005 Dashboard Assigned Category | PASS for targeted regression | Shared pricing-category resolution returns the assigned name, Not Assigned for unassigned records, and no text on clear. The displayed name comes from the authorised category projection. A signed-in customer switch remains to be verified. |
| 006 DP V1.1 and HU2 | NOT TESTED end to end | Workbook reconciled to 47 active models. Local migration retained the legacy ID and preserved fixture prices and rarity. Chrome and WebKit verified the HU2 model row, one-set quotation payload, proportional two-set price, Assembly handoff and quotation description markup. Full authenticated receipt, reservation, serial search, quotation save/reopen and PDF export remain open. |
| 007 BHI and BSI/BSIN Assembly | NOT TESTED end to end | Chrome and WebKit exercised BHI and BSIN Product-to-Pumpset handoff. Isolated PostgreSQL exercised the installed archive guards with grouped lines, wrong customer and wrong configuration. Signed-in Pumpset-to-System and quotation creation/edit/copy/revision/PDF remain open. |
| 008 Unavailable Curve buttons | PASS for targeted regression | Shared layout hides unavailable Curve controls with a reserved slot. The fixture exercises visible G Curve and unavailable BRH/HU2 controls. Existing ISO and BSW per-model capability gates are retained. A complete family-by-family engineering browser run remains open. |
| 009 Product action size and font | PASS for targeted regression | Product rows share BFI-derived sizing and typography. Browser checks allow fractional-pixel rounding between equal-width grid tracks. Small-screen acceptance across every Product panel remains open. |

## ES 100-40 and BFI 10-3T

The inspected ES model had eight units in the selected `CI / SS / SS / MS` variant, four in each housing configuration. Both records share the exact material and mechanical-seal type Pricelist Link. KeyStock counted both. Costing treated Normal Group as an extra pricing dimension and required one configuration ID, so it returned no acquisition-cost candidate. By contrast, the demonstrated BFI configuration uses one exact phase/material SKU and passed the original lookup.

The fix allows Normal Group on an exact link and takes the greatest valid acquisition cost across applicable, available lots. A different ES material or seal type remains a different link. On the inspected ES records, seal faces and elastomer do not appear in stock identity. Their existing commercial adjustments are applied separately. An unrecognised extra dimension still requires an explicit configuration ID. The stock eligibility switch does not control what the authorised audit displays. Pricing formulas remain in place. An eligible Stock candidate can change the result when its converted cost is the highest.

## Release disposition

Production migration, deployment and authenticated acceptance are pending approval and completion. No production writes were made. The checked DP record had no physical inventory or commercial conflict. No acquisition cost was invented or exported. The native Safari WebDriver session timed out. Automated WebKit results are reported separately.
