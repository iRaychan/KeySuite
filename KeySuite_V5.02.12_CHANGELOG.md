# KeySuite V5.02.12 changelog

Baseline is the supplied V5.02.11 FULL package, SHA-256 `f944fffde79635ef5c47cb96c096dbb9e4fb2004e458dd93159190b838d67309`. This is a local review candidate. The [acceptance report](KeySuite_V5.02.12_ACCEPTANCE.md) records the release gates.

- Product and Dashboard stock availability now sums equivalent configurations for the selected exact model and Pricelist Link. It respects tracked options and keeps confirmed zero distinct from an unresolved quantity.
- The Dashboard uses worksheet-verified Points 8–20 for ES and ISO trim selection, the verified C4 and CR staged curves, and BFI 1, 2 and 4. Existing curve asset files and technical chart calculation functions remain intact. Applicable Dashboard results include head shortfall and distinct speed variants.
- KeyStock adds a tenant-scoped model Stock Code, search by code in Stock Check and Quick Stock Check, the code in an individual stock card header, and a Stock Code management table with series selection, counters and bulk save. The additive migration is required for this capability.
- Ordinary bare-pump pricing for C4, C6, CR and KV uses the complete pump selling price, adjusted motor deduction and source-cost floor. The costing audit shows the calculation and CHC Product Cost now supplies catalogue motor specifications.
- The release label and application cache revision advance to 5.02.12.
