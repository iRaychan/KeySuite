# KeySuite V5.01.17 — Phase 003 corrective review build

**Date:** 11 December 2026 (Malaysia)  
**Exact input baseline:** `KeySuite_V5.01.16_FULL.zip`  
**Baseline SHA-256:** `43b0ceb346a1889a54e1fd603eb84c0f81bcb0f715389516b33f7fa796a872c5`

This is a local review candidate for user verification, not a deployed release. Four approved bugs / ten subitems are included. No GitHub push, production Supabase migration, production inventory movement, or historical quotation change has been performed.

## Corrections

| Bug | Change |
|---|---|
| 001 | Initialize embedded Selection documents at a measurable native container width after the application is visible. Keep their geometry stable on navigation; remove CHC's repeated conceal/reload/pixel-width recovery loop for the affected selectors. BGF, CR, KV, C4 and C6 fill the native iframe viewport. Preserve BSW/HSC paths, Product Curve and engineering logic. Native Safari also reproduced hidden-frame scaling in BFI, ES and ISO; extend the same parent initialization there without redesigning their layouts. A narrow BFI action-row correction prevents its last button clipping. |
| 002 | Center the actual @ text vertically against Capacity/Head labels, inputs and units in the shared System/Pumpset and Quotation forms. Preserve the horizontal row, 13px label size, numbers, decimals, automatic tick state and commercial unit behavior. |
| 003 | Critical Group now shows exact component/specification rows with Present in pumps, Separate spare stock and Total physical, with green +, red − and Repair controls. Purchase, sale/adjustment and compatible repair use individual independent receipt batches and retained donor stock. All changes use atomic role-checked RPCs, audit entries, matching model/part/specification validation, FIFO or explicit Selected Batch, and nonnegative quantity checks. Purchased spare stock never counts as a complete pump. |
| 004 | Permanent human-readable batch number `YYMMDD-XXX`. The Selected Batch control displays only the number while keeping the existing position UUID as its transaction value. A single daily sequence per company covers pump and purchased-spare lots; historical lots receive deterministic numbers, and date corrections/cancellations do not rename or reuse numbers. |

## Use of separate spares

1. Stock Check → model → Critical Group → component/specification.
2. **+**: choose the applicable specification/material, quantity, cost (when authorized), supplier, location, date and remark; confirm.
3. **−**: choose FIFO (oldest matching source at the chosen location) or Selected Batch, select a batch, movement type (sale or adjustment), quantity, date, reason and remark; confirm.
4. **Repair**: choose a compatible source and a specific outstanding missing component/incomplete unit. The transaction consumes the full recorded missing-component quantity from one selected source. If that pump has additional missing components, it remains incomplete.
5. Missing Parts also offers eligible loose and retained sources. Spare movement details are listed in Stock History and Stock Movement.

Purchased spares and retained donor parts are distinct sources, even where their specifications match. Existing cannibalisation, pump reservations, and costing continue using their original ledger.

## Database migration

Required: `supabase/migrations/20261211103000_v50117_spares_and_batch_numbers.sql`. It is additive; the original lot/position IDs, receipt dates, costs, suppliers, locations and movements remain unchanged. A successful migration is required for the permanent labels and independent-spare controls.

Read [V50117_MIGRATION_README.md](V50117_MIGRATION_README.md) before any deployment. Review [KeySuite_V5.01.17_TEST_REPORT.md](KeySuite_V5.01.17_TEST_REPORT.md) for exact tested scope and remaining acceptance checks.
