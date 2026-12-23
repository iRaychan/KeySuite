# KeySuite V5.02.22

Local review candidate based on the authoritative V5.02.21 FULL package. KeyStock retains module version V1.05.

- Bug 001. Manifold shows Source Cost in MYR once, along with Pricing Type and Quoted Value. Cost, Assembly and Quote use the existing pricing calculation.
- Bug 002. The shared pricing engine keeps the exact mapped Stock Cost as audit evidence when the category excludes it from price selection. Eligible pricing still compares converted costs. The Stock figure shown comes from the highest positive, finite acquisition cost on eligible available lots for the matching configuration.
- Bug 003. DP has four independent Product series, a scoped Pricelist, fixed MYR selling prices and independent USD/RMB cost sources. The catalogue has 45 workbook models and one physical configuration per model. Product actions use the BFI layout, and DP displays a disabled Curve slot.
- DP uses the standard complete-pump transfer into the System Pumpset section. System drafts containing a DP pump require manual component selection. DP has no engineering Selection or curve output.

See the DP reconciliation, button standardisation and acceptance reports for evidence and release limitations.
