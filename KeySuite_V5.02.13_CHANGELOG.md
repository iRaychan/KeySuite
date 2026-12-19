# KeySuite V5.02.13 changelog

## Assembly navigation follow-up

- Keeps the 500 ms automatic System navigation for a successful System addition. The delayed action checks that the same draft and component are still open before it navigates.
- A successful Pumpset addition stays in its populated workspace. A failed or superseded request cannot open a saved or empty System. The explicit Pumpset **System** button continues to transfer its BOM.
- Preserves pricing, automatic component selection, draft persistence, and the installed Stock Code migration.

## Final corrective package

- Bare-pump Costing Audit shows complete-pump commercial pricing, MOTOR deduction, source cost floor and upward rounding in separate Assembly and Individual columns. The existing selling-price formula is unchanged.
- Stock Code uses a compact, single-series dropdown and renders up to 50 matching models at a time. Model and Stock Code columns have equal widths. The sidebar button is light grey, and Hold 3s to Edit and Save All share the header position next to Refresh.
- Retains the verified production Stock Code migration and rollback. The displayed release remains V5.02.13.

## Previous V5.02.13 changes

- Retains a Quick Selection pump with both an eligible head shortfall and excess velocity under Least Favourable, with separate amber and red warnings.
- Updates the C4, C6, CR and KV bare pump calculation to use the category MOTOR margin, independent source-cost floor, and upward RM10 rounding.
- Covers Fixed MYR complete selling prices and winning Stock sources. Fixed MYR without valid independent complete-pump cost requires manual review.
- Adds a non-blocking quotation discount warning and extends the Cost calculation trail with the protected price and rounding.
- Carries forward configuration-aware stock and the Stock Code feature. The original Stock Code SQL and rollback are unchanged. The migration filename now matches production ledger version `20261219064253`. Existing production users must not execute it again.
- Advances the application and cache revision to V5.02.13.
