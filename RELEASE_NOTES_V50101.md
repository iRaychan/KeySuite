# KeySuite V5.01.01 Phase 03

Baseline is the supplied V5.01.00 FULL archive. The release is a staging candidate. Review both migration scripts before deploying.

- Register BGJ, B and BCP in the OEM mapping validator. BGJ uses its selected selling brand or the intentional brandless mapping and preserves the OEM model alias.
- Reuse Enter selling price for unpriced products and assemblies. The entered MYR amount is a fixed quotation selling price. BOM details record unavailable costs separately.
- Derive Live customer's Brand / Series Price Preference from their linked user's individual Role assignments. Staff still supplies the pricing category, commission, discounts, margins and fuel charge. Fixed customer settings are retained and Restore Live returns to the latest Role assignment.

## Upgrade order for a staging database

1. Start with the V5.01.00 application and database baseline.
2. Review and apply `20261201141429_v50101_commercial_scope.sql`.
3. Review and apply `20261201141627_v50101_refresh_existing_live_preferences.sql`. This separate data correction updates only changed Price keys on linked Live customers, including the type of record reported for AAB. It preserves independently entered and Fixed preferences.
4. Overlay the UPGRADE archive without deleting application files or data. Run the authenticated staging checks in the regression report before production approval.

The legacy Staff preference column stays in place for compatibility. Role Brand / Series assignment is the live source. Live commercial inheritance uses a linked Staff profile. The existing customer flow remains available for accounts without one.

## Deferred work and qualification

BGJ baseplate calculation and Pulley & Belt sizing and costing require approved formulas. They are available in the manual quotation description and recorded as incomplete for cost and BOM review. The attached regression report distinguishes isolated tests from unverified authenticated workflows. Production was queried read-only for the AAB diagnosis. Supabase production, frontend hosting and GitHub received no writes.
