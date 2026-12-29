# BSW-G workbook reconciliation

Source: `004 - BSW-G -  261229 - V1.0.xlsx`  
SHA-256: `9c9794ccee481bffa2b85c2f216730cb09ff6092d7bd00af662dca5a81cc78c0`

Reviewed the BSW-G Master rows 4–7, matching Pricelist rows, the Description worksheet, and the Configuration worksheet. The 4 Master models reconcile to 12 exact commercial configurations.

Each base model has independent 1Ph Auto (MA), 1Ph Non Auto (M), and 3Ph Non Auto (T) configurations. Only MA adds the float switch note. The Configuration sheet lists Auto and Non Auto.

| Master row | Base model | kW | HP | Max bar | Master inlet | Discharge | Exact model designations |
|---:|---|---:|---:|---:|---|---|---|
| 4 | BSW 40G07 | 0.55 | 0.75 | 2 | — | G1½ | BSW 40G07MA, BSW 40G07M, BSW 40G07T |
| 5 | BSW 40G10 | 0.75 | 1 | 2 | — | G1½ | BSW 40G10MA, BSW 40G10M, BSW 40G10T |
| 6 | BSW 40G15 | 1.1 | 1.5 | 2 | — | G1½ | BSW 40G15MA, BSW 40G15M, BSW 40G15T |
| 7 | BSW 50G15 | 1.1 | 1.5 | 2 | — | G2 | BSW 50G15MA, BSW 50G15M, BSW 50G15T |

Pricelist rarity defaults to Many for supported configurations. Source price cells are blank, and the workbook supplies no exchange multipliers, verified curves, or dimensions. The catalogue leaves those values unset.
