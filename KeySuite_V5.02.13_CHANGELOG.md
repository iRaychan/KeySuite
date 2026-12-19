# KeySuite V5.02.13 changelog

- Retains a Quick Selection pump with both an eligible head shortfall and excess velocity under Least Favourable, with separate amber and red warnings.
- Updates the C4, C6, CR and KV bare pump calculation to use the category MOTOR margin, independent source-cost floor, and upward RM10 rounding.
- Covers Fixed MYR complete selling prices and winning Stock sources. Fixed MYR without valid independent complete-pump cost requires manual review.
- Adds a non-blocking quotation discount warning and extends the Cost calculation trail with the protected price and rounding.
- Carries forward configuration-aware stock and the Stock Code feature. The original Stock Code SQL and rollback are unchanged. The migration filename now matches production ledger version `20261219064253`. Existing production users must not execute it again.
- Advances the application and cache revision to V5.02.13.
