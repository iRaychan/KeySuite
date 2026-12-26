# BDX configuration reconciliation

| Group | Base models | 240 V single phase | 415 V three phase |
|---|---:|---:|---:|
| BDX 70 | 2 | 2 | 2 |
| BDX 90 | 1 | 1 | 1 |
| BDX 120 | 3 | 3 | 3 |
| BDX 200 | 3 | 3 | 3 |
| 2BDX 70 | 4 | 4 | 4 |
| 2BDX 120 | 4 | 3 | 4 |
| 2BDX 200 | 3 | 1 | 3 |
| Total | 20 | 17 | 20 |

All 37 configuration identities were reconciled with no duplicate base IDs or phase pairs. The three-phase-only models are 2BDX 120-40, 2BDX 200-40 and 2BDX 200-50.

An example base catalogue ID is `2bdx-120-20`. The KeyStock item key is `BDX:2bdx-120-20`; its variants are `BDX:1Ph` and `BDX:3Ph`. The displayed names are 2BDX 120-20M and 2BDX 120-20T. A price record is keyed by company, base model, phase and currency. A stock position retains its exact variant; normal-group and lot data remain on the shared stock objects. The 2BDX prefix is part of the model name. A complete pump defaults to one unit in Pumpset and when transferred to System.
