# BWO workbook reconciliation

Source: `004 - BWO -  261229 - V1.0.xlsx`  
SHA-256: `b993a5f005f5d65aecf193ab03ac4377a0defe26b1fe971335a0f5079e30cb19`

Reviewed the BWO Master rows 4–10, matching Pricelist rows, the Description worksheet. The 7 Master models reconcile to 13 exact commercial configurations.

BWO!C7 records `1,1`, normalised to 1.1 kW. Pricelist row 10 leaves single-phase rarity blank and marks the three-phase BWO 400 as Many. Three-phase designations use T.

| Master row | Base model | kW | HP | Max bar | Master inlet | Discharge | Exact model designations |
|---:|---|---:|---:|---:|---|---|---|
| 4 | BWO 50 | 0.37 | 0.5 | 10 | G1¼ | G1 | BWO 50, BWO 50T |
| 5 | BWO 75 | 0.55 | 0.75 | 10 | G1½ | G1½ | BWO 75, BWO 75T |
| 6 | BWO 100 | 0.75 | 1 | 10 | G1½ | G1½ | BWO 100, BWO 100T |
| 7 | BWO 150 | 1.1 | 1.5 | 10 | G2 | G2 | BWO 150, BWO 150T |
| 8 | BWO 200 | 1.5 | 2 | 10 | G2 | G2 | BWO 200, BWO 200T |
| 9 | BWO 300 | 2.2 | 3 | 10 | G2½ | G2 | BWO 300, BWO 300T |
| 10 | BWO 400 | 3 | 4 | 10 | G2½ | G2 | BWO 400T |

Pricelist rarity defaults to Many for supported configurations. Source price cells are blank, and the workbook supplies no exchange multipliers, verified curves, or dimensions. The catalogue leaves those values unset.
