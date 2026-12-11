# KeySuite V5.01.16 — Phase 002 corrective candidate
11 December 2026 | Baseline V5.01.15 | KeyStock V1.05

## Corrections included
- Restored compact C6-based Selection layout for CHC C4/C6, BGF, CR and KV, with responsive width handling and all four action buttons.
- Aligned BGF and KV Product Curve with C4 presentation without changing the hydraulic engine; Select and Plot remain distinct.
- Corrected actual System → Quotation duty transfer, capacity toggle, decimal input and unit independence across commercial editors; exact BOM tank approval wording.
- Repaired persistent engine baseplate tank options and price refresh; measured 12 px between Tank Size and fabrication information.
- Implemented controlled stock position cancellation with preflight, reason, confirmation and exact balances; original receipt, reconfiguration and history retained.

## Validation and release limits
The detailed 19-row acceptance matrix and actual browser/DB test results are in `KeySuite_V5.01.16_TEST_REPORT.md`. This is a review candidate, not an assertion of full staging or production acceptance. The latest KV data and ES selector remain intact. No production deployment, production migration, inventory deletion, quotation-history alteration, or GitHub action was performed.

This candidate **requires** its single new Supabase routine migration for stock cancellation/preflight. Install only after verification and separate authorization. See `V50116_MIGRATION_README.md`, `VERIFY_V50116.sql`, and `ROLLBACK_V50116.sql`.
