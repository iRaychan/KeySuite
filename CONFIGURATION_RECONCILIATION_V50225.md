# V5.02.25 configuration reconciliation

| Product group | Base models | 1Ph | 3Ph | Total |
|---|---:|---:|---:|---:|
| BGH 2 | 5 | 5 | 5 | 10 |
| BGH 4 | 5 | 5 | 5 | 10 |
| BGH 8 | 13 | 13 | 13 | 26 |
| BGH 12 | 10 | 8 | 10 | 18 |
| BGH 16 | 3 | 3 | 3 | 6 |
| BGH 20 | 3 | 2 | 3 | 5 |
| BGSH | 1 | 1 | 0 | 1 |
| BGH subtotal | 39 | 36 | 39 | 75 |
| Combined | 40 | 37 | 39 | 76 |

Only BGH 12-30, BGH 12-5B and BGH 20-3 lack single-phase support.
BGSH 2-5 is single-phase only. BGH 8-50 supports both phases.
Stock uses a series-specific item key (e.g. `BGH:bgh-2-2`) and a phase-specific
Pricelist Link (e.g. `BGH:1Ph` or `BGH:3Ph`). This preserves separate stock
configuration identities while retaining the existing model-level Stock Code design.
