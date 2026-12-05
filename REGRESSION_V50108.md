# V5.01.08 functional and regression report

Tests used the exact supplied V5.01.07 baseline, local Chromium and macOS
WebKit browser fixtures, Node assertions, and local Postgres through PGlite.
The pricing test records are fixtures.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| 001, HSC selector manual battery | None at open, then both 12V and 24V selectable without voltage metadata | Browser selected each option. Payload contained the selected voltage or null for None. | PASS |
| 001, priced Assembly driver | Keep one Engine BOM item and apply battery price once, independently of the tank | Fixture 24V price RM275 was included in one Motor-position Engine item. Baseplate retained independent S tank RM350. The Engine description included the aligned accessory line. | PASS |
| 001, blank, zero and saved price | Blank is unavailable. Explicit zero remains usable. | Local browser priced a zero accessory for a model without voltage mappings, saved RM275 for 24V and reloaded both. Database fixture verified null and zero separately. | PASS |
| 001, complete routing for every family | ES/ISO/HSC preserve 12V and 24V through all save/reopen and Motor-return routes | Selector and shared Assembly unit paths were exercised. Complete 12V and 24V authenticated round-trips across every family and each route were outside the fixture coverage. | NOT TESTED |
| 002, HSC responsive container | Main and three auxiliary charts fit at default zoom | WebKit direct view measured 1280 px viewport and scroll width, with auxiliary edges at 1253 px. Chromium measured 1280 px and auxiliary edges at 1254 px. The integrated Product Curve also checked shared ES frame styling and viewport bounds. | PASS |
| 002, native Safari app at 100% | Full dashboard and Product Curve matrix | Safari WebDriver refused the session because Allow Remote Automation is disabled. The macOS WebKit result is reported separately above. | NOT TESTED |
| 002, hydraulic data and arithmetic | Shared polynomial, valid source ranges, independent flow/head/speed and one evaluator for chart and PDF | Numeric comparisons against the imported raw source are in the technical report, with reduced diameter, non-unit synthetic flow exponent and speed tests. Output motor and engine curves retained matching hydraulic markers. | PASS |
| 002, independent HSC settings | Device and account saves preserve ES | Browser saved HSC independently of a separate ES value. Postgres applied the migration, wrote distinct ES/HSC rows and rejected a cross-account write. | PASS |
| 002, Quick Pump Selection | HSC entry can solve and return the supported model | HSC-only Quick Pump Selection returned HSC 250-200-520 at 400 m³/hr and 60 m. | PASS |
| 002, representative ES regression | Keep the baseline ES hydraulic trace | At 80/80, Ø245 at 2900 rpm still gave 83.540118 m, 66.738423% and 36.581645 Brake HP. | PASS |
| 003, catalogue presentation | ES-style action order, split options, grouped model count, disabled curves | Browser HSC 250 group contained 4 rows, one enabled Curve, and Cost / Curve / Assembly / Quote. Bronze and Gland Packing carried to Curve. Back retained the group and seal. | PASS |
| 003, commercial routes and all options | All six materials resolve to saved source prices and honour access through each entry point | Existing six keys are composed from Material plus seal code. Browser tested an imported USD price and an unavailable model/variant, plus the Bronze / Gland Packing Curve handoff. Full authenticated HSC Cost / Assembly / Quote matrix remains unverified. | NOT TESTED |
| 004, HSC report example | 420 HP / 315 kW and 3BM420-4 at 800/85 | Selected 420 HP, 38.4% service factor, legal 335 HP manual choice, warning for 270 HP, and no synthetic choice above the catalogue maximum in the test. | PASS |
| 004, dimensions and performance PDF | Three Motor pages, one Engine page, original drawing, flange ratings and supported dimensions | Generated and visually inspected all four A4 pages. Motor sample includes frame-derived dimensions and 3798 kg. Engine sample retains one performance page. | PASS |
| 004, every Motor family | Representative existing CHC, CR and other integrated workflow results | ES and ISO selectors passed. Legacy CHC/CR combined harness `v50097.cjs` stops on missing Account Picker fixture setup in both V5.01.07 and V5.01.08. Other family, supply, and live 420 HP costing/coupling price matrices remain unverified. | NOT TESTED |
| 005, cost control styling | Matching compact widths, right-aligned amounts and both buttons say Save | Both inputs measured 144 px with matching left position and enough text width for 1,000,000.00. Saved prices show two decimals and positive green styling. | PASS |
| 005, protected independent updates | Hold, countdown, save and re-lock per panel | Browser tested a canceled hold, successful independent tank and battery writes and price reload. Existing failed-save handling retains edits. Failure injection for both individual accessory panels was outside this run. | PASS |
| General pricing and quotation | Preserve margin, brand, customer pricing, eligible stock, FIFO and quotation layout | Local tests passed brand and zero-margin parity, existing ES route price RM21,960 per set, two-set System quote RM43,920, staff parity, HSC exact stock variant/highest batch and Engine FIFO. Both Keylargo and TESK local quote layouts retained Page 1 cover and Page 2 items. | PASS |
| General historical re-open | Existing production quotations and revisions remain accessible | Local staff and pricing checks covered existing references and snapshots. Production quotation history, pagination and saved documents were outside this test. | NOT TESTED |

## Data and environment limitations

- The original HSC workbook was unavailable for this turn. Fit verification
  used the baseline's raw extracted stations plus workbook reconciliation.
  The technical report lists measured deviations from those stations.
- HSC fabrication source prices, Engine mounting data and total Engine
  pumpset weight remain unavailable unless configured or supplied. Motor
  75% efficiency and power factor for 3BM420-4 are absent from the source.
- Starting-voltage compatibility is a manual responsibility. No mapping was
  inferred. Prices in the screenshots are local fixture values.
- The selected HSC motor's fit uses the existing ES polynomial degrees.
  For HSC the first positive reference station defines the displayed power
  range because there is no source shutoff shaft power. Other curves retain
  their source flow bounds.
- The portfolio includes after screenshots. The supplied V5.01.07 screenshots
  and Motor report provide the corresponding before references.
- GitHub deployment, hosted migration, and production writes were excluded.
