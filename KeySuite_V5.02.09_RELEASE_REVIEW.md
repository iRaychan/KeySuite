# KeySuite V5.02.09 Phase 01 release review

Local candidate based on KeySuite V5.02.08 FULL, SHA-256 `ceed7a6af12fa04971775ea1cb74214fcc46818114566f785fc8deaaaa2d50a4`. Production readiness remains pending.

## Root cause and changelog

- **001a.** The Brand Series heading and model aliases came from different resolvers. The heading used the active Brand Series record. The C4/C6 resolver required an exact engineering variant or a CHC base row. The reported VMS-to-VMS Base Sub Series row therefore labelled the navigation correctly but failed the C6 engineering-prefix lookup. A single active self-mapping for the exact brand and price group can now supply the selling prefix after the existing exact and CHC base lookups. Ambiguous rows remain unresolved. Variant aliases still use the established suffix convention. No mapping record correction is needed for the supplied case.
- **001b.** Product search and suggestions consumed the engineering model even when the list title had the selling series name. Labels and search now use the shared resolver while row keys and selector actions retain the engineering string. Dashboard and selector presentation use the scoped resolver where a brand context is available. CHC Pricelist shows the scoped label alongside the existing price group and saves by the original product ID. Product Cost uses the technical ID carried by the row action instead of reverse-engineering it from the rendered heading.
- **001c.** The same CHC transfer could carry an authoritative base model and a stale display or selling label. The receiving code could prefer that label, including a `G 20-50` display value, when the OEM lookup failed. Product C6 transfers now carry the request-bound brand and group, as C4 already did. The resolver derives the sale label from the engineering model and the active scoped mapping. A mismatched frame group cannot supply the scope. The screenshot alone does not establish which live route originally supplied G. A fixture confirmed that the quotation route now corrects a CHC payload that carries this stale display label. Genuine G catalogue records and legacy quotations retain their saved identities.
- **002.** The generated assembly description treated the mounting line as a continuation under the motor, and Quotation imported that indentation. Quotation now aligns generated ES, ISO and HSC mounting lines at ingress. Existing wording, motor tabs, capacity and header controls, print CSS, and the System Assembly formatter remain as shipped in V5.02.08.
- Version, release manifest, and relevant cache references now identify V5.02.09.

## Acceptance status

| Item | Status | Verified scope |
|---|---|---|
| 001a OEM mapping | PASS | Chromium and WebKit fixture resolved the screenshot's unbranded C6 row, unbranded C4, B.G.Reich C4/C6, M.O.S., an ES mapping and the unmapped fallback. |
| 001b Product display | PASS | Chromium and WebKit fixture rendered VMS 20 and VMS 20-50 and found the row by selling model. The row action retained CHC 20-50. |
| 001c Quotation identity | PASS | Chromium and WebKit fixture ran the real quotation receiver with a stale G label and a stub price lookup. The resulting heading and description used VMS 20-50 without a brand name. The price lookup received CHC 20-50 and G2. The editor showed RM3,510 and Unsaved changes, and Copy/Paste retained the description. The loaded G 20-50 fixture quotation kept its original wording. |
| 002 Quotation alignment | PASS | Chromium and WebKit fixture exercised the Quotation ingress and print-row renderer for ES, ISO and HSC. Flexible, Pin & Bush, and Tyre examples retained their wording. Chromium PDF renders confirmed the visual position. Manually edited and restored text retained the original indentation. |
| Complete matrix across customer/staff, all entry routes, native Safari and production | NOT TESTED | The isolated suite used fixture authorizations, BOMs and prices. It did not establish authenticated acceptance across every customer, brand, price configuration, or Product/Selection PDF. |

## Regression reconciliation

The V5.02.08 ISO fixture exercised 60 HP → 50 HP, Quote, Back to Selection, three repeat searches at 37 L/s @ 554 kPa, fresh datasheet state, and quotation status recovery after a simulated failed save. Chromium and WebKit passed. The fixture used 3BM60-4 and 3BM50-4, 30.47 kW shaft power and the expected FCL 224 coupling at 50 HP.

The V5.02.07 Chromium regression fixture passed the 3-second Quotation History hold, cancellation and confirmation gates, exact-row targeting, permission and backend failures, and PDF/Open/Delete alignment at narrow width. The selector fixture matched frame and viewport widths for C4, C6, CR, KV, BGF, BFI, ES and ISO at window widths of 1150, 1450 and 1600 pixels. Native Safari scaling remains unverified for this candidate.

For 001c, RM3,510 is the fixed fixture response from a lookup using the original model and generation. This checks price carriage and the identity passed to pricing. Live pricing, rarity, stock quantities, stock valuation and the full authority matrix were not independently reconciled. The engineering catalogues, pricing formulas, BOM calculation, System Assembly formatter, and Supabase files match the supplied baseline. Quotation and print output were verified on single-item fixtures. Multi-page output and every PDF template were not tested.

## Upgrade instructions

1. Keep a clean copy of the current V5.02.08 application and its deployment-specific configuration.
2. Extract the UPGRADE archive over the matching V5.02.08 FULL tree, or extract the V5.02.09 FULL archive to a separate review directory. Preserve relative paths. The upgrade does not remove any application files.
3. Use the resulting directory for review and verify that the application reports V5.02.09. No SQL migration, seed, or Edge Function change is required.

See `MODIFIED_FILES_V50209.txt` for the upgrade inventory. The companion evidence archive contains the before/after Product, Quotation editor and print-row images. Its model and price data are fixtures.
