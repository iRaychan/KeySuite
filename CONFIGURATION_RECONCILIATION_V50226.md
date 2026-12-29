# V5.02.26 configuration reconciliation

| Series | Base models | Single-phase | Three-phase | Active configurations |
|---|---:|---:|---:|---:|
| BGH | 39 | 36 | 39 | 75 |
| BGSH | 0 | 0 | 0 | 0 |
| BGCH | 1 | 1 | 0 | 1 |
| BSW-G | 4 | 8 | 4 | 12 |
| BWO | 7 | 6 | 7 | 13 |
| Divertron | 2 | 2 | 0 | 2 |
| SLJ | 2 | 2 | 0 | 2 |
| Drainage | 6 | 6 | 0 | 6 |
| Total | 61 | 61 | 50 | 111 |

V5.02.25 had 76 active configurations for the relevant families. BGCH replaces BGSH one-for-one and the five new series add 35. The isolated migration produced all expected counts and rejected unsupported BGCH three-phase and BWO 400 single-phase links.

Exact BSW-G links are `BSW-G:MA`, `BSW-G:M` and `BSW-G:T`. These are independent within each base model. Slot 11 is the internal 1Ph Auto configuration key in the reused legacy phase-key column. Its electrical phase is 1Ph. Other new links are independently keyed by family, model, and phase. Fixed MYR and the Stock Cost conversion factor stay at 1. All new source prices and USD/RMB multipliers start unset.
